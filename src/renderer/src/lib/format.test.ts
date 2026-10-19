import { describe, it, expect } from 'vitest'
import { buildTree } from './format'
import type { FileEntry } from '@shared/types'

describe('buildTree', () => {
  it('correctly builds nested tree structure with folders first and sorted by vietnamese locale', () => {
    const files: FileEntry[] = [
      {
        id: '1',
        workspaceId: 'ws-1',
        relPath: 'tài liệu/chuong2/bai2.pdf',
        name: 'bai2.pdf',
        ext: 'pdf',
        sizeBytes: 1024,
        status: 'pending',
        errorMsg: null,
        pageCount: null,
        chunkCount: 0
      },
      {
        id: '2',
        workspaceId: 'ws-1',
        relPath: 'tài liệu/chuong1.docx',
        name: 'chuong1.docx',
        ext: 'docx',
        sizeBytes: 2048,
        status: 'indexed',
        errorMsg: null,
        pageCount: null,
        chunkCount: 5
      },
      {
        id: '3',
        workspaceId: 'ws-1',
        relPath: 'intro.pptx',
        name: 'intro.pptx',
        ext: 'pptx',
        sizeBytes: 4096,
        status: 'indexed',
        errorMsg: null,
        pageCount: null,
        chunkCount: 12
      }
    ]

    const tree = buildTree(files)

    // Root should have 1 folder 'tài liệu' and 1 file 'intro.pptx'
    // Folders come first: 'tài liệu' before 'intro.pptx'
    expect(tree).toHaveLength(2)
    expect(tree[0].name).toBe('tài liệu')
    expect(tree[0].isFolder).toBe(true)
    expect(tree[1].name).toBe('intro.pptx')
    expect(tree[1].isFolder).toBe(false)

    // Inside 'tài liệu': 1 folder 'chuong2' and 1 file 'chuong1.docx'
    // Folder 'chuong2' comes before file 'chuong1.docx'
    const taiLieuChildren = tree[0].children
    expect(taiLieuChildren).toHaveLength(2)
    expect(taiLieuChildren[0].name).toBe('chuong2')
    expect(taiLieuChildren[0].isFolder).toBe(true)
    expect(taiLieuChildren[1].name).toBe('chuong1.docx')
    expect(taiLieuChildren[1].isFolder).toBe(false)

    // Inside 'chuong2': 'bai2.pdf'
    expect(taiLieuChildren[0].children).toHaveLength(1)
    expect(taiLieuChildren[0].children[0].name).toBe('bai2.pdf')
    expect(taiLieuChildren[0].children[0].isFolder).toBe(false)
  })
})
