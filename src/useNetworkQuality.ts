import { useEffect, useState } from 'react'

export type NetworkSample = {
  time: number
  latency: number | null
  status: 'success' | 'failure' | 'offline'
  failureRate: number | null
}

type NetworkState = {
  attempts: boolean[]
  history: NetworkSample[]
}

export function useNetworkQuality(online: boolean) {
  const [state, setState] = useState<NetworkState>({
    attempts: [],
    history: [],
  })

  useEffect(() => {
    let active = true
    let busy = false

    const record = (
      status: NetworkSample['status'],
      latency: number | null,
    ) => {
      if (!active) return

      const time = Date.now()

      setState((prev) => {
        const attempts =
          status === 'offline'
            ? prev.attempts
            : [...prev.attempts, status === 'success'].slice(-10)

        const failureRate = attempts.length
          ? Math.round(
              (attempts.filter((success) => !success).length /
                attempts.length) *
                100,
            )
          : 0

        return {
          attempts,
          history: [
            ...prev.history,
            {
              time,
              latency,
              status,
              failureRate: status === 'offline' ? null : failureRate,
            },
          ].slice(-24),
        }
      })
    }

    const measure = async () => {
      if (!online) {
        record('offline', null)
        return
      }

      if (busy) return

      busy = true

      const start = performance.now()

      try {
        const response = await fetch('/api/health', {
          cache: 'no-store',
          signal: AbortSignal.timeout(3000),
        })

        if (!response.ok) throw new Error()

        record('success', Math.round(performance.now() - start))
      } catch {
        record('failure', null)
      } finally {
        busy = false
      }
    }

    void measure()

    const timer = setInterval(measure, 5000)

    return () => {
      active = false
      clearInterval(timer)
    }
  }, [online])

  const latest = state.history.at(-1)

  const failureRate = state.attempts.length
    ? Math.round(
        (state.attempts.filter((s) => !s).length / state.attempts.length) * 100,
      )
    : 0

  let quality = '측정 중'
  let color = '#94a3b8'

  if (!online) {
    quality = '오프라인'
    color = '#ef4444'
  } else if (latest?.status === 'failure') {
    quality = '서버 연결 불가'
    color = '#ef4444'
  } else if (latest?.status === 'success') {
    if ((latest.latency ?? 0) > 300) {
      quality = '연결 지연'
      color = '#f59e0b'
    } else {
      quality = '양호'
      color = '#22c55e'
    }
  }

  return {
    latency: online ? (latest?.latency ?? null) : null,
    failureRate,
    quality,
    color,
    history: state.history,
  }
}
