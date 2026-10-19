import { promises as fs } from 'fs'
import { join, extname } from 'path'
import type { FileExt } from '@shared/types'
import { SUPPORTED_EXTS } from '@shared/constants'

export interface ScannedFile {
  relPath: string
  ext: FileExt
  size: number
  mtimeMs: number
}

export async function scanFolder(rootPath: string): Promise<ScannedFile[]> {
  const results: ScannedFile[] = []

  async function walk(currentDir: string, relBase: string): Promise<void> {
    const entries = await fs.readdir(currentDir, { withFileTypes: true })

    for (const entry of entries) {
      const name = entry.name
      // Bỏ thư mục/file ẩn, node_modules, và file tạm của Office
      if (name.startsWith('.') || name === 'node_modules' || name.startsWith('~$')) {
        continue
      }

      const fullPath = join(currentDir, name)
      const relPath = relBase ? `${relBase}/${name}` : name

      if (entry.isDirectory()) {
        await walk(fullPath, relPath)
      } else if (entry.isFile()) {
        const ext = extname(name).toLowerCase().replace('.', '') as FileExt
        if ((SUPPORTED_EXTS as readonly string[]).includes(ext)) {
          const stats = await fs.stat(fullPath)
          results.push({
            relPath,
            ext,
            size: stats.size,
            mtimeMs: Math.round(stats.mtimeMs)
          })
        }
      }
    }
  }

  await walk(rootPath, '')
  return results
}
