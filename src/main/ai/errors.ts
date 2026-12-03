import type { AppError, ErrorCode, ApiProvider } from '@shared/types'
import { LOCAL_API_URL_DEFAULT } from '@shared/constants'
import { getMeta } from '../db/meta-repo'

export class AppException extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string
  ) {
    super(message)
  }
}

// Lỗi mạng/mất kết nối (cả fetch của Node và lỗi DNS/socket)
const NETWORK_RE =
  /fetch failed|Failed to fetch|ENOTFOUND|ECONNRESET|ETIMEDOUT|ECONNREFUSED|EAI_AGAIN|socket hang up/i
// Lỗi luồng SSE bị ngắt giữa chừng (vd: Incomplete JSON segment at the end của @google/genai)
const STREAM_ERR_RE = /Incomplete JSON segment|premature close|unexpected end of JSON/i
// Model local không hỗ trợ ảnh (Snapshot với model text-only)
const NO_IMAGE_RE =
  /(?:not|không) support (?:\w+\s+)*(?:image|multimodal)|(?:image|multimodal|vision) input[s]?\s*(?:is|are)?\s*not supported|does not (?:support|accept) (?:image|multimodal)|yêu cầu model hỗ trợ ảnh/i

function localUrl(): string {
  try {
    const raw = getMeta('local_api_url') ?? LOCAL_API_URL_DEFAULT
    const trimmed = raw.replace(/\/+$/, '')
    return /\/v\d+$/.test(trimmed) ? trimmed : `${trimmed}/v1`
  } catch {
    return LOCAL_API_URL_DEFAULT
  }
}

function truncate(s: string, n = 160): string {
  return s.length > n ? s.slice(0, n) + '…' : s
}

export function toAppError(e: unknown, provider: ApiProvider = 'gemini'): AppError {
  if (e instanceof AppException) return { code: e.code, message: e.message }
  const msg = e instanceof Error ? e.message : String(e)
  const status =
    typeof e === 'object' && e !== null && 'status' in e
      ? Number((e as { status: unknown }).status)
      : undefined
  const isLocal = provider === 'local'
  const isOR = provider === 'openrouter'

  if (
    status === 401 ||
    status === 403 ||
    /API key not valid|API_KEY_INVALID|Unauthorized/i.test(msg)
  ) {
    return {
      code: 'NO_API_KEY',
      message: isOR
        ? 'OpenRouter API key không hợp lệ hoặc thiếu quyền.'
        : 'API key không hợp lệ hoặc thiếu quyền.'
    }
  }
  if (isOR && status === 402) {
    return {
      code: 'API_ERROR',
      message:
        'Tài khoản OpenRouter hết credits hoặc số dư không đủ. Vui lòng nạp thêm credit trên openrouter.ai.'
    }
  }
  if (NETWORK_RE.test(msg)) {
    return {
      code: 'API_ERROR',
      message: isLocal
        ? `Không kết nối được tới LM Studio tại ${localUrl()}. Hãy mở LM Studio, bấm Start Server (và load model), rồi thử lại.`
        : isOR
          ? 'Không kết nối được tới OpenRouter API, kiểm tra kết nối mạng rồi thử lại.'
          : 'Không kết nối được tới Gemini, kiểm tra kết nối mạng rồi thử lại.'
    }
  }
  if (status === 429) {
    return {
      code: 'API_RATE_LIMIT',
      message: isOR
        ? 'OpenRouter báo vượt giới hạn tốc độ (rate limit) hoặc nhà cung cấp model đang quá tải. Chờ vài phút rồi thử lại.'
        : 'Gemini báo vượt giới hạn tốc độ/quota. Chờ vài phút rồi thử lại.'
    }
  }
  if (status === 404) {
    return {
      code: 'API_ERROR',
      message: isLocal
        ? `Model chưa được tải trong LM Studio (hoặc tên sai). Vào LM Studio load model rồi thử lại. (${truncate(msg)})`
        : `Model không tồn tại hoặc đã bị tắt. Vào Cài đặt → Kiểm tra model. (${truncate(msg)})`
    }
  }
  if (isLocal && status !== undefined && status >= 400 && NO_IMAGE_RE.test(msg)) {
    return {
      code: 'API_ERROR',
      message:
        'Model hiện tại không hỗ trợ ảnh. Tải model vision (vd qwen2.5-vl) hoặc chuyển sang provider Gemini trong Cài đặt.'
    }
  }
  if (isLocal && status === 400 && /model/i.test(msg)) {
    return {
      code: 'API_ERROR',
      message: `Model chưa được tải trong LM Studio (hoặc tên sai). Vào LM Studio load model rồi thử lại. (${truncate(msg)})`
    }
  }
  if (status !== undefined && status >= 400) {
    return { code: 'API_ERROR', message: msg }
  }
  if (STREAM_ERR_RE.test(msg)) {
    return {
      code: 'API_ERROR',
      message: 'Luồng phản hồi từ AI bị ngắt giữa chừng. Hãy thử gửi lại câu hỏi.'
    }
  }
  return { code: 'INTERNAL', message: msg }
}
