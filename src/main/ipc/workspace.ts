import { dialog, BrowserWindow } from 'electron'
import { basename } from 'path'
import { z } from 'zod'
import { handle } from './register'
import {
  createWorkspace,
  getWorkspaceById,
  getWorkspaceByRoot,
  listWorkspaces,
  removeWorkspace
} from '../db/workspace-repo'
import { upsertScanned, listFilesByWorkspace, deleteMissingFiles } from '../db/file-repo'
import { scanFolder } from '../db/scanner'
import { setMeta, getMeta } from '../db/meta-repo'
import { AppException } from '../ai/errors'

export function registerWorkspaceIpc(): void {
  handle('workspace:open', z.undefined(), async (_req, e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const result = await dialog.showOpenDialog(win || undefined!, {
      properties: ['openDirectory'],
      title: 'Chọn thư mục tài liệu môn học'
    })

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }

    const rootPath = result.filePaths[0]
    let ws = getWorkspaceByRoot(rootPath)
    if (!ws) {
      const name = basename(rootPath) || 'Workspace'
      ws = createWorkspace(name, rootPath)
    }

    // Quét file, cập nhật và đồng bộ
    const scanned = await scanFolder(rootPath)
    for (const f of scanned) {
      upsertScanned(ws.id, f.relPath, f.ext, f.size, f.mtimeMs)
    }
    deleteMissingFiles(
      ws.id,
      scanned.map((s) => s.relPath)
    )
    setMeta('last_workspace_id', ws.id)

    const files = listFilesByWorkspace(ws.id)
    return { workspace: ws, files }
  })

  handle('workspace:load', z.object({ workspaceId: z.string().min(1) }), async (req) => {
    const ws = getWorkspaceById(req.workspaceId)
    if (!ws) {
      throw new AppException('NOT_FOUND', `Không tìm thấy workspace với ID ${req.workspaceId}`)
    }

    // Quét lại thư mục
    try {
      const scanned = await scanFolder(ws.rootPath)
      for (const f of scanned) {
        upsertScanned(ws.id, f.relPath, f.ext, f.size, f.mtimeMs)
      }
      deleteMissingFiles(
        ws.id,
        scanned.map((s) => s.relPath)
      )
    } catch {
      // Nếu thư mục không còn tồn tại trên đĩa, vẫn trả file từ DB nhưng cảnh báo
    }

    setMeta('last_workspace_id', ws.id)
    const files = listFilesByWorkspace(ws.id)
    return { workspace: ws, files }
  })

  handle('workspace:list', z.undefined(), () => {
    const all = listWorkspaces()
    // Đưa workspace mở gần nhất (meta.last_workspace_id, được lưu mỗi lần
    // workspace:open / workspace:load) lên đầu danh sách — renderer loadInitial
    // lấy phần tử đầu nên app sẽ tự mở lại workspace user dùng lần trước
    // (plan W2-T1: "workspace gần nhất ... hoặc lưu meta.last_workspace_id")
    const lastId = getMeta('last_workspace_id')
    if (!lastId) return all
    const idx = all.findIndex((w) => w.id === lastId)
    if (idx <= 0) return all
    return [all[idx], ...all.slice(0, idx), ...all.slice(idx + 1)]
  })

  handle('workspace:remove', z.object({ workspaceId: z.string().min(1) }), (req) => {
    removeWorkspace(req.workspaceId)
  })
}
