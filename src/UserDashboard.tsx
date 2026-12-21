import type { useNetworkQuality } from './useNetworkQuality'
import NetworkHistory from './NetworkHistory'
import type { useRescueLocation, RescueLocation } from './useRescueLocation'
import './UserDashboard.css'
import type { RequestPriority } from './queueStore'

type Props = {
  online: boolean
  network: ReturnType<typeof useNetworkQuality>
  rescueLocation: ReturnType<typeof useRescueLocation>
  message: string
  setMessage: (value: string) => void
  priority: RequestPriority
  setPriority: (value: RequestPriority) => void
  saveMessage: () => void
  queue: {
    id: string
    message: string
    createdAt: string
    location?: RescueLocation
    priority?: RequestPriority
  }[]
  sending: boolean
  syncStatus: string
  compactMode: boolean
  forceCompact: boolean
  setForceCompact: (value: boolean) => void
  lastTransfer: {
    original: number
    sent: number
  } | null
  retryInfo: {
    attempt: number
    seconds: number
  }
  onAdmin: () => void
}

export default function UserDashboard(p: Props) {
  return (
    <div className="citizen-app">
      <header className="citizen-header">
        <div className="brand">
          <div className="brand-icon">+</div>
          <div>
            <h1>LinkAid</h1>
            <small>Disaster Communication</small>
          </div>
        </div>

        <div className="header-actions">
          <span
            className={`connection-pill ${p.online ? 'connected' : 'disconnected'}`}
          >
            ● {p.online ? '온라인' : '오프라인'}
          </span>

          <button className="secondary-button" onClick={p.onAdmin}>
            관리자
          </button>
        </div>
      </header>

      <div className="citizen-layout">
        <aside className="citizen-sidebar">
          <nav>
            <a href="#overview">서비스 현황</a>
            <a href="#report">구조 요청</a>
            <a href="#network">네트워크 상태</a>
            <a href="#queue">전송 대기 목록</a>
          </nav>

          <div className="sidebar-notice">
            <strong>개발용 프로토타입</strong>
            <p>실제 구조기관과 연결되지 않은 테스트 서비스입니다.</p>
          </div>
        </aside>

        <main className="citizen-content">
          <section id="overview" className="overview">
            <div>
              <h2>재난 통신 지원</h2>
              <p>불안정한 네트워크 환경에서도 요청을 저장하고 전달합니다.</p>
            </div>
          </section>

          <div className="overview-metrics">
            <div className="overview-metric">
              <span>연결 품질</span>
              <strong style={{ color: p.network.color }}>
                {p.network.quality}
              </strong>
            </div>

            <div className="overview-metric">
              <span>서버 응답시간</span>
              <strong>
                {p.network.latency !== null ? `${p.network.latency} ms` : '--'}
              </strong>
            </div>

            <div className="overview-metric">
              <span>전송 대기</span>
              <strong>{p.queue.length}건</strong>
            </div>

            <div className="overview-metric">
              <span>전송 방식</span>
              <strong>{p.compactMode ? '절약' : '일반'}</strong>
            </div>
          </div>

          <div className="citizen-grid">
            <section id="report" className="citizen-card">
              <h2>긴급 구조 요청</h2>
              <p className="muted">상황을 입력하고 테스트 요청을 전송하세요.</p>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  p.saveMessage()
                }}
              >
                <label htmlFor="request-priority">전송 우선순위</label>

                <select
                  id="request-priority"
                  className="priority-select"
                  value={p.priority}
                  onChange={(e) =>
                    p.setPriority(
                      e.target.value === 'urgent' ? 'urgent' : 'normal',
                    )
                  }
                >
                  <option value="normal">일반 요청</option>
                  <option value="urgent">긴급 테스트 요청</option>
                </select>
                <label htmlFor="rescue-message">현재 상황</label>

                <textarea
                  id="rescue-message"
                  placeholder="어떤 상황인지 입력하세요."
                  value={p.message}
                  onChange={(e) => p.setMessage(e.target.value)}
                />

                <div className="location-detail">
                  <strong>위치 정보</strong>
                  <p>{p.rescueLocation.locationStatus}</p>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={p.rescueLocation.getLocation}
                  >
                    현재 위치 첨부
                  </button>

                  {p.rescueLocation.location && (
                    <>
                      <p>
                        {p.rescueLocation.location.latitude.toFixed(5)},{' '}
                        {p.rescueLocation.location.longitude.toFixed(5)}
                      </p>

                      <p>
                        정확도 약{' '}
                        {Math.round(p.rescueLocation.location.accuracy)}m
                      </p>

                      <button
                        type="button"
                        className="secondary-button"
                        onClick={p.rescueLocation.clearLocation}
                      >
                        위치 제거
                      </button>
                    </>
                  )}
                </div>

                <button
                  type="submit"
                  className="emergency-button"
                  disabled={!p.message.trim()}
                >
                  SOS 테스트 요청
                </button>
              </form>
            </section>

            <section id="network" className="citizen-card">
              <h2>네트워크 상태</h2>

              <div className="network-details">
                <span>HTTP 요청 실패율</span>
                <strong>{p.network.failureRate}%</strong>

                <span>동기화 상태</span>
                <strong role="status">
                  {p.sending ? '전송 중...' : p.syncStatus}
                </strong>

                <span>데이터 전송 모드</span>
                <strong>{p.compactMode ? '절약 모드' : '일반 모드'}</strong>

                <span>연속 전송 실패</span>
                <strong>{p.retryInfo.attempt}회</strong>

                <span>다음 재시도</span>
                <strong>
                  {!p.online
                    ? '연결 복구 대기'
                    : p.retryInfo.seconds > 0
                      ? `${p.retryInfo.seconds}초 후`
                      : '대기 없음'}
                </strong>
              </div>

              <label className="compact-toggle">
                <input
                  type="checkbox"
                  checked={p.forceCompact}
                  onChange={(e) => p.setForceCompact(e.target.checked)}
                />
                절약 모드 강제 적용
              </label>

              {p.lastTransfer && (
                <div className="transfer-detail">
                  <h3>최근 전송 결과</h3>
                  <p>기존 크기: {p.lastTransfer.original} B</p>
                  <p>전송 크기: {p.lastTransfer.sent} B</p>

                  <strong>
                    {(
                      (1 - p.lastTransfer.sent / p.lastTransfer.original) *
                      100
                    ).toFixed(1)}
                    % 절감
                  </strong>
                </div>
              )}
            </section>
          </div>
          <NetworkHistory history={p.network.history} />
          <section id="queue" className="citizen-card">
            <div className="section-title">
              <h2>전송 대기 목록</h2>
              <span>{p.queue.length}건</span>
            </div>

            {p.queue.length === 0 && (
              <div className="empty-queue">전송 대기 중인 요청이 없습니다.</div>
            )}

            {p.queue.map((item) => (
              <div className="pending-request" key={item.id}>
                <strong>{item.message}</strong>
                <small>{new Date(item.createdAt).toLocaleString()}</small>
                <span>전송 대기</span>
                <span
                  style={{
                    color: item.priority === 'urgent' ? '#dc2626' : '#92400e',
                  }}
                >
                  {item.priority === 'urgent'
                    ? '긴급 우선 전송'
                    : '일반 전송 대기'}
                </span>
              </div>
            ))}
          </section>
        </main>
      </div>
    </div>
  )
}
