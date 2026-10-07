import { promises as fs } from 'fs'
import { join, extname } from 'path'
import { FileNode, SupportedFileType } from '../../src/types/workspace'

export interface ScannedFile {
  filename: string
  file_type: 'pdf' | 'pptx' | 'docx'
  file_path: string
}

export interface ScanResult {
  files: ScannedFile[]
  tree: FileNode
}

export function classifyFileType(filename: string): SupportedFileType {
  const ext = extname(filename).toLowerCase()

  if (ext === '.pdf') return 'pdf'
  if (ext === '.pptx' || ext === '.ppt') return 'pptx'
  if (ext === '.docx' || ext === '.doc') return 'docx'
  if (['.md', '.markdown', '.mdown', '.mkd'].includes(ext)) return 'markdown'
  if (ext === '.json') return 'json'
  if (['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.bmp', '.tiff'].includes(ext))
    return 'image'
  if (
    [
      '.py',
      '.js',
      '.jsx',
      '.ts',
      '.tsx',
      '.html',
      '.htm',
      '.css',
      '.scss',
      '.less',
      '.sql',
      '.c',
      '.cpp',
      '.cc',
      '.h',
      '.hpp',
      '.cs',
      '.java',
      '.go',
      '.rs',
      '.php',
      '.rb',
      '.sh',
      '.bash',
      '.ps1',
      '.bat',
      '.cmd',
      '.xml',
      '.yaml',
      '.yml',
      '.toml',
      '.dockerfile',
      '.vue',
      '.svelte'
    ].includes(ext)
  )
    return 'code'
  if (
    ['.txt', '.log', '.csv', '.tsv', '.env', '.ini', '.conf', '.cfg', '.properties'].includes(ext)
  )
    return 'text'
  if (['.zip', '.rar', '.7z', '.tar', '.gz', '.bz2'].includes(ext)) return 'archive'
  if (['.mp3', '.wav', '.ogg', '.flac', '.m4a'].includes(ext)) return 'audio'
  if (['.mp4', '.mkv', '.avi', '.webm', '.mov'].includes(ext)) return 'video'

  return 'other'
}

export async function scanDirectoryTree(dirPath: string): Promise<ScanResult> {
  const allIndexedFiles: ScannedFile[] = []

  async function traverse(currentDir: string, nodeName: string): Promise<FileNode | null> {
    try {
      const stats = await fs.stat(currentDir)

      if (stats.isDirectory()) {
        // VS Code ignores .git directory to prevent exploring internal git objects
        if (nodeName === '.git') {
          return null
        }

        const entries = await fs.readdir(currentDir, { withFileTypes: true })
        const children: FileNode[] = []

        for (const entry of entries) {
          // Ignore Windows Office lock files (~$file.pptx) and .git
          if (entry.name.startsWith('~$') || entry.name === '.git') {
            continue
          }

          const childPath = join(currentDir, entry.name)
          const childNode = await traverse(childPath, entry.name)
          if (childNode) {
            children.push(childNode)
          }
        }

        // Sort: folders first, then files alphabetically (exact VS Code behavior)
        children.sort((a, b) => {
          if (a.kind === b.kind)
            return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
          return a.kind === 'directory' ? -1 : 1
        })

        return {
          id: currentDir.replace(/\\/g, '/'),
          name: nodeName,
          path: currentDir.replace(/\\/g, '/'),
          kind: 'directory',
          children
        }
      } else if (stats.isFile()) {
        // Ignore Office locks
        if (nodeName.startsWith('~$')) {
          return null
        }

        const fileType = classifyFileType(nodeName)
        const normalizedPath = currentDir.replace(/\\/g, '/')

        // Document types available for RAG SQLite indexing
        if (fileType === 'pdf' || fileType === 'pptx' || fileType === 'docx') {
          allIndexedFiles.push({
            filename: nodeName,
            file_type: fileType,
            file_path: normalizedPath
          })
        }

        return {
          id: normalizedPath,
          name: nodeName,
          path: normalizedPath,
          kind: 'file',
          fileType,
          size: stats.size,
          extension: extname(nodeName).toLowerCase().replace('.', '')
        }
      }
    } catch (error) {
      console.warn(`[Scanner] Error reading ${currentDir}:`, error)
    }
    return null
  }

  const rootName = dirPath.split(/[\\/]/).filter(Boolean).pop() || 'Workspace'
  const rootTree = await traverse(dirPath, rootName)

  // Sort files list alphabetically
  allIndexedFiles.sort((a, b) =>
    a.filename.localeCompare(b.filename, undefined, { numeric: true, sensitivity: 'base' })
  )

  return {
    files: allIndexedFiles,
    tree: rootTree || {
      id: dirPath.replace(/\\/g, '/'),
      name: rootName,
      path: dirPath.replace(/\\/g, '/'),
      kind: 'directory',
      children: []
    }
  }
}

export async function scanDirectory(dirPath: string): Promise<ScannedFile[]> {
  const result = await scanDirectoryTree(dirPath)
  return result.files
}
