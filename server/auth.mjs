import { createClient } from '@supabase/supabase-js'

function createAuthClient() {
  return createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  )
}

export async function loginAdmin(email, password) {
  const supabase = createAuthClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (
    error ||
    !data.session ||
    !data.user ||
    data.user.id !== process.env.LINKAID_ADMIN_USER_ID
  ) {
    return null
  }

  return data.session.access_token
}

export async function requireAdmin(req, res, next) {
  const authorization = req.headers.authorization

  if (!authorization?.startsWith('Bearer ')) {
    return res.status(401).json({
      error: '로그인이 필요합니다.',
    })
  }

  try {
    const token = authorization.slice(7)
    const supabase = createAuthClient()

    const { data, error } = await supabase.auth.getUser(token)

    if (
      error ||
      !data.user ||
      data.user.id !== process.env.LINKAID_ADMIN_USER_ID
    ) {
      return res.status(403).json({
        error: '관리자 권한이 없습니다.',
      })
    }

    next()
  } catch {
    res.status(401).json({
      error: '인증 실패',
    })
  }
}
