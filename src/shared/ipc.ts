import type {
  Workspace,
  FileEntry,
  ChatSession,
  ChatMessage,
  Quiz,
  QuizSummary,
  QuizAttemptResult,
  RetrievalMode,
  ApiProvider,
  ModelOption,
  AnswerDepth,
  SearchScope,
  ActiveViewerContext,
  ChatEvent,
  IndexProgress,
  VisualLesson,
  SideQuestionAnchor,
  SideQuestionThread,
  SideQuestionEvent
} from './types'

export interface IpcInvokeMap {
  // cửa sổ
  'win:minimize': { req: void; res: void }
  'win:toggleMaximize': { req: void; res: boolean } // trả true nếu đang maximize
  'win:close': { req: void; res: void }

  // settings
  'settings:get': {
    req: void
    res: {
      hasKey: boolean
      llmModel: string
      embeddingModel: string
      provider: ApiProvider
      localUrl: string
      rerankEnabled: boolean
    }
  }
  'settings:setKey': { req: { apiKey: string }; res: void }
  'settings:clearKey': { req: void; res: void }
  'settings:testKey': { req: void; res: { ok: boolean; message: string } }
  'settings:setModels': { req: { llmModel: string; embeddingModel: string }; res: void }
  'settings:setProvider': { req: { provider: ApiProvider; localUrl?: string }; res: void }
  'settings:setRerank': { req: { enabled: boolean }; res: void }
  'models:list': {
    req: void
    res: {
      llm: string[]
      embedding: string[]
      modelOptions?: ModelOption[]
      embeddingOptions?: ModelOption[]
    }
  }

  // workspace & file
  'workspace:open': { req: void; res: { workspace: Workspace; files: FileEntry[] } | null }
  'workspace:list': { req: void; res: Workspace[] }
  'workspace:load': {
    req: { workspaceId: string }
    res: { workspace: Workspace; files: FileEntry[] }
  }
  'workspace:remove': { req: { workspaceId: string }; res: void }
  'file:readBinary': { req: { fileId: string }; res: Uint8Array }
  'file:getDocxHtml': { req: { fileId: string }; res: { html: string } }
  'file:getPptxSlides': {
    req: { fileId: string }
    res: {
      slides: { index: number; title: string; paragraphs: string[]; images?: string[] }[]
    }
  }
  'debug:parseFile': {
    req: { fileId: string }
    res: {
      blocks: number
      chunks: number
      emptyPages: number[]
      sample: {
        label: string
        heading: string
        chars: number
        preview: string
      }[]
    }
  }

  // index
  'index:start': { req: { workspaceId: string; force?: boolean }; res: void }
  'index:cancel': { req: { workspaceId: string }; res: void }

  // chat
  'chat:listSessions': { req: { workspaceId: string }; res: ChatSession[] }
  'chat:createSession': { req: { workspaceId: string }; res: ChatSession }
  'chat:deleteSession': { req: { sessionId: string }; res: void }
  'chat:getMessages': { req: { sessionId: string }; res: ChatMessage[] }
  'chat:send': {
    req: {
      sessionId: string
      text: string
      mode: 'rag' | 'socratic' | 'visual'
      depth?: AnswerDepth
      scope?: SearchScope
      reveal?: boolean
      activeContext?: ActiveViewerContext
    }
    res: { requestId: string }
  }
  'chat:cancel': { req: { requestId: string }; res: void }
  'lesson:get': { req: { lessonId: string }; res: VisualLesson | null }
  'lesson:saveHtml': { req: { lessonId: string }; res: { savedPath: string | null } }
  'lesson:fixHtml': { req: { lessonId: string; errorMessage: string }; res: VisualLesson }
  'snapshot:ask': {
    req: {
      sessionId: string
      imageBase64: string
      action: 'explain' | 'latex' | 'quiz' | 'custom'
      question?: string
      thumbBase64?: string
    }
    res: { requestId: string }
  }

  // side questions
  'sideq:list': { req: { workspaceId: string }; res: SideQuestionThread[] }
  'sideq:create': {
    req: {
      workspaceId: string
      anchor: SideQuestionAnchor
      question: string
      imageBase64?: string
    }
    res: SideQuestionThread
  }
  'sideq:reply': { req: { threadId: string; question: string }; res: { ok: true } }
  'sideq:delete': { req: { threadId: string }; res: void }

  // quiz
  'quiz:generate': {
    req: {
      workspaceId: string
      fileIds: string[]
      count: number
      difficulty: 'easy' | 'medium' | 'hard'
    }
    res: Quiz
  }
  'quiz:get': { req: { quizId: string }; res: Quiz }
  'quiz:submit': { req: { quizId: string; answers: (number | null)[] }; res: QuizAttemptResult }
  'quiz:list': { req: { workspaceId: string }; res: QuizSummary[] }

  // eval (dev)
  'eval:run': {
    req: {
      workspaceId: string
      modes: RetrievalMode[]
      withRerank: boolean
      withGeneration: boolean
      limit?: number
    }
    res: { reportPath: string }
  }
}

export interface IpcEventMap {
  'chat:event': ChatEvent
  'sideq:event': SideQuestionEvent
  'index:progress': IndexProgress
  'eval:progress': { done: number; total: number; message: string }
}

export const INVOKE_CHANNELS = [
  'win:minimize',
  'win:toggleMaximize',
  'win:close',
  'settings:get',
  'settings:setKey',
  'settings:clearKey',
  'settings:testKey',
  'settings:setModels',
  'settings:setProvider',
  'settings:setRerank',
  'models:list',
  'workspace:open',
  'workspace:list',
  'workspace:load',
  'workspace:remove',
  'file:readBinary',
  'file:getDocxHtml',
  'file:getPptxSlides',
  'debug:parseFile',
  'index:start',
  'index:cancel',
  'chat:listSessions',
  'chat:createSession',
  'chat:deleteSession',
  'chat:getMessages',
  'chat:send',
  'chat:cancel',
  'lesson:get',
  'lesson:saveHtml',
  'lesson:fixHtml',
  'snapshot:ask',
  'sideq:list',
  'sideq:create',
  'sideq:reply',
  'sideq:delete',
  'quiz:generate',
  'quiz:get',
  'quiz:submit',
  'quiz:list',
  'eval:run'
] as const satisfies readonly (keyof IpcInvokeMap)[]

export const EVENT_CHANNELS = [
  'chat:event',
  'sideq:event',
  'index:progress',
  'eval:progress'
] as const satisfies readonly (keyof IpcEventMap)[]
