import { tokenizeVi } from './tokenize'

const STOP = new Set([
  'là',
  'và',
  'của',
  'có',
  'cho',
  'các',
  'một',
  'những',
  'được',
  'trong',
  'khi',
  'thì',
  'để',
  'với',
  'này',
  'đó',
  'gì',
  'nào',
  'như',
  'không',
  'hãy',
  'tôi',
  'bạn',
  'em',
  'thế',
  'sao',
  'the',
  'a',
  'an',
  'of',
  'is',
  'are',
  'to',
  'in'
])

export function buildFtsQuery(q: string, maxTokens = 12): string | null {
  const toks = tokenizeVi(q)
    .filter((t) => !STOP.has(t))
    .slice(0, maxTokens)

  if (toks.length === 0) return null

  const parts = new Set<string>(toks.map((t) => `"${t}"`))
  for (let i = 0; i < toks.length - 1; i++) {
    parts.add(`"${toks[i]} ${toks[i + 1]}"`) // cụm 2 âm tiết (từ ghép tiếng Việt)
  }

  return [...parts].join(' OR ')
}
