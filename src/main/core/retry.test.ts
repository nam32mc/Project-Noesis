import { describe, it, expect, vi } from 'vitest'
import { withRetry } from './retry'

describe('withRetry', () => {
  it('succeeds immediately on first try without error', async () => {
    const fn = vi.fn().mockResolvedValue('ok')
    const res = await withRetry(fn)
    expect(res).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries on status 429 and returns result when succeeding on attempt 3', async () => {
    let callCount = 0
    const fn = vi.fn(async () => {
      callCount++
      if (callCount < 3) {
        const err = new Error('Rate limited')
        ;(err as unknown as { status: number }).status = 429
        throw err
      }
      return 'recovered'
    })

    const res = await withRetry(fn, { tries: 4, baseMs: 10 })
    expect(res).toBe('recovered')
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('fails immediately without retrying on status 400 (client error)', async () => {
    const fn = vi.fn(async () => {
      const err = new Error('Bad Request')
      ;(err as unknown as { status: number }).status = 400
      throw err
    })

    await expect(withRetry(fn, { tries: 4, baseMs: 10 })).rejects.toThrow('Bad Request')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('aborts when signal is aborted', async () => {
    const controller = new AbortController()
    controller.abort()

    const fn = vi.fn().mockResolvedValue('ok')
    await expect(withRetry(fn, { tries: 4, baseMs: 10 }, controller.signal)).rejects.toThrow(
      'aborted'
    )
    expect(fn).not.toHaveBeenCalled()
  })
})
