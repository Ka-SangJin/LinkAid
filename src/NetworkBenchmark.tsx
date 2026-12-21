import { useState } from 'react'

type Result = {
  mode: string
  bytes: number
  average: number | null
  success: number
}

export default function NetworkBenchmark() {
  const [results, setResults] = useState<Result[]>([])
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(0)

  const runBenchmark = async () => {
    setRunning(true)
    setProgress(0)
    setResults([])

    const item = {
      id: crypto.randomUUID(),
      message: 'LinkAid 네트워크 성능 비교 테스트 메시지',
      createdAt: new Date().toISOString(),
    }

    const modes = [
      {
        name: '일반 모드',
        body: JSON.stringify(item),
        times: [] as number[],
      },
      {
        name: '절약 모드',
        body: JSON.stringify([
          item.id,
          item.message,
          item.createdAt,
        ]),
        times: [] as number[],
      },
    ]

    let count = 0

    try {
      for (let i = 0; i < 5; i++) {
        const ordered = i % 2 === 0
          ? modes
          : [...modes].reverse()

        for (const mode of ordered) {
          const start = performance.now()

          try {
            const response = await fetch('/api/benchmark', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: mode.body,
              signal: AbortSignal.timeout(5000),
            })

            if (response.ok) {
              const data = await response.json()

              if (data.success && data.id === item.id) {
                mode.times.push(performance.now() - start)
              }
            }
          } catch {
            // 실패한 요청은 성공률 계산에만 반영
          }

          count++
          setProgress(count)
        }
      }

      setResults(
        modes.map((mode) => ({
          mode: mode.name,
          bytes: new TextEncoder().encode(mode.body).length,
          average: mode.times.length
            ? Math.round(
                mode.times.reduce((a, b) => a + b, 0) /
                mode.times.length
              )
            : null,
          success: mode.times.length * 20,
        }))
      )
    } finally {
      setRunning(false)
    }
  }

  const maxBytes = Math.max(
    1,
    ...results.map((r) => r.bytes)
  )

  return (
    <section className="panel benchmark-panel">
      <h2>네트워크 성능 비교 실험</h2>

      <p className="notice">
        동일한 메시지로 모드별 HTTP 요청 5회 측정
      </p>

      <button
        className="location-button"
        disabled={running}
        onClick={runBenchmark}
      >
        {running
          ? `실험 진행 중 (${progress}/10)`
          : '성능 실험 시작'}
      </button>

      <div className="benchmark-results">
        {results.map((result) => (
          <div className="metric" key={result.mode}>
            <h3>{result.mode}</h3>

            <p>요청 본문: {result.bytes} Bytes</p>

            <div className="benchmark-track">
              <div
                className="benchmark-bar"
                style={{
                  width: `${result.bytes / maxBytes * 100}%`,
                  background:
                    result.mode === '일반 모드'
                      ? '#38bdf8'
                      : '#22c55e',
                }}
              />
            </div>

            <p>
              평균 응답시간: {
                result.average !== null
                  ? `${result.average} ms`
                  : '--'
              }
            </p>

            <p>요청 성공률: {result.success}%</p>
          </div>
        ))}
      </div>

      {results.length === 2 && (
        <p className="benchmark-summary">
          요청 본문 절감률: {
            ((1 - results[1].bytes / results[0].bytes) * 100)
              .toFixed(1)
          }%
        </p>
      )}
    </section>
  )
}