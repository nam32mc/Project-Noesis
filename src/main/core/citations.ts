export function normalizeCitations(
  text: string,
  valid: Set<string>
): { text: string; cited: string[] } {
  // 1) [C1, C2] hoặc [C1; C2] -> [C1][C2]
  let out = text.replace(/\[\s*(C\d+(?:\s*[,;]\s*C\d+)+)\s*\]/g, (_m, g: string) =>
    g
      .split(/\s*[,;]\s*/)
      .map((r) => `[${r}]`)
      .join('')
  )

  // 2) Bỏ mã không hợp lệ, thu thập mã hợp lệ theo thứ tự xuất hiện
  const cited: string[] = []
  out = out.replace(/\[(C\d+)\]/g, (m, r: string) => {
    if (!valid.has(r)) return ''
    if (!cited.includes(r)) cited.push(r)
    return m
  })

  return { text: out.replace(/[ \t]+\n/g, '\n'), cited }
}
