export interface Workspace {
  id: string
  name: string
  path: string
  created_at: number
  last_indexed: number
}

export type SupportedFileType =
  | 'pdf'
  | 'pptx'
  | 'docx'
  | 'text'
  | 'code'
  | 'markdown'
  | 'image'
  | 'json'
  | 'archive'
  | 'audio'
  | 'video'
  | 'other'

export interface IndexedFile {
  id: string
  workspace_id: string
  filename: string
  file_type: SupportedFileType
  file_path: string
  total_pages?: number
  chunk_count?: number
  size?: number
}

export interface FileNode {
  id: string
  name: string
  path: string
  kind: 'directory' | 'file'
  fileType?: SupportedFileType
  children?: FileNode[]
  size?: number
  extension?: string
}

export interface Chunk {
  id: string
  file_id: string
  content: string
  page_num: number
  slide_title?: string
  bbox_json?: string // JSON of bounding box coordinates
}

export interface DocxParseData {
  html: string
  messages: string[]
}

export interface PptxSlideData {
  slideNumber: number
  title: string
  paragraphs: string[]
  rawText: string
}

export interface PptxParseData {
  totalSlides: number
  slides: PptxSlideData[]
}
