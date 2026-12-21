import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'
import { useNetworkQuality } from './useNetworkQuality'
import {
  useRescueLocation,
  type RescueLocation
} from './useRescueLocation'
import AdminDashboard from './AdminDashboard'

type RescueMessage = {
  id: string
  message: string
  createdAt: string
  location?: RescueLocation
}

function App() {
  const [online, setOnline] = useState(navigator.onLine)
  const network = useNetworkQuality(online)
const rescueLocation = useRescueLocation()

const [forceCompact, setForceCompact] = useState(false)

const [lastTransfer, setLastTransfer] = useState<{
  original: number
  sent: number
} | null>(null)

const compactMode =
  forceCompact ||
  (network.latency !== null && network.latency > 300) ||
  network.failureRate >= 20

const [message, setMessage] = useState('')
  const [syncStatus, setSyncStatus] = useState('전송 대기')
  const [sending, setSending] = useState(false)
const [adminMode, setAdminMode] = useState(false)

  const [queue, setQueue] = useState<RescueMessage[]>(() => {
    try {
      const data = JSON.parse(
        localStorage.getItem('linkaid-queue') || '[]'
      )
      return Array.isArray(data) ? data : []
    } catch {
      return []
    }
  })

  const queueRef = useRef(queue)
  const sendingRef = useRef(false)

  const persistQueue = useCallback((updated: RescueMessage[]) => {
    try {
      localStorage.setItem(
        'linkaid-queue',
        JSON.stringify(updated)
      )

      queueRef.current = updated
      setQueue(updated)
      return true
    } catch {
      setSyncStatus('로컬 저장 실패')
      return false
    }
  }, [])

  const flushQueue = useCallback(async () => {
    if (
      sendingRef.current ||
      !navigator.onLine ||
      queueRef.current.length === 0
    ) return

    sendingRef.current = true
    setSending(true)

    try {
      while (navigator.onLine && queueRef.current.length > 0) {
        const item = queueRef.current[0]

const originalBody = JSON.stringify(item)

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
          body: body,
          signal: AbortSignal.timeout(5000),
        })

        if (!response.ok) {
          throw new Error('전송 실패')
        }

        const result = await response.json()

        if (!result.success || result.id !== item.id) {
          throw new Error('서버 응답 오류')
        }

        const updated = queueRef.current.filter(
          (msg) => msg.id !== item.id
        )

        if (!persistQueue(updated)) break

        setLastTransfer({
  original: originalBytes,
  sent: sentBytes,
})

setSyncStatus('테스트 서버 수신 완료')
      }
    } catch {
      setSyncStatus('전송 실패 · 재시도 예정')
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }, [persistQueue, compactMode])

  useEffect(() => {
    const updateStatus = () => {
      setOnline(navigator.onLine)

      if (navigator.onLine) {
        void flushQueue()
      } else {
        setSyncStatus('오프라인 · 전송 대기')
      }
    }

    window.addEventListener('online', updateStatus)
    window.addEventListener('offline', updateStatus)

    const timer = setInterval(() => {
      void flushQueue()
    }, 5000)

    void flushQueue()

    return () => {
      window.removeEventListener('online', updateStatus)
      window.removeEventListener('offline', updateStatus)
      clearInterval(timer)
    }
  }, [flushQueue])

  const saveMessage = () => {
    if (!message.trim()) return

    const newMessage: RescueMessage = {
  id: crypto.randomUUID(),
  message: message.trim(),
  createdAt: new Date().toISOString(),

  ...(rescueLocation.location
    ? { location: rescueLocation.location }
    : {}),
}

    const updated = [...queueRef.current, newMessage]

    if (persistQueue(updated)) {
      setMessage('')
      setSyncStatus('로컬에 저장됨 · 전송 대기')
      void flushQueue()
    }
  }

  if (adminMode) {
  return (
    <AdminDashboard onBack={() => setAdminMode(false)} />
  )
}

return (
    <div className="app">
      <header>
        <h1>LinkAid</h1>

<button
  className="location-button"
  onClick={() => setAdminMode(true)}
>
  관리자
</button>

        <span className={`status ${online ? 'online' : 'offline'}`}>
          ● {online ? '온라인' : '오프라인'}
        </span>
      </header>

      <main className="user-main">
        <section className="intro">
          <h2>연결이 불안정해도, 도움은 계속됩니다.</h2>
          <p>재난 대응 통신 지원 플랫폼</p>
        </section>

        <section className="panel">
          <h2>긴급 구조 요청</h2>

<div className="location-box">
  <button
    className="location-button"
    onClick={rescueLocation.getLocation}
  >
    현재 위치 확인 및 첨부
  </button>

  <p>{rescueLocation.locationStatus}</p>

  {rescueLocation.location && (
    <>
      <p>위도: {rescueLocation.location.latitude.toFixed(6)}</p>
      <p>경도: {rescueLocation.location.longitude.toFixed(6)}</p>
      <p>
        위치 정확도: 약 {
          Math.round(rescueLocation.location.accuracy)
        }m
      </p>

      <button onClick={rescueLocation.clearLocation}>
        위치 제거
      </button>
    </>
  )}
</div>

<textarea
            placeholder="현재 상황을 입력하세요."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />

          <button
            className="sos-button"
            disabled={!message.trim()}
            onClick={saveMessage}
          >
            SOS 테스트 요청
          </button>

          <p className="notice">
            개발용 프로토타입 · 실제 구조기관과 연결되지 않음
          </p>
        </section>

        <section className="panel">
  <h2>네트워크 상태</h2>

  <div className="network-grid">
    <div className="metric">
      <small>연결 품질</small>
      <h3 style={{ color: network.color }}>
        {network.quality}
      </h3>
    </div>

    <div className="metric">
      <small>서버 응답시간</small>
      <h3>
        {network.latency !== null
          ? `${network.latency} ms`
          : '--'}
      </h3>
    </div>

    <div className="metric">
      <small>최근 요청 실패율</small>
      <h3>{network.failureRate}%</h3>
    </div>

    <div className="metric">
      <small>전송 대기</small>
      <h3>{queue.length}건</h3>
    </div>
  </div>

  <p>동기화 상태: {sending ? '전송 중...' : syncStatus}</p>

<p>
  현재 전송 모드: {compactMode ? '절약 모드' : '일반 모드'}
</p>

<label>
  <input
    type="checkbox"
    checked={forceCompact}
    onChange={(e) => setForceCompact(e.target.checked)}
  />
  절약 모드 강제 적용 (테스트용)
</label>

{lastTransfer && (
  <div className="transfer-result">
    <p>기존 데이터: {lastTransfer.original} Bytes</p>
    <p>실제 전송 데이터: {lastTransfer.sent} Bytes</p>
    <p>
      데이터 절감률: {
        ((1 - lastTransfer.sent / lastTransfer.original) * 100).toFixed(1)
      }%
    </p>
  </div>
)}
</section>

        <section className="panel">
          <h2>전송 대기 목록</h2>

          {queue.length === 0 && (
            <p>전송 대기 중인 요청이 없습니다.</p>
          )}

          {queue.map((item) => (
            <div className="queue-item" key={item.id}>
              <p>{item.message}</p>
              <small>
                {new Date(item.createdAt).toLocaleString()}
              </small>
              <span className="pending">전송 대기</span>
            </div>
          ))}
        </section>
      </main>
    </div>
  )
}

export default App