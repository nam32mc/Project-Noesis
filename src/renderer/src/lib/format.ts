import type { FileEntry } from '@shared/types'

export interface FileTreeNode {
  id: string
  name: string
  isFolder: boolean
  path: string
  file?: FileEntry
  children: FileTreeNode[]
}

export function buildTree(files: FileEntry[]): FileTreeNode[] {
  const rootChildren: FileTreeNode[] = []

  for (const file of files) {
    const parts = file.relPath.split('/').filter(Boolean)
    let currentChildren = rootChildren
    let currentPath = ''

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]
      const isFile = i === parts.length - 1
      currentPath = currentPath ? `${currentPath}/${part}` : part

      if (isFile) {
        currentChildren.push({
          id: file.id,
          name: part,
          isFolder: false,
          path: currentPath,
          file,
          children: []
        })
      } else {
        let folder = currentChildren.find((c) => c.isFolder && c.name === part)
        if (!folder) {
          folder = {
            id: `folder:${currentPath}`,
            name: part,
            isFolder: true,
            path: currentPath,
            children: []
          }
          currentChildren.push(folder)
        }
        currentChildren = folder.children
      }
    }
  }

  function sortNodes(nodes: FileTreeNode[]): void {
    nodes.sort((a, b) => {
      if (a.isFolder && !b.isFolder) return -1
      if (!a.isFolder && b.isFolder) return 1
      return a.name.localeCompare(b.name, 'vi')
    })
    for (const node of nodes) {
      if (node.isFolder) {
        sortNodes(node.children)
      }
    }
  }

  sortNodes(rootChildren)
  return rootChildren
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}
