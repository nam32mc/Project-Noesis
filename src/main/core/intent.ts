export type QuickIntent = 'chitchat' | 'full'

const MATH_OR_CODE_RE = /[$=+\-*/^\\{}[\]<>]|\w\s*\([^)]*\)|\d/

const ACADEMIC_KW_RE =
  /\b(chuong|slide|trang|dinh ly|cong thuc|tom tat|giai thich|bai tap|bai giang|mo phong|do thi|code|lap trinh|thuat toan|ham|ma tran|dao ham|tich phan|quy nap|gioi han|vi phan|tai lieu|file|pdf|pptx|docx|quiz|trac nghiem|vi du|tai sao|la gi|nhu the nao|khac nhau|chung minh|tinh|giai|phan tich|so sanh|ve)\b/

const FOLLOWUP_ACK_SET = new Set([
  'ok',
  'oke',
  'okay',
  'ok ban',
  'ok nhe',
  'ok nha',
  'co',
  'duoc',
  'duoc do',
  'dc',
  'uk',
  'uh',
  'uhm',
  'vang',
  'da',
  'tiep',
  'tiep di',
  'tiep tuc',
  'lam di',
  'thu di',
  'dong y',
  'yes',
  'yep',
  'yeah',
  'sure',
  'go',
  'next',
  'continue'
])

const CHITCHAT_EXACT = new Set([
  'hi',
  'hello',
  'hey',
  'yo',
  'alo',
  'chao',
  'xin chao',
  'chao ban',
  'chao noesis',
  'hello noesis',
  'hi noesis',
  'good morning',
  'good afternoon',
  'good evening',
  'cam on',
  'cam on ban',
  'cam on nha',
  'cam on nhe',
  'cam on nhieu',
  'thank',
  'thanks',
  'thank you',
  'tks',
  'ty',
  'bye',
  'tam biet',
  'hen gap lai',
  'chuc ngu ngon',
  'ok',
  'oke',
  'okay',
  'ok ban',
  'ok nhe',
  'hieu roi',
  'ok hieu roi',
  'da hieu',
  'ban la ai',
  'ban ten gi',
  'ban lam duoc gi',
  'giup minh voi',
  'giup toi voi',
  'test',
  'ping'
])

export function normalizeVietnamese(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function lastAssistantEndsWithQuestion(msg?: string): boolean {
  if (!msg) return false
  const withoutLinks = msg.replace(/\[[^\]]+\]\(lesson:[^)]+\)/g, '')
  const lines = withoutLinks
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^\*\(đã dừng\)\*$/.test(l))

  const lastLine = lines.at(-1)
  if (!lastLine) return false
  const cleanedTail = lastLine.replace(/[*_`~>"')\]]+\s*$/g, '').trim()
  return cleanedTail.endsWith('?')
}

/**
 * Phân loại nhanh bằng luật (0 ms) xem tin nhắn có chắc chắn chỉ là câu xã giao ngắn
 * hay cần đi qua toàn bộ luồng RAG + prompt đầy đủ. Mặc định luôn trả về 'full'
 * khi không chắc chắn để tránh nuốt nhầm câu hỏi học tập hoặc câu trả lời nối tiếp.
 */
export function classifyQuickIntent(
  text: string,
  lastAssistantMsg?: string,
  workspaceFileNames?: string[]
): QuickIntent {
  const trimmed = text.trim()
  if (!trimmed || trimmed.length > 40) return 'full'

  if (MATH_OR_CODE_RE.test(trimmed)) return 'full'

  const norm = normalizeVietnamese(trimmed)
  const cleaned = norm
    .replace(/[!?.~,;:'"…\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (!cleaned) return 'full'

  if (workspaceFileNames && workspaceFileNames.length > 0) {
    for (const fileName of workspaceFileNames) {
      const fNorm = normalizeVietnamese(fileName)
      const stem = fNorm.replace(/\.[^.]+$/, '')
      if ((fNorm && norm.includes(fNorm)) || (stem.length >= 4 && norm.includes(stem))) {
        return 'full'
      }
    }
  }

  if (ACADEMIC_KW_RE.test(cleaned)) return 'full'

  if (lastAssistantEndsWithQuestion(lastAssistantMsg) && FOLLOWUP_ACK_SET.has(cleaned)) {
    return 'full'
  }

  return CHITCHAT_EXACT.has(cleaned) ? 'chitchat' : 'full'
}

const EXPLICIT_VISUAL_RE =
  /\b(ve|do thi|mo phong|bieu do|so do|truc quan|minh hoa|hinh ve|canvas|tuong tac|plot|graph|diagram|chart|visual|sua hinh|sua mo phong|cap nhat mo phong|them nhan|them vector)\b/

const TEXT_OVERVIEW_RE =
  /\b(liet ke|tom tat|tong hop|danh sach|muc luc|cac dinh ly|cac khai niem|dinh nghia la gi|so sanh bang chu|viet bao cao|dich sang|sua chinh ta|ke ten|neu ten)\b/

/**
 * Bộ định tuyến Suitability (0 ms): trong chế độ Trực quan, tránh ép vẽ <canvas> + slider
 * vô nghĩa cho các câu hỏi thuần liệt kê/tóm tắt văn bản (như "Liệt kê các định lý quan trọng"),
 * trừ khi người dùng chủ động yêu cầu vẽ/mô phỏng/sơ đồ.
 */
export function shouldGenerateVisual(text: string): boolean {
  const norm = normalizeVietnamese(text)
  if (!norm) return false
  if (EXPLICIT_VISUAL_RE.test(norm)) return true
  if (TEXT_OVERVIEW_RE.test(norm)) return false
  return true
}
