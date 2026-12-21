import { loginAdmin, requireAdmin } from './auth.mjs'
import express from 'express'
import { analyzeMessage } from './ai.mjs'
import { saveRequest, getRequests, getRequest } from './db.mjs'

const app = express()

app.use(express.json({ limit: '16kb' }))

function parseMessage(body) {
  return Array.isArray(body)
    ? {
        id: body[0],
        message: body[1],
        createdAt: body[2],
        location: body[3],
      }
    : (body ?? {})
}

function validId(id) {
  return (
    typeof id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  )
}

app.post('/api/admin/login', async (req, res) => {
  const { email, password } = req.body ?? {}

  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({
      error: '입력값 오류',
    })
  }

  res.setHeader('Cache-Control', 'no-store')

  try {
    const accessToken = await loginAdmin(email, password)

    if (!accessToken) {
      return res.status(401).json({
        error: '관리자 로그인 실패',
      })
    }

    res.json({ accessToken })
  } catch {
    res.status(503).json({
      error: '인증 서버 연결 실패',
    })
  }
})

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  })
})

app.post('/api/messages', async (req, res) => {
      if (
    app.locals.cloudDeployment &&
    process.env.LINKAID_DEMO_WRITES !== 'true'
  ) {
    return res.status(403).json({
      success: false,
      error: '공개 데모 전송 기능이 잠겨 있습니다.',
    })
  }
  const { id, message, createdAt, location } = parseMessage(req.body)

  if (
    !validId(id) ||
    typeof message !== 'string' ||
    !message.trim() ||
    typeof createdAt !== 'string' ||
    !Number.isFinite(Date.parse(createdAt))
  ) {
    return res.status(400).json({ success: false })
  }

  if (
    location !== undefined &&
    (!location ||
      !Number.isFinite(location.latitude) ||
      !Number.isFinite(location.longitude) ||
      !Number.isFinite(location.accuracy) ||
      Math.abs(location.latitude) > 90 ||
      Math.abs(location.longitude) > 180 ||
      location.accuracy < 0)
  ) {
    return res.status(400).json({ success: false })
  }

  try {
    const result = await saveRequest({
      id,
      message,
      createdAt,
      location,
    })

    if (result.conflict) {
      return res.status(409).json({ success: false })
    }

    console.log('Supabase 저장 확인:', id)

    res.status(result.duplicate ? 200 : 201).json({
      success: true,
      duplicate: result.duplicate,
      id,
    })
  } catch (error) {
    console.error(error.message)

    res.status(503).json({
      success: false,
      error: 'DB 저장 실패',
    })
  }
})

app.get('/api/admin/messages', requireAdmin, async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store')
    res.json(await getRequests())
  } catch (error) {
    console.error(error.message)
    res.status(503).json({ error: 'DB 조회 실패' })
  }
})

app.post('/api/admin/analyze', requireAdmin, async (req, res) => {
  if (!validId(req.body?.id)) {
    return res.status(400).json({ error: '잘못된 ID' })
  }

  try {
    const item = await getRequest(req.body.id)

    if (!item) {
      return res.status(404).json({
        error: '메시지 없음',
      })
    }

    res.json(await analyzeMessage(item.message))
  } catch (error) {
    console.error('AI 분석 오류:', error.message)

    res.status(502).json({
      error: 'AI 분석 실패',
    })
  }
})

app.post('/api/benchmark', (req, res) => {
  const { id, message, createdAt } = parseMessage(req.body)

  if (
    typeof id !== 'string' ||
    typeof message !== 'string' ||
    typeof createdAt !== 'string'
  ) {
    return res.status(400).json({ success: false })
  }

  res.json({
    success: true,
    id,
  })
})
export default app