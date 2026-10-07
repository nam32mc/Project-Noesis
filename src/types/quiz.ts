export interface QuizQuestion {
  id: string
  question: string
  options: string[]
  correct_index: number
  explanation: string
  source_chunk_id?: string
  source_page?: number
}

export interface QuizSession {
  id: string
  workspace_id: string
  title: string
  questions: QuizQuestion[]
  user_answers: Record<string, number>
  score?: number
  created_at: number
  completed_at?: number
}
