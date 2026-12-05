/**
 * Danh mục trực quan tổng quát (Subject-Agnostic Component Catalog) theo mô hình
 * Vercel `json-render` / Google A2UI: mô tả thuần theo DẠNG DỮ LIỆU & CƠ CHẾ TƯƠNG TÁC,
 * KHÔNG hardcode theo bất kỳ môn học hay bài tập cụ thể nào.
 */

export interface VisualCatalogEntry {
  kind: 'algo_stepper' | 'calculus_2d' | 'linalg_2d' | 'concept_graph'
  whenToUse: string
  schemaSummary: string
}

export const VISUAL_CATALOG: readonly VisualCatalogEntry[] = [
  {
    kind: 'algo_stepper',
    whenToUse:
      'Mọi tiến trình nhiều bước, biến đổi bảng/ma trận/mảng/trạng thái theo trình tự, hoặc mô phỏng luồng hoạt động từng bước.',
    schemaSummary:
      '{"kind":"algo_stepper","title":string,"subtitle"?:string,"pseudocode":string[],"steps":[{"label":string,"explanation":string,"activeLine"?:number,"matrix"?:number[][],"augmentedCols"?:number,"highlightRow"?:number(hàng trụ/hàng tham chiếu),"targetRow"?:number(hàng đang biến đổi),"pivotCell"?:[row,col],"array"?:(number|string)[],"pointers"?:Record<string,number>,"highlightIndices"?:number[],"metrics"?:Record<string,string|number>}],"poeChallenge"?:string}'
  },
  {
    kind: 'calculus_2d',
    whenToUse:
      'Mọi mối quan hệ hàm số 1 biến y = f(x), đường cong, tốc độ biến thiên/tiếp tuyến, diện tích dưới đường cong, hoặc so sánh 2 đường cong.',
    schemaSummary:
      '{"kind":"calculus_2d","title":string,"subtitle"?:string,"expr":string(Math.js),"compareExpr"?:string,"compareLabel"?:string,"xRange":[min,max],"yRange"?:[min,max],"feature":"tangent"|"secant"|"riemann"|"plot","x0":number,"dx"?:number,"riemannN"?:number,"presets"?:[{"label":string,"expr"?:string,"x0"?:number,"dx"?:number,"riemannN"?:number,"feature"?:string}],"poeChallenge"?:string}'
  },
  {
    kind: 'linalg_2d',
    whenToUse:
      'Mọi phép biến đổi tuyến tính 2D, tổng hợp vector, biến dạng lưới tọa độ, diện tích/định hướng hoặc hướng bất biến trong mặt phẳng.',
    schemaSummary:
      '{"kind":"linalg_2d","title":string,"subtitle"?:string,"matrix":[[a,b],[c,d]],"testVector"?:[x,y],"showUnitCircle":boolean,"showEigenvectors":boolean,"presets"?:[{"label":string,"matrix":[[a,b],[c,d]]}],"poeChallenge"?:string}'
  },
  {
    kind: 'concept_graph',
    whenToUse:
      'Mọi sơ đồ quan hệ, kiến trúc hệ thống, luồng nhân quả, phân loại khái niệm hoặc cây phụ thuộc giữa các ý tưởng (nên có 5–10 nút kèm chi tiết/công thức cụ thể).',
    schemaSummary:
      '{"kind":"concept_graph","title":string,"subtitle"?:string,"nodes":[{"id":string,"label":string,"detail":string,"formula"?:string,"category":"core"|"theorem"|"method"|"warning"}],"edges":[{"from":string,"to":string,"label"?:string}],"poeChallenge"?:string}'
  }
] as const

export function buildVisualCatalogPrompt(allowCustomSandbox: boolean): string {
  const catalogLines = VISUAL_CATALOG.map(
    (entry, idx) =>
      `${idx + 1}. \`kind: "${entry.kind}"\` — Dùng khi: ${entry.whenToUse}\n   Schema: \`${entry.schemaSummary}\``
  ).join('\n')

  const sandboxOption = allowCustomSandbox
    ? `\n\nPHƯƠNG ÁN MỞ RỘNG (chỉ dùng khi chủ đề KHÔNG phù hợp với bất kỳ dạng nào trong 4 khối Catalog trên — ví dụ mô phỏng vật lý 2D, mạch điện, phân tử, biểu đồ nhiều chuỗi, giao thức mạng...):
- Mở ĐÚNG 1 khối \`\`\`html ... \`\`\` độc lập (nền tối #1e1e1e, chữ #e5e7eb, điểm nhấn #3b82f6/#10b981/#f59e0b).
- Sandbox đã cài sẵn 100% offline các thư viện (KHÔNG dùng CDN ngoài):
  - \`<script src="noesis-lesson://assets/chart.umd.js"></script>\` (biến toàn cục \`Chart\`)
  - \`<script src="noesis-lesson://assets/math.js"></script>\` (biến toàn cục \`math\`)
  - \`<link rel="stylesheet" href="noesis-lesson://assets/katex.min.css" />\` + \`<script src="noesis-lesson://assets/katex.min.js"></script>\` (biến toàn cục \`katex\`)
- Bắt buộc có nhãn trực tiếp rõ ràng, tương tác thực sự thay đổi mô hình và đóng đầy đủ \`</script></body></html>\`.`
    : ''

  return `DANH MỤC KHỐI TRỰC QUAN (Component Catalog — tự chọn ĐÚNG 1 dạng khớp nhất với cấu trúc dữ liệu của câu hỏi, KHÔNG ép vào dạng sai):
Xuất ĐÚNG 1 khối \`\`\`noesis-spec ... \`\`\` chứa JSON hợp lệ (không bình luận, không dấu phẩy thừa) theo 1 trong 4 schema sau:
${catalogLines}

Nguyên tắc chất lượng chung cho mọi môn học:
- Lấy số liệu, ví dụ và ký hiệu THẬT từ tài liệu/câu hỏi hiện tại; với \`algo_stepper\` hãy đi đủ 4–8 bước tính toán thực tế từ đầu đến kết quả cuối (không làm 1–2 bước sơ sài).
- Với \`calculus_2d\`, biểu thức dùng cú pháp Math.js chuẩn (ghi rõ dấu \`*\`, vd \`2*x^2\`).
- Luôn kèm \`poeChallenge\` (1 câu gợi ý ngắn để người học tự thử nghiệm và quan sát).
- Nếu câu hỏi thuần văn bản/không có lợi ích trực quan rõ rệt, KHÔNG cần tạo khối trực quan.${sandboxOption}`
}
