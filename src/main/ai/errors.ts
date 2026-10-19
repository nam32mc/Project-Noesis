import type { AppError, ErrorCode } from '@shared/types'

export class AppException extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string
  ) {
    super(message)
  }
}

export function toAppError(e: unknown): AppError {
  if (e instanceof AppException) return { code: e.code, message: e.message }
  const msg = e instanceof Error ? e.message : String(e)
  const status =
    typeof e === 'object' && e !== null && 'status' in e
      ? Number((e as { status: unknown }).status)
      : undefined
  if (status === 401 || status === 403 || /API key not valid|API_KEY_INVALID/i.test(msg)) {
    return { code: 'NO_API_KEY', message: 'API key không hợp lệ hoặc thiếu quyền.' }
  }
  if (status === 429) {
    return {
      code: 'API_RATE_LIMIT',
      message: 'Gemini báo vượt giới hạn tốc độ/quota. Chờ vài phút rồi thử lại.'
    }
  }
  if (status === 404) {
    return {
      code: 'API_ERROR',
      message: `Model không tồn tại hoặc đã bị tắt. Vào Cài đặt → Kiểm tra model. (${msg})`
    }
  }
  if (status !== undefined && status >= 400) {
    return { code: 'API_ERROR', message: msg }
  }
  return { code: 'INTERNAL', message: msg }
}
