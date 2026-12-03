const OPEN_TAG_RE = /<think(?:ing)?>/i
const CLOSE_TAG_RE = /<\/think(?:ing)?>/i
const THINK_TAGS = ['<think>', '</think>', '<thinking>', '</thinking>']

function pendingTagPrefixLen(s: string): number {
  const lastLt = s.lastIndexOf('<')
  if (lastLt === -1) return 0
  const tail = s.slice(lastLt).toLowerCase()
  if (tail.length >= 11) return 0
  return THINK_TAGS.some((tag) => tag.startsWith(tail)) ? tail.length : 0
}

export function stripThinking(text: string): string {
  let out = text
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<thinking>[\s\S]*?<\/thinking>/gi, '')

  // Nếu template của model tự chèn <think> ở prompt thì output chỉ có thẻ đóng </think> mồ côi
  const orphanClose = /^[\s\S]*<\/think(?:ing)?>/i
  if (orphanClose.test(out)) {
    out = out.replace(orphanClose, '')
  }

  // Cắt bỏ khối <think> chưa kịp đóng nếu stream bị ngắt giữa chừng và xóa thẻ thừa
  out = out
    .replace(/<think(?:ing)?>[\s\S]*$/gi, '')
    .replace(/<\/?think(?:ing)?>/gi, '')

  return out.trim()
}

export interface ThinkStreamFilter {
  push: (chunk: string) => string
  flush: () => string
}

export function createThinkStreamFilter(): ThinkStreamFilter {
  let inThink = false
  let buf = ''

  return {
    push(chunk: string): string {
      if (!chunk) return ''
      buf += chunk
      let out = ''

      while (buf.length > 0) {
        if (inThink) {
          const closeMatch = CLOSE_TAG_RE.exec(buf)
          if (closeMatch) {
            buf = buf.slice(closeMatch.index + closeMatch[0].length)
            inThink = false
            continue
          }
          const keep = pendingTagPrefixLen(buf)
          buf = keep > 0 ? buf.slice(buf.length - keep) : ''
          break
        }

        const openMatch = OPEN_TAG_RE.exec(buf)
        const closeMatch = CLOSE_TAG_RE.exec(buf)

        if (closeMatch && (!openMatch || closeMatch.index < openMatch.index)) {
          // Gặp </think> khi chưa thấy <think>: bỏ phần suy luận trước thẻ đóng và phát phần sau
          buf = buf.slice(closeMatch.index + closeMatch[0].length)
          continue
        }

        if (openMatch) {
          if (openMatch.index > 0) {
            out += buf.slice(0, openMatch.index)
          }
          buf = buf.slice(openMatch.index + openMatch[0].length)
          inThink = true
          continue
        }

        const keep = pendingTagPrefixLen(buf)
        const emitLen = buf.length - keep
        if (emitLen > 0) {
          out += buf.slice(0, emitLen)
          buf = buf.slice(emitLen)
        }
        break
      }

      return out
    },

    flush(): string {
      const rest = inThink ? '' : buf.replace(/<\/?think(?:ing)?>/gi, '')
      buf = ''
      return rest
    }
  }
}
