export function calculateRetryDelay(attempt: number) {
  const base = Math.min(
    60000,
    2000 * 2 ** Math.min(Math.max(attempt - 1, 0), 5),
  )

  const jitter = Math.random() * base * 0.2

  return Math.min(60000, Math.round(base + jitter))
}
