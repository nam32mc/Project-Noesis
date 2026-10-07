import { Workspace, IndexedFile, FileNode, DocxParseData, PptxParseData } from './workspace'
import { ChatSession, Message, Citation } from './chat'
import { QuizQuestion } from './quiz'

export interface IPCChannels {
  // Workspace / Files
  'dialog:openFolder': () => Promise<string | null>
  'workspace:openAndScan': (
    folderPath?: string
  ) => Promise<{ workspace: Workspace; files: IndexedFile[]; tree: FileNode } | null>
  'workspace:getFiles': (workspaceId: string) => Promise<IndexedFile[]>
  'workspace:getAll': () => Promise<Workspace[]>
  'file:readBuffer': (filePath: string) => Promise<Uint8Array>
  'file:readDocx': (filePath: string) => Promise<DocxParseData>
  'file:readPptx': (filePath: string) => Promise<PptxParseData>
  'workspace:index': (workspaceId: string) => Promise<{ indexedCount: number }>

  // RAG & Chat
  'rag:query': (args: {
    query: string
    sessionId: string
    mode?: 'rag' | 'socratic'
  }) => Promise<{ answer: string; citations: Citation[] }>
  'rag:ask-snapshot': (args: {
    imageBase64: string
    prompt: string
    pageNum?: number
  }) => Promise<{ answer: string }>
  'chat:getHistory': (sessionId: string) => Promise<Message[]>
  'chat:createSession': (args: {
    workspaceId: string
    title: string
    mode: 'rag' | 'socratic'
  }) => Promise<ChatSession>

  // Quiz
  'quiz:generate': (args: {
    workspaceId: string
    count: number
    difficulty?: string
  }) => Promise<QuizQuestion[]>

  // Settings
  'settings:get': (key: string) => Promise<string | null>
  'settings:set': (args: { key: string; value: string }) => Promise<void>
  'settings:getAll': () => Promise<Record<string, string>>
}
