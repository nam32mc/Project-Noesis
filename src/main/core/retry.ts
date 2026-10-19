export async function withRetry<T>(
  fn: () => Promise<T>,
  opt = { tries: 4, baseMs: 800 },
  signal?: AbortSignal
): Promise<T> {
  let lastErr: unknown
  for (let i = 0; i < opt.tries; i++) {
    if (signal?.aborted) throw new Error('aborted')
    try {
      return await fn()
    } catch (e) {
      lastErr = e
      const status =
        typeof e === 'object' && e !== null && 'status' in e
          ? Number((e as { status: unknown }).status)
          : 0

      // Chỉ retry lỗi tạm thời: 429 (rate limit), 500, 503, 504
      if (!(status === 429 || status === 500 || status === 503 || status === 504)) {
        throw e
      }

      await new Promise((r) => setTimeout(r, opt.baseMs * 2 ** i + Math.random() * 300))
    }
  }
  throw lastErr
}
