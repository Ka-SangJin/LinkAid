import { useMemo, useState } from 'react'
import RescueMap from './RescueMap'
import NetworkBenchmark from './NetworkBenchmark'
import './AdminDashboard.css'

type Message = {
  id: string
  message: string
  createdAt: string
  receivedAt: string
  location?: {
    latitude: number
    longitude: number
    accuracy: number
  }
}

type Analysis = {
  category: string
  reason: string
}

export default function AdminDashboard({ onBack }: { onBack: () => void }) {
  const [messages, setMessages] = useState<Message[]>([])
  const [token, setToken] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authenticated, setAuthenticated] = useState(false)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('관리자 인증 대기')
  const [showMap, setShowMap] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const [analyses, setAnalyses] = useState<Record<string, Analysis>>({})

  const [analyzingId, setAnalyzingId] = useState<string | null>(null)

  const [analysisError, setAnalysisError] = useState('')

  const loadMessages = async (accessToken = token) => {
    setLoading(true)

    try {
      const response = await fetch('/api/admin/messages', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      })

      if (!response.ok) throw new Error()

      const data = await response.json()

      if (!Array.isArray(data)) throw new Error()

      setMessages(data)
      setAuthenticated(true)
      setStatus('수신 목록 확인 완료')
    } catch {
      setMessages([])
      setAnalyses({})
      setAuthenticated(false)
      setStatus('인증 또는 서버 연결 실패')
    } finally {
      setLoading(false)
    }
  }

  const login = async () => {
    setLoading(true)

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
        }),
      })

      if (!response.ok) throw new Error()

      const data = await response.json()

      if (typeof data.accessToken !== 'string') {
        throw new Error()
      }

      setToken(data.accessToken)
      setPassword('')

      await loadMessages(data.accessToken)
    } catch {
      setToken('')
      setAuthenticated(false)
      setStatus('이메일 또는 비밀번호를 확인하세요.')
    } finally {
      setLoading(false)
    }
  }

  const runAnalysis = async (id: string) => {
    if (analyzingId || !authenticated) return

    if (
      !window.confirm(
        '메시지 텍스트가 Groq AI에 전송됩니다. 개인정보가 없는 가상 테스트 메시지인가요?',
      )
    )
      return

    setAnalyzingId(id)
    setAnalysisError('')

    try {
      const response = await fetch('/api/admin/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id }),
      })

      if (!response.ok) throw new Error()

      const result = await response.json()

      setAnalyses((previous) => ({
        ...previous,
        [id]: result,
      }))
    } catch {
      setAnalysisError('AI 분석 실패')
    } finally {
      setAnalyzingId(null)
    }
  }

  const logout = () => {
    setAuthenticated(false)
    setMessages([])
    setAnalyses({})
    setToken('')
    setShowMap(false)
    setStatus('관리자 인증 대기')
  }

  const filteredMessages = useMemo(() => {
    return messages.filter((item) => {
      const matchesSearch = item.message
        .toLowerCase()
        .includes(search.toLowerCase())

      if (!matchesSearch) return false

      if (filter === 'urgent') {
        return analyses[item.id]?.category === 'urgent_review'
      }

      if (filter === 'unanalyzed') {
        return !analyses[item.id]
      }

      if (filter === 'location') {
        return Boolean(item.location)
      }

      return true
    })
  }, [messages, search, filter, analyses])

  const urgentCount = messages.filter(
    (item) => analyses[item.id]?.category === 'urgent_review',
  ).length

  const locationCount = messages.filter((item) => item.location).length

  const analyzedCount = messages.filter((item) => analyses[item.id]).length

  if (!authenticated) {
    return (
      <div className="ops-login-page">
        <div className="ops-login-card">
          <div className="ops-logo">LinkAid</div>
          <h1>관리자 로그인</h1>
          <p>재난 통신 관제 시스템</p>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              void login()
            }}
          >
            <label htmlFor="admin-email">이메일</label>

            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="관리자 이메일 입력"
            />

            <label htmlFor="admin-password">비밀번호</label>

            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="관리자 비밀번호 입력"
            />

            <button disabled={!email.trim() || !password || loading}>
              {loading ? '인증 중...' : '로그인'}
            </button>
          </form>

          <p role="status">{status}</p>

          <button className="ops-back" onClick={onBack}>
            사용자 화면으로 돌아가기
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="ops-app">
      <aside className="ops-sidebar">
        <h1>LinkAid</h1>
        <p>Operations Center</p>

        <nav>
          <a href="#summary">관제 현황</a>
          <a href="#map">구조 요청 지도</a>
          <a href="#requests">수신 요청 관리</a>
          <a href="#performance">성능 분석</a>
        </nav>

        <div className="ops-sidebar-bottom">
          <button onClick={onBack}>사용자 화면</button>
          <button onClick={logout}>로그아웃</button>
        </div>
      </aside>

      <main className="ops-content">
        <div className="ops-topbar">
          <div>
            <h2>재난 통신 관제 센터</h2>
            <p>{status} · 테스트 환경</p>
          </div>

          <button
            className="ops-button"
            onClick={() => void loadMessages()}
            disabled={loading}
          >
            {loading ? '갱신 중...' : '새로고침'}
          </button>
        </div>

        <section id="summary" className="ops-stats">
          <div>
            <span>전체 요청</span>
            <strong>{messages.length}</strong>
          </div>

          <div>
            <span>긴급 확인 권고</span>
            <strong className="ops-red">{urgentCount}</strong>
          </div>

          <div>
            <span>AI 분석 완료</span>
            <strong>{analyzedCount}</strong>
          </div>

          <div>
            <span>위치 첨부 요청</span>
            <strong>{locationCount}</strong>
          </div>
        </section>

        <div className="ops-grid">
          <section id="map" className="ops-card">
            <div className="ops-section-heading">
              <h2>구조 요청 지도</h2>

              <button
                className="ops-button"
                onClick={() => setShowMap(!showMap)}
              >
                {showMap ? '지도 닫기' : '지도 보기'}
              </button>
            </div>

            {showMap ? (
              <RescueMap messages={filteredMessages} />
            ) : (
              <div className="map-placeholder">
                지도를 표시하면 요청 위치를 확인할 수 있습니다.
              </div>
            )}

            <p className="ops-caption">
              온라인 지도 · 테스트 위치 정보 사용 권장
            </p>
          </section>

          <section id="requests" className="ops-card">
            <div className="ops-section-heading">
              <h2>수신 요청 관리</h2>
              <span>{filteredMessages.length}건</span>
            </div>

            <div className="ops-filters">
              <input
                placeholder="메시지 검색"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="all">전체 요청</option>
                <option value="urgent">긴급 확인 권고</option>
                <option value="unanalyzed">미분석 요청</option>
                <option value="location">위치 첨부</option>
              </select>
            </div>

            {analysisError && <p className="ops-red">{analysisError}</p>}

            <div className="ops-request-list">
              {filteredMessages.length === 0 && (
                <p className="ops-caption">표시할 요청이 없습니다.</p>
              )}

              {filteredMessages.map((item) => (
                <article className="ops-request" key={item.id}>
                  <div className="ops-section-heading">
                    <span className="ops-badge">수신 완료</span>

                    <small>{new Date(item.receivedAt).toLocaleString()}</small>
                  </div>

                  <h3>{item.message}</h3>

                  {item.location ? (
                    <p className="ops-caption">
                      위치: {item.location.latitude.toFixed(5)},{' '}
                      {item.location.longitude.toFixed(5)}
                    </p>
                  ) : (
                    <p className="ops-caption">위치 정보 없음</p>
                  )}

                  <button
                    className="ops-ai"
                    disabled={analyzingId !== null}
                    onClick={() => runAnalysis(item.id)}
                  >
                    {analyzingId === item.id ? '분석 중...' : 'AI 긴급도 분석'}
                  </button>

                  {analyses[item.id] && (
                    <div className="ops-analysis">
                      <strong>
                        {analyses[item.id].category === 'urgent_review'
                          ? '긴급 확인 권고'
                          : '관리자 직접 확인'}
                      </strong>

                      <p>{analyses[item.id].reason}</p>

                      <small>AI 참고 결과 · 관리자 검토 필요</small>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>

        <div id="performance">
          <NetworkBenchmark />
        </div>
      </main>
    </div>
  )
}
