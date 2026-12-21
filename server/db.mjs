import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SECRET_KEY

if (!url || !key) {
  throw new Error('Supabase 환경변수를 설정하세요.')
}

const supabase = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
})

function toMessage(row) {
  return {
    id: row.id,
    message: row.message,
    createdAt: row.created_at,
    receivedAt: row.received_at,

    ...(row.latitude !== null
      ? {
          location: {
            latitude: row.latitude,
            longitude: row.longitude,
            accuracy: row.accuracy,
          },
        }
      : {}),
  }
}

export async function saveRequest(item) {
  const row = {
    id: item.id,
    message: item.message,
    created_at: item.createdAt,
    latitude: item.location?.latitude ?? null,
    longitude: item.location?.longitude ?? null,
    accuracy: item.location?.accuracy ?? null,
  }

  const { error } = await supabase.from('rescue_requests').insert(row)

  if (!error) {
    return { duplicate: false }
  }

  if (error.code === '23505') {
    const existing = await getRequest(item.id)

    const sameRequest =
      existing &&
      existing.message === item.message &&
      Date.parse(existing.createdAt) === Date.parse(item.createdAt) &&
      existing.location?.latitude === item.location?.latitude &&
      existing.location?.longitude === item.location?.longitude &&
      existing.location?.accuracy === item.location?.accuracy

    return sameRequest ? { duplicate: true } : { conflict: true }
  }

  throw new Error(`DB 저장 실패: ${error.code}`)
}

export async function getRequests() {
  const { data, error } = await supabase
    .from('rescue_requests')
    .select('*')
    .order('received_at', { ascending: false })
    .limit(100)

  if (error) {
    throw new Error(`DB 조회 실패: ${error.code}`)
  }

  return data.map(toMessage)
}

export async function getRequest(id) {
  const { data, error } = await supabase
    .from('rescue_requests')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) {
    throw new Error(`DB 조회 실패: ${error.code}`)
  }

  return data ? toMessage(data) : null
}
