import { describe, it, expect } from 'vitest'
import { extractVisualSpec } from '@shared/visual-spec'
import { buildVisualCatalogPrompt, VISUAL_CATALOG } from '@shared/visual-catalog'
import { maskStreamingHtml, VISUAL_STREAM_PLACEHOLDER } from '@shared/visual-lesson'
import { validateVisualSpecMath } from './validate-visual-spec'

describe('visual-catalog (subject-agnostic)', () => {
  it('exposes all 4 data-shape primitives without hardcoded subject examples', () => {
    expect(VISUAL_CATALOG.map((c) => c.kind)).toEqual([
      'algo_stepper',
      'calculus_2d',
      'linalg_2d',
      'concept_graph'
    ])
    const prompt = buildVisualCatalogPrompt(true)
    expect(prompt).not.toContain('Gauss-Jordan')
    expect(prompt).toContain('noesis-lesson://assets/chart.umd.js')
    expect(prompt).toContain('noesis-lesson://assets/katex.min.js')
  })
})

describe('extractVisualSpec & validateVisualSpecMath', () => {
  it('extracts valid algo_stepper spec for Gauss-Jordan and replaces fence with lesson card', () => {
    const md = `Giải thích phương pháp Khử Gauss-Jordan [C1].

\`\`\`noesis-spec
{
  "kind": "algo_stepper",
  "title": "Khử Gauss-Jordan hệ 2×2",
  "pseudocode": ["Chọn trụ", "Khử hàng 2"],
  "steps": [
    {
      "label": "Bước 0: Ma trận ban đầu",
      "explanation": "Hệ 2 ẩn dạng mở rộng [A|b].",
      "activeLine": 0,
      "matrix": [[2, 1, 5], [4, 3, 11]],
      "augmentedCols": 1,
      "highlightRow": 0,
      "pivotCell": [0, 0]
    },
    {
      "label": "Bước 1: R2 ← R2 - 2·R1",
      "explanation": "Khử phần tử (2,1) về 0.",
      "activeLine": 1,
      "matrix": [[2, 1, 5], [0, 1, 1]],
      "augmentedCols": 1,
      "highlightRow": 0,
      "targetRow": 1,
      "pivotCell": [0, 0]
    }
  ],
  "poeChallenge": "Nếu a11 = 0 thì sao?"
}
\`\`\``

    const { contentForChat, lesson, error } = extractVisualSpec(md, 'spec-1')
    expect(error).toBeUndefined()
    expect(lesson?.spec?.kind).toBe('algo_stepper')
    expect(contentForChat).toContain('[Khử Gauss-Jordan hệ 2×2](lesson:spec-1)')
    expect(contentForChat).not.toContain('noesis-spec')
    expect(validateVisualSpecMath(lesson!.spec!).ok).toBe(true)
  })

  it('validates calculus_2d mathjs expressions and rejects invalid syntax', () => {
    const validMd = `\`\`\`noesis-spec
{
  "kind": "calculus_2d",
  "title": "Đồ thị f(x)",
  "expr": "x^3 - 3*x",
  "xRange": [-3, 3],
  "feature": "tangent",
  "x0": 1
}
\`\`\``
    const valid = extractVisualSpec(validMd, 'spec-calc')
    expect(valid.lesson?.spec?.kind).toBe('calculus_2d')
    expect(validateVisualSpecMath(valid.lesson!.spec!).ok).toBe(true)

    const badMd = `\`\`\`noesis-spec
{
  "kind": "calculus_2d",
  "title": "Hàm lỗi",
  "expr": "x *** +++ (",
  "xRange": [-3, 3],
  "feature": "plot",
  "x0": 0
}
\`\`\``
    const bad = extractVisualSpec(badMd, 'spec-bad')
    expect(bad.lesson?.spec?.kind).toBe('calculus_2d')
    expect(validateVisualSpecMath(bad.lesson!.spec!).ok).toBe(false)
  })

  it('masks streaming noesis-spec fences in chat preview', () => {
    const streaming = 'Phần giải thích.\n\n```noesis-spec\n{"kind":"linalg_2d","title":"Ma tran'
    const masked = maskStreamingHtml(streaming)
    expect(masked.isGeneratingHtml).toBe(true)
    expect(masked.cleanText).toContain(VISUAL_STREAM_PLACEHOLDER)
    expect(masked.cleanText).not.toContain('linalg_2d')
  })
})
