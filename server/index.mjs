import express from 'express'
import { mkdirSync, appendFileSync, readFileSync, existsSync } from 'node:fs'
import { analyzeMessage } from './ai.mjs'

const app = express()
const PORT = 3001

app.use(express.json({ limit: '16kb' }))

const dataDir = new URL('./data/', import.meta.url)
const dataFile = new URL('./data/messages.jsonl', import.meta.url)

mkdirSync(dataDir, { recursive: true })

const messages = new Map()

if (existsSync(dataFile)) {
  const lines = readFileSync(dataFile, 'utf8')
    .split('\n')
    .filter(Boolean)

  for (const line of lines) {
    const item = JSON.parse(line)
    messages.set(item.id, item)
  }
}

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  })
})

app.post('/api/messages', (req, res) => {
  const { id, message, createdAt, location } = Array.isArray(req.body)
  ? {
      id: req.body[0],
      message: req.body[1],
      createdAt: req.body[2],
      location: req.body[3]
    }
  : (req.body ?? {})

if (
  location !== undefined &&
  (
    !location ||
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude) ||
    !Number.isFinite(location.accuracy) ||
    Math.abs(location.latitude) > 90 ||
    Math.abs(location.longitude) > 180 ||
    location.accuracy < 0
  )
) {
  return res.status(400).json({ success: false })
}

  if (
    typeof id !== 'string' ||
    typeof message !== 'string' ||
    !message.trim() ||
    typeof createdAt !== 'string'
  ) {
    return res.status(400).json({ success: false })
  }

  if (messages.has(id)) {
    return res.json({
      success: true,
      duplicate: true,
      id
    })
  }

  const item = {
  id,
  message,
  createdAt,
  receivedAt: new Date().toISOString(),
  ...(location ? { location } : {})
}

  appendFileSync(dataFile, JSON.stringify(item) + '\n')
  messages.set(id, item)

  console.log('메시지 수신:', id)

  res.status(201).json({
    success: true,
    id
  })
})

app.get('/api/admin/messages', (req, res) => {
  const token = process.env.LINKAID_ADMIN_TOKEN

  if (!token) {
    return res.status(503).json({
      error: '관리자 설정이 필요합니다.'
    })
  }

  if (req.headers.authorization !== `Bearer ${token}`) {
    return res.status(401).json({
      error: '관리자 인증 실패'
    })
  }

  res.setHeader('Cache-Control', 'no-store')

  res.json(
    Array.from(messages.values()).slice(-100).reverse()
  )
})

app.post('/api/admin/analyze', async (req, res) => {
  const token = process.env.LINKAID_ADMIN_TOKEN

  if (!token || req.headers.authorization !== `Bearer ${token}`) {
    return res.status(401).json({
      error: '관리자 인증 실패'
    })
  }

  const item = messages.get(req.body?.id)

  if (!item) {
    return res.status(404).json({
      error: '메시지 없음'
    })
  }

  try {
    const result = await analyzeMessage(item.message)

    res.json(result)
  } catch (error) {
  console.error('AI 분석 오류:', error.message)

  res.status(502).json({
    error: 'AI 분석 실패'
  })
}
})

app.post('/api/benchmark', (req, res) => {
  const { id, message, createdAt } = Array.isArray(req.body)
    ? {
        id: req.body[0],
        message: req.body[1],
        createdAt: req.body[2]
      }
    : (req.body ?? {})

  if (
    typeof id !== 'string' ||
    typeof message !== 'string' ||
    typeof createdAt !== 'string'
  ) {
    return res.status(400).json({ success: false })
  }

  res.json({
    success: true,
    id
  })
})

app.listen(PORT, '127.0.0.1', () => {
  console.log(`LinkAid API: http://localhost:${PORT}`)
})