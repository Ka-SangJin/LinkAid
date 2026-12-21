import { useEffect, useState } from 'react'

type Sample = {
  latency: number | null
  success: boolean
}

export function useNetworkQuality(online: boolean) {
  const [samples, setSamples] = useState<Sample[]>([])

  useEffect(() => {
    if (!online) return

    let active = true
    let busy = false

    const measure = async () => {
      if (busy) return

      busy = true
      const start = performance.now()

      try {
        const response = await fetch('/api/health', {
          cache: 'no-store',
          signal: AbortSignal.timeout(3000),
        })

        if (!response.ok) {
          throw new Error('서버 응답 오류')
        }

        const latency = Math.round(performance.now() - start)

        if (active) {
          setSamples((prev) =>
            [...prev, { latency, success: true }].slice(-10)
          )
        }
      } catch {
        if (active) {
          setSamples((prev) =>
            [...prev, { latency: null, success: false }].slice(-10)
          )
        }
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

  const latest = samples.at(-1)

  const failureRate = samples.length
    ? Math.round(
        (samples.filter((s) => !s.success).length /
          samples.length) * 100
      )
    : 0

  let quality = '측정 중'
  let color = '#94a3b8'

  if (!online) {
    quality = '오프라인'
    color = '#ef4444'
  } else if (latest) {
    if (!latest.success) {
      quality = '서버 연결 불가'
      color = '#ef4444'
    } else if ((latest.latency ?? 0) > 300) {
      quality = '연결 지연'
      color = '#f59e0b'
    } else {
      quality = '양호'
      color = '#22c55e'
    }
  }

  return {
    latency: online ? latest?.latency ?? null : null,
    failureRate,
    quality,
    color,
  }
}