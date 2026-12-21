import type { NetworkSample } from './useNetworkQuality'

type Props = {
  history: NetworkSample[]
}

export default function NetworkHistory({ history }: Props) {
  const maxLatency = Math.max(10, ...history.map((s) => s.latency ?? 0))

  const formatTime = (time: number) =>
    new Date(time).toLocaleTimeString('ko-KR')

  return (
    <section id="history" className="citizen-card">
      <div className="section-title">
        <h2>네트워크 성능 추이</h2>
        <span>최근 {history.length}회 측정</span>
      </div>

      <p className="muted">5초 간격 측정 · 최대 24개 기록</p>

      <div className="history-grid">
        <div className="history-chart">
          <h3>서버 응답시간 (ms)</h3>
          <small>최대 {maxLatency} ms</small>

          <div className="history-bars">
            {history.map((item, index) => (
              <div
                className="history-column"
                key={index}
                title={`${formatTime(item.time)} · ${
                  item.latency !== null
                    ? `${item.latency} ms`
                    : item.status === 'offline'
                      ? '오프라인'
                      : '요청 실패'
                }`}
              >
                <div
                  className={`history-bar ${item.status}`}
                  style={{
                    height:
                      item.latency !== null
                        ? `${Math.max(2, (item.latency / maxLatency) * 100)}%`
                        : '4px',
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="history-chart">
          <h3>HTTP 요청 실패율 (%)</h3>
          <small>최근 10회 HTTP 요청 기준</small>

          <div className="history-bars">
            {history.map((item, index) => (
              <div
                className="history-column"
                key={index}
                title={`${formatTime(item.time)} · ${
                  item.failureRate === null
                    ? '오프라인'
                    : `${item.failureRate}%`
                }`}
              >
                {item.failureRate !== null && (
                  <div
                    className="history-bar failure"
                    style={{
                      height: `${Math.max(2, item.failureRate)}%`,
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="history-legend">
        <span style={{ color: '#16a34a' }}>● 정상</span>
        <span style={{ color: '#dc2626' }}>● 실패</span>
        <span style={{ color: '#94a3b8' }}>● 오프라인</span>
      </div>

      {history.length > 0 && (
        <p className="muted">
          {formatTime(history[0].time)}
          {' ~ '}
          {formatTime(history[history.length - 1].time)}
        </p>
      )}
    </section>
  )
}
