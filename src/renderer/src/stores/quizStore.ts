import { create } from 'zustand'
import { ipc } from '../lib/ipc'
import type { Quiz, QuizSummary, QuizAttemptResult } from '@shared/types'
import { useUiStore } from './uiStore'

export type QuizPhase = 'idle' | 'generating' | 'taking' | 'result'
export type QuizDifficulty = 'easy' | 'medium' | 'hard'

interface QuizState {
  phase: QuizPhase
  quiz: Quiz | null
  answers: (number | null)[]
  result: QuizAttemptResult | null
  history: QuizSummary[]
  selectedFileIds: string[]
  count: number
  difficulty: QuizDifficulty
  isLoadingHistory: boolean

  setCount: (count: number) => void
  setDifficulty: (difficulty: QuizDifficulty) => void
  setSelectedFileIds: (fileIds: string[]) => void
  toggleFileId: (fileId: string) => void
  loadHistory: (workspaceId: string) => Promise<void>
  generate: (workspaceId: string) => Promise<void>
  open: (quizId: string) => Promise<void>
  answer: (questionIndex: number, optionIndex: number) => void
  submit: () => Promise<void>
  retake: () => void
  close: () => void
}

export const useQuizStore = create<QuizState>((set, get) => ({
  phase: 'idle',
  quiz: null,
  answers: [],
  result: null,
  history: [],
  selectedFileIds: [],
  count: 5,
  difficulty: 'medium',
  isLoadingHistory: false,

  setCount: (count: number) => set({ count }),
  setDifficulty: (difficulty: QuizDifficulty) => set({ difficulty }),
  setSelectedFileIds: (selectedFileIds: string[]) => set({ selectedFileIds }),

  toggleFileId: (fileId: string) => {
    const { selectedFileIds } = get()
    if (selectedFileIds.includes(fileId)) {
      set({ selectedFileIds: selectedFileIds.filter((id) => id !== fileId) })
    } else {
      set({ selectedFileIds: [...selectedFileIds, fileId] })
    }
  },

  loadHistory: async (workspaceId: string) => {
    set({ isLoadingHistory: true })
    try {
      const list = await ipc('quiz:list', { workspaceId })
      set({ history: list, isLoadingHistory: false })
    } catch (err) {
      console.error('Failed to load quiz history:', err)
      set({ isLoadingHistory: false })
    }
  },

  generate: async (workspaceId: string) => {
    const { selectedFileIds, count, difficulty } = get()
    if (selectedFileIds.length === 0) {
      useUiStore.getState().addToast('warning', 'Vui lòng chọn ít nhất một tệp để tạo đề thi.')
      return
    }

    set({ phase: 'generating' })
    useUiStore.getState().setCenterView('quiz')

    try {
      const generated = await ipc('quiz:generate', {
        workspaceId,
        fileIds: selectedFileIds,
        count,
        difficulty
      })

      set({
        quiz: generated,
        answers: new Array(generated.questions.length).fill(null),
        result: null,
        phase: 'taking'
      })

      void get().loadHistory(workspaceId)
    } catch (err) {
      console.error('Failed to generate quiz:', err)
      set({ phase: 'idle' })
      useUiStore
        .getState()
        .addToast('error', err instanceof Error ? err.message : 'Không thể tạo đề thi trắc nghiệm')
    }
  },

  open: async (quizId: string) => {
    try {
      const loaded = await ipc('quiz:get', { quizId })
      set({
        quiz: loaded,
        answers: new Array(loaded.questions.length).fill(null),
        result: null,
        phase: 'taking'
      })
      useUiStore.getState().setCenterView('quiz')
    } catch (err) {
      console.error('Failed to open quiz:', err)
      useUiStore
        .getState()
        .addToast('error', err instanceof Error ? err.message : 'Không thể mở đề thi')
    }
  },

  answer: (questionIndex: number, optionIndex: number) => {
    const { answers } = get()
    const nextAnswers = [...answers]
    nextAnswers[questionIndex] = optionIndex
    set({ answers: nextAnswers })
  },

  submit: async () => {
    const { quiz, answers } = get()
    if (!quiz) return

    try {
      const res = await ipc('quiz:submit', {
        quizId: quiz.id,
        answers
      })

      set({
        result: res,
        phase: 'result'
      })

      void get().loadHistory(quiz.workspaceId)
    } catch (err) {
      console.error('Failed to submit quiz:', err)
      useUiStore
        .getState()
        .addToast('error', err instanceof Error ? err.message : 'Không thể nộp bài')
    }
  },

  retake: () => {
    const { quiz } = get()
    if (!quiz) return
    set({
      answers: new Array(quiz.questions.length).fill(null),
      result: null,
      phase: 'taking'
    })
  },

  close: () => {
    set({
      phase: 'idle',
      quiz: null,
      answers: [],
      result: null
    })
    useUiStore.getState().setCenterView('documents')
  }
}))
