/**
 * ===================================================================================
 * QUIZ PANEL (src/components/quiz/QuizPanel.tsx)
 * ===================================================================================
 * Giao diện quiz trắc nghiệm MCQ hoàn chỉnh:
 *  - Màn hình Start: chọn số câu, bấm tạo quiz
 *  - Màn hình Question: hiện câu hỏi, 4 đáp án, progress bar
 *  - Màn hình Result: điểm, giải thích từng câu, highlight đúng/sai
 * ===================================================================================
 */

import React, { useState, useCallback } from 'react'
import { BookOpen, CheckCircle, XCircle, ChevronRight, RotateCcw, Loader2, Sparkles } from 'lucide-react'
import { useWorkspaceStore } from '../../store/workspaceStore'

interface QuizQuestion {
  id: string
  question: string
  options: string[]
  correct_index: number
  explanation: string
  source_page?: number
}

interface QuizSession {
  id: string
  title: string
  questions: QuizQuestion[]
}

type QuizPhase = 'idle' | 'loading' | 'active' | 'result'

export const QuizPanel: React.FC = () => {
  const currentWorkspace = useWorkspaceStore((s) => s.currentWorkspace)
  const [phase, setPhase] = useState<QuizPhase>('idle')
  const [questionCount, setQuestionCount] = useState(5)
  const [quiz, setQuiz] = useState<QuizSession | null>(null)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [selectedOption, setSelectedOption] = useState<number | null>(null)
  const [showExplanation, setShowExplanation] = useState(false)
  const [result, setResult] = useState<{ score: number; total: number; percentage: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const currentQuestion = quiz?.questions[currentIdx]
  const isLastQuestion = quiz ? currentIdx === quiz.questions.length - 1 : false
  const hasAnswered = currentQuestion ? answers[currentQuestion.id] !== undefined : false

  const handleStart = useCallback(async () => {
    if (!currentWorkspace) return
    setPhase('loading')
    setError(null)
    try {
      const newQuiz = await window.electronAPI.generateQuiz(
        currentWorkspace.id,
        `Quiz — ${new Date().toLocaleDateString('vi-VN')}`,
        questionCount
      )
      setQuiz(newQuiz)
      setCurrentIdx(0)
      setAnswers({})
      setSelectedOption(null)
      setShowExplanation(false)
      setResult(null)
      setPhase('active')
    } catch (err: any) {
      setError(err.message || 'Không tạo được quiz. Kiểm tra API key và tài liệu đã được index.')
      setPhase('idle')
    }
  }, [currentWorkspace, questionCount])

  const handleSelectOption = (idx: number) => {
    if (hasAnswered) return
    setSelectedOption(idx)
    setAnswers((prev) => ({ ...prev, [currentQuestion!.id]: idx }))
    setShowExplanation(true)
  }

  const handleNext = () => {
    if (isLastQuestion) {
      handleFinish()
    } else {
      setCurrentIdx((i) => i + 1)
      setSelectedOption(null)
      setShowExplanation(false)
    }
  }

  const handleFinish = async () => {
    if (!quiz) return
    try {
      const res = await window.electronAPI.submitQuiz(quiz.id, answers)
      setResult(res)
      setPhase('result')
    } catch {
      // Even if submit fails, show result from local state
      const correct = quiz.questions.filter(
        (q) => answers[q.id] === q.correct_index
      ).length
      setResult({ score: correct, total: quiz.questions.length, percentage: Math.round((correct / quiz.questions.length) * 100) })
      setPhase('result')
    }
  }

  const handleReset = () => {
    setPhase('idle')
    setQuiz(null)
    setAnswers({})
    setResult(null)
    setError(null)
    setSelectedOption(null)
    setShowExplanation(false)
  }

  if (!currentWorkspace) {
    return (
      <div className="quiz-empty-state">
        <BookOpen size={32} style={{ color: 'var(--vsc-text-muted)', marginBottom: 8 }} />
        <p style={{ color: 'var(--vsc-text-muted)', fontSize: '0.82rem' }}>
          Mở một workspace để bắt đầu tạo quiz.
        </p>
      </div>
    )
  }

  /* === IDLE PHASE === */
  if (phase === 'idle') {
    return (
      <div className="quiz-start-screen">
        <div className="quiz-start-icon">
          <Sparkles size={28} />
        </div>
        <h3 className="quiz-start-title">Smart Quiz Generator</h3>
        <p className="quiz-start-desc">
          AI sẽ tạo câu hỏi trắc nghiệm MCQ từ tài liệu của bạn và tự động chấm điểm kèm giải thích.
        </p>

        {error && (
          <div className="quiz-error-box">
            <XCircle size={14} />
            <span>{error}</span>
          </div>
        )}

        <div className="quiz-count-selector">
          <label>Số câu hỏi:</label>
          <div className="quiz-count-btns">
            {[3, 5, 10].map((n) => (
              <button
                key={n}
                className={`quiz-count-btn ${questionCount === n ? 'active' : ''}`}
                onClick={() => setQuestionCount(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <button className="quiz-start-btn" onClick={handleStart}>
          <Sparkles size={15} />
          Tạo Quiz Ngay
        </button>
      </div>
    )
  }

  /* === LOADING PHASE === */
  if (phase === 'loading') {
    return (
      <div className="quiz-loading-screen">
        <Loader2 size={32} className="quiz-spinner" />
        <p style={{ color: 'var(--vsc-text-muted)', fontSize: '0.84rem', marginTop: 12 }}>
          AI đang tạo câu hỏi từ tài liệu của bạn...
        </p>
      </div>
    )
  }

  /* === ACTIVE PHASE === */
  if (phase === 'active' && quiz && currentQuestion) {
    const progress = ((currentIdx) / quiz.questions.length) * 100

    return (
      <div className="quiz-active-screen">
        {/* Progress */}
        <div className="quiz-progress-header">
          <span className="quiz-progress-label">
            Câu {currentIdx + 1} / {quiz.questions.length}
          </span>
          <div className="quiz-progress-bar">
            <div className="quiz-progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>

        {/* Question */}
        <div className="quiz-question-box">
          <p className="quiz-question-text">{currentQuestion.question}</p>
          {currentQuestion.source_page && (
            <span className="quiz-source-tag">Trang {currentQuestion.source_page}</span>
          )}
        </div>

        {/* Options */}
        <div className="quiz-options-list">
          {currentQuestion.options.map((opt, idx) => {
            let optClass = 'quiz-option'
            if (hasAnswered) {
              if (idx === currentQuestion.correct_index) optClass += ' correct'
              else if (idx === selectedOption) optClass += ' wrong'
              else optClass += ' dim'
            } else if (selectedOption === idx) {
              optClass += ' selected'
            }

            return (
              <button
                key={idx}
                className={optClass}
                onClick={() => handleSelectOption(idx)}
                disabled={hasAnswered}
              >
                <span className="quiz-option-letter">{String.fromCharCode(65 + idx)}</span>
                <span className="quiz-option-text">{opt}</span>
                {hasAnswered && idx === currentQuestion.correct_index && (
                  <CheckCircle size={15} className="quiz-icon-correct" />
                )}
                {hasAnswered && idx === selectedOption && idx !== currentQuestion.correct_index && (
                  <XCircle size={15} className="quiz-icon-wrong" />
                )}
              </button>
            )
          })}
        </div>

        {/* Explanation */}
        {showExplanation && (
          <div className="quiz-explanation">
            <strong>Giải thích:</strong> {currentQuestion.explanation}
          </div>
        )}

        {/* Next button */}
        {hasAnswered && (
          <button className="quiz-next-btn" onClick={handleNext}>
            {isLastQuestion ? 'Xem Kết Quả' : 'Câu Tiếp'}
            <ChevronRight size={15} />
          </button>
        )}
      </div>
    )
  }

  /* === RESULT PHASE === */
  if (phase === 'result' && quiz && result) {
    const isPassed = result.percentage >= 60

    return (
      <div className="quiz-result-screen">
        <div className={`quiz-result-badge ${isPassed ? 'pass' : 'fail'}`}>
          {isPassed ? <CheckCircle size={28} /> : <XCircle size={28} />}
        </div>

        <div className="quiz-result-score">
          <span className="quiz-result-num">{result.score}/{result.total}</span>
          <span className="quiz-result-pct">{result.percentage}%</span>
        </div>

        <p className="quiz-result-verdict">
          {result.percentage >= 80 ? '🎉 Xuất sắc! Bạn nắm rất vững kiến thức.' :
           result.percentage >= 60 ? '👍 Khá tốt! Ôn lại phần còn thiếu nhé.' :
           '📚 Cần ôn thêm. Đọc lại tài liệu và thử lại!'}
        </p>

        {/* Review all questions */}
        <div className="quiz-review-list">
          {quiz.questions.map((q, i) => {
            const userAns = answers[q.id]
            const isCorrect = userAns === q.correct_index
            return (
              <div key={q.id} className={`quiz-review-item ${isCorrect ? 'correct' : 'wrong'}`}>
                <div className="quiz-review-header">
                  <span className="quiz-review-num">#{i + 1}</span>
                  {isCorrect
                    ? <CheckCircle size={13} style={{ color: 'var(--accent-green)' }} />
                    : <XCircle size={13} style={{ color: 'var(--accent-red)' }} />}
                </div>
                <p className="quiz-review-question">{q.question}</p>
                <p className="quiz-review-answer">
                  Đáp án đúng: <strong>{String.fromCharCode(65 + q.correct_index)}. {q.options[q.correct_index]}</strong>
                </p>
                <p className="quiz-review-explain">{q.explanation}</p>
              </div>
            )
          })}
        </div>

        <button className="quiz-reset-btn" onClick={handleReset}>
          <RotateCcw size={14} />
          Làm Quiz Mới
        </button>
      </div>
    )
  }

  return null
}
