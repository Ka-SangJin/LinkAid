import { useState } from 'react'
import RescueMap from './RescueMap'
import NetworkBenchmark from './NetworkBenchmark'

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

export default function AdminDashboard({
  onBack,
}: {
  onBack: () => void
}) {
  const [messages, setMessages] = useState<Message[]>([])
const [showMap, setShowMap] = useState(false)
  const [token, setToken] = useState('')
  const [status, setStatus] = useState('관리자 인증 대기')

const [analyses, setAnalyses] = useState<Record<string, {
  category: string
  reason: string
}>>({})

const [analyzingId, setAnalyzingId] = useState<string | null>(null)

const [analysisError, setAnalysisError] = useState('')

  const runAnalysis = async (id: string) => {
  if (analyzingId) return

  const confirmed = window.confirm(
    '메시지 텍스트가 Groq AI로 전송됩니다. 개인정보가 없는 가상 테스트 메시지인가요?'
  )

  if (!confirmed) return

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

    if (!response.ok) {
      throw new Error('AI 분석 실패')
    }

    const result = await response.json()

    setAnalyses((prev) => ({
      ...prev,
      [id]: result,
    }))
  } catch {
    setAnalysisError('AI 분석 실패 · 서버 및 API 키 확인')
  } finally {
    setAnalyzingId(null)
  }
}

const loadMessages = async () => {
    try {
      const response = await fetch('/api/admin/messages', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
      })

      if (!response.ok) {
        throw new Error('인증 또는 연결 실패')
      }

      setMessages(await response.json())
      setStatus('수신 목록 확인 완료')
    } catch {
      setMessages([])
      setStatus('인증 또는 서버 연결 실패')
    }
  }

  return (
    <div className="app">
      <header>
        <h1>LinkAid Admin</h1>

        <button className="location-button" onClick={onBack}>
          사용자 화면
        </button>
      </header>

      <main className="admin-main">
        <section className="panel">
          <h2>관리자 인증</h2>

          <input
            className="admin-input"
            type="password"
            placeholder="관리자 암호"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />

          <button
            className="location-button"
            onClick={loadMessages}
            disabled={!token.trim()}
          >
            목록 불러오기
          </button>

          <p>{status}</p>
        </section>

        <section className="panel">
  <h2>구조 요청 위치 지도</h2>

  <button
    className="location-button"
    onClick={() => setShowMap(!showMap)}
  >
    {showMap ? '지도 닫기' : '지도 표시'}
  </button>

  {showMap && <RescueMap messages={messages} />}

  <p className="notice">
    온라인 지도 · 테스트용 위치 정보 사용 권장
  </p>
</section>

<section className="panel">
  <h2>수신된 구조 요청</h2>
          <p>조회 결과: {messages.length}건</p>

{analysisError && (
  <p className="offline">{analysisError}</p>
)}

          {messages.map((item) => (
            <div className="queue-item" key={item.id}>
              <h3>{item.message}</h3>

              <p>
                요청 시간: {
                  new Date(item.createdAt).toLocaleString()
                }
              </p>

              <p>
                수신 시간: {
                  new Date(item.receivedAt).toLocaleString()
                }
              </p>

              {item.location ? (
                <p>
                  위치: {item.location.latitude.toFixed(5)},
                  {' '}{item.location.longitude.toFixed(5)}
                </p>
              ) : (
                <p>위치 정보 없음</p>
              )}

              <span className="online">테스트 서버 수신 완료</span>

<div className="ai-section">
  <button
    className="ai-button"
    disabled={analyzingId !== null}
    onClick={() => runAnalysis(item.id)}
  >
    {analyzingId === item.id
      ? 'AI 분석 중...'
      : 'AI 긴급도 분석'}
  </button>

  {analyses[item.id] && (
    <div className="ai-result">
      <h3
        style={{
          color:
            analyses[item.id].category === 'urgent_review'
              ? '#ef4444'
              : '#f59e0b',
        }}
      >
        {analyses[item.id].category === 'urgent_review'
          ? '긴급 확인 권고'
          : '관리자 직접 확인'}
      </h3>

      <p>{analyses[item.id].reason}</p>
      <small>AI 참고 결과 · 최종 판단은 관리자가 수행</small>
    </div>
  )}
</div>
            </div>
          ))}
        </section>
              <NetworkBenchmark />
      </main>
    </div>
  )
}