/**
 * ===================================================================================
 * BM25 KEYWORD SEARCH ENGINE (electron-services/retrieval/bm25-engine.ts)
 * ===================================================================================
 * Triển khai thuật toán BM25-Okapi thuần TypeScript — không cần dependency ngoài.
 *
 * Lý do cần BM25 song song với Vector Search:
 *  - Vector search (embedding) giỏi tìm ngữ nghĩa/paraphrase nhưng hay bỏ sót
 *    từ khoá tiếng Việt chính xác (tên riêng, ký hiệu toán, code snippet).
 *  - BM25 giỏi khớp từ khoá chính xác nhưng không hiểu ngữ nghĩa.
 *  - Kết hợp cả hai qua RRF sẽ cho kết quả tốt nhất.
 *
 * Công thức BM25:
 *   score(q, d) = Σ IDF(t) * f(t,d)*(k1+1) / (f(t,d) + k1*(1 - b + b*|d|/avgdl))
 *   Với k1=1.5, b=0.75 (standard params)
 * ===================================================================================
 */

export interface BM25Document {
  id: string
  file_id: string
  workspace_id: string
  content: string
  page_num: number
  slide_title?: string
  bbox_json?: string
  created_at: number
}

export interface BM25Result extends BM25Document {
  score: number
}

export class BM25Engine {
  private k1: number
  private b: number
  private documents: BM25Document[] = []
  private tokenizedDocs: string[][] = []
  private idf: Map<string, number> = new Map()
  private avgDocLength: number = 0

  constructor(k1 = 1.5, b = 0.75) {
    this.k1 = k1
    this.b = b
  }

  /**
   * Tokenize văn bản tiếng Việt: lowercase, tách từ, loại stop words cơ bản
   */
  private tokenize(text: string): string[] {
    const stopWords = new Set([
      'là', 'và', 'của', 'có', 'trong', 'với', 'để', 'cho', 'một', 'các',
      'được', 'này', 'đó', 'từ', 'theo', 'như', 'khi', 'không', 'bằng',
      'tại', 'về', 'sẽ', 'đã', 'những', 'thì', 'mà', 'còn', 'nếu', 'hay',
      'cũng', 'vì', 'sau', 'đến', 'trên', 'ra', 'tới', 'mình', 'ta',
      'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been',
      'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
      'can', 'could', 'should', 'may', 'might', 'of', 'in', 'on', 'at',
      'to', 'for', 'with', 'by', 'from', 'up', 'about', 'into', 'through'
    ])

    return text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')  // giữ chữ, số, khoảng trắng (Unicode-aware)
      .split(/\s+/)
      .filter(t => t.length > 1 && !stopWords.has(t))
  }

  /**
   * Nạp toàn bộ documents vào engine và tính IDF
   */
  indexDocuments(docs: BM25Document[]): void {
    this.documents = docs
    this.tokenizedDocs = docs.map(d => this.tokenize(d.content))

    // Tính average document length
    const totalLen = this.tokenizedDocs.reduce((sum, d) => sum + d.length, 0)
    this.avgDocLength = this.tokenizedDocs.length > 0 ? totalLen / this.tokenizedDocs.length : 1

    // Tính IDF cho từng term
    this.idf.clear()
    const N = docs.length

    const docFreq = new Map<string, number>()
    for (const tokens of this.tokenizedDocs) {
      const unique = new Set(tokens)
      for (const term of unique) {
        docFreq.set(term, (docFreq.get(term) || 0) + 1)
      }
    }

    for (const [term, df] of docFreq) {
      // IDF with smoothing: log((N - df + 0.5) / (df + 0.5) + 1)
      this.idf.set(term, Math.log((N - df + 0.5) / (df + 0.5) + 1))
    }
  }

  /**
   * Tìm kiếm Top-K documents phù hợp nhất với query
   */
  search(query: string, topK = 20): BM25Result[] {
    if (this.documents.length === 0) return []

    const queryTerms = this.tokenize(query)
    if (queryTerms.length === 0) return []

    const scores: number[] = new Array(this.documents.length).fill(0)

    for (const term of queryTerms) {
      const idfScore = this.idf.get(term) || 0
      if (idfScore === 0) continue

      for (let i = 0; i < this.tokenizedDocs.length; i++) {
        const docTokens = this.tokenizedDocs[i]
        const docLen = docTokens.length

        // Tần số xuất hiện của term trong document
        const tf = docTokens.filter(t => t === term).length
        if (tf === 0) continue

        // BM25 scoring formula
        const numerator = tf * (this.k1 + 1)
        const denominator = tf + this.k1 * (1 - this.b + this.b * (docLen / this.avgDocLength))
        scores[i] += idfScore * (numerator / denominator)
      }
    }

    // Sắp xếp và lấy Top-K
    return scores
      .map((score, i) => ({ ...this.documents[i], score }))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
  }
}

// Singleton instance — dùng chung cho toàn bộ Main Process
let engineInstance: BM25Engine | null = null
let indexedWorkspaceId: string | null = null

export function getBM25Engine(): BM25Engine {
  if (!engineInstance) {
    engineInstance = new BM25Engine()
  }
  return engineInstance
}

/**
 * Kiểm tra xem engine có đang index workspace này chưa
 */
export function isWorkspaceIndexed(workspaceId: string): boolean {
  return indexedWorkspaceId === workspaceId
}

/**
 * Đánh dấu workspace đã được index vào engine
 */
export function markWorkspaceIndexed(workspaceId: string): void {
  indexedWorkspaceId = workspaceId
}

/**
 * Reset engine khi user mở workspace mới
 */
export function resetBM25Engine(): void {
  engineInstance = new BM25Engine()
  indexedWorkspaceId = null
}
