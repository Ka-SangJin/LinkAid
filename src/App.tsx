import { calculateRetryDelay } from './retryPolicy'
import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'
import type { RequestPriority } from './queueStore'
import { useNetworkQuality } from './useNetworkQuality'
import { useRescueLocation } from './useRescueLocation'
import AdminDashboard from './AdminDashboard'
import UserDashboard from './UserDashboard'

import {
  readQueue,
  addRequest,
  removeRequest,
  migrateLegacyQueue,
  type RescueMessage,
} from './queueStore'

function App() {
  const [online, setOnline] = useState(navigator.onLine)
  const network = useNetworkQuality(online)
  const rescueLocation = useRescueLocation()

  const [forceCompact, setForceCompact] = useState(false)
  const [message, setMessage] = useState('')
  const [priority, setPriority] = useState<RequestPriority>('normal')
  const [syncStatus, setSyncStatus] = useState('저장소 준비 중')
  const [sending, setSending] = useState(false)
  const [adminMode, setAdminMode] = useState(false)
  const [queueReady, setQueueReady] = useState(false)
  const [queue, setQueue] = useState<RescueMessage[]>([])

  const [lastTransfer, setLastTransfer] = useState<{
    original: number
    sent: number
  } | null>(null)

  const sendingRef = useRef(false)
  const savingRef = useRef(false)

  const retryCountRef = useRef(0)
  const retryAtRef = useRef(0)

  const [retryInfo, setRetryInfo] = useState({
    attempt: 0,
    seconds: 0,
  })

  const resetRetry = useCallback(() => {
    retryCountRef.current = 0
    retryAtRef.current = 0

    setRetryInfo({
      attempt: 0,
      seconds: 0,
    })
  }, [])

  const compactMode =
    forceCompact ||
    (network.latency !== null && network.latency > 300) ||
    network.failureRate >= 20

  const refreshQueue = useCallback(async () => {
    const data = await readQueue()
    setQueue(data)
    return data
  }, [])

  useEffect(() => {
    let active = true

    const initialize = async () => {
      try {
        await migrateLegacyQueue()

        const data = await readQueue()

        if (active) {
          setQueue(data)
          setQueueReady(true)
          setSyncStatus('저장소 준비 완료')
        }
      } catch {
        if (active) {
          setSyncStatus('IndexedDB 초기화 실패')
        }
      }
    }

    void initialize()

    return () => {
      active = false
    }
  }, [])

  const flushQueue = useCallback(async () => {
    if (
      !queueReady ||
      sendingRef.current ||
      !navigator.onLine ||
      Date.now() < retryAtRef.current
    )
      return

    sendingRef.current = true

    try {
      let pending = await refreshQueue()

      if (pending.length === 0) return

      setSending(true)

      while (navigator.onLine && pending.length > 0) {
        const item = pending[0]

        const originalBody = JSON.stringify({
          id: item.id,
          message: item.message,
          createdAt: item.createdAt,
          ...(item.location ? { location: item.location } : {}),
        })

        const body = compactMode
          ? JSON.stringify([
              item.id,
              item.message,
              item.createdAt,
              ...(item.location ? [item.location] : []),
            ])
          : originalBody

        const originalBytes = new TextEncoder().encode(originalBody).length

        const sentBytes = new TextEncoder().encode(body).length

        setSyncStatus('전송 중...')

        const response = await fetch('/api/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body,
          signal: AbortSignal.timeout(5000),
        })

        if (!response.ok) throw new Error()

        const result = await response.json()

        if (!result.success || result.id !== item.id) {
          throw new Error()
        }

        await removeRequest(item.id)

        resetRetry()

        pending = await refreshQueue()

        setLastTransfer({
          original: originalBytes,
          sent: sentBytes,
        })

        setSyncStatus('테스트 서버 수신 완료')
      }
    } catch {
      retryCountRef.current += 1

      const delay = calculateRetryDelay(retryCountRef.current)

      retryAtRef.current = Date.now() + delay

      setRetryInfo({
        attempt: retryCountRef.current,
        seconds: Math.ceil(delay / 1000),
      })

      setSyncStatus('전송 실패 · 적응형 재시도 대기')
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }, [queueReady, compactMode, refreshQueue, resetRetry])

  useEffect(() => {
    const updateStatus = () => {
      setOnline(navigator.onLine)

      if (navigator.onLine) {
        resetRetry()
        void flushQueue()
      } else {
        setSyncStatus('오프라인 · 전송 대기')
      }
    }

    window.addEventListener('online', updateStatus)
    window.addEventListener('offline', updateStatus)

    const timer = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((retryAtRef.current - Date.now()) / 1000),
      )

      setRetryInfo({
        attempt: retryCountRef.current,
        seconds: remaining,
      })

      if (remaining === 0 && queue.length > 0) {
        void flushQueue()
      }
    }, 1000)

return () => {
      window.removeEventListener('online', updateStatus)
      window.removeEventListener('offline', updateStatus)
      clearInterval(timer)
    }
  }, [flushQueue, resetRetry, queue.length])

  const saveMessage = async () => {
    if (!message.trim() || savingRef.current) return

    if (!queueReady) {
      setSyncStatus('저장소가 준비되지 않았습니다.')
      return
    }

    savingRef.current = true

    try {
      const item: RescueMessage = {
        id: crypto.randomUUID(),
        message: message.trim(),
        priority,
        createdAt: new Date().toISOString(),

        ...(rescueLocation.location
          ? { location: rescueLocation.location }
          : {}),
      }

      await addRequest(item)

      setMessage((current) => (current === message ? '' : current))

      setSyncStatus('IndexedDB 저장 완료')

      await refreshQueue()

      void flushQueue()
    } catch {
      setSyncStatus('저장소 접근 오류')
    } finally {
      savingRef.current = false
    }
  }

  if (adminMode) {
    return <AdminDashboard onBack={() => setAdminMode(false)} />
  }

  return (
    <UserDashboard
      online={online}
      network={network}
      rescueLocation={rescueLocation}
      message={message}
      setMessage={setMessage}
      priority={priority}
      setPriority={setPriority}
      saveMessage={saveMessage}
      queue={queue}
      sending={sending}
      syncStatus={syncStatus}
      compactMode={compactMode}
      forceCompact={forceCompact}
      setForceCompact={setForceCompact}
      lastTransfer={lastTransfer}
      retryInfo={retryInfo}
      onAdmin={() => setAdminMode(true)}
    />
  )
}

export default App
