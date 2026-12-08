import { describe, it, expect, beforeEach } from 'vitest'
import Database from 'better-sqlite3'
import * as sqliteVec from 'sqlite-vec'
import { MIGRATIONS } from './migrations'
import {
  createSideQuestion,
  getSideQuestion,
  listSideQuestions,
  addSideQuestionMessage,
  deleteSideQuestion
} from './side-question-repo'

function createTestDb(): Database.Database {
  const db = new Database(':memory:')
  sqliteVec.load(db)
  db.pragma('foreign_keys = ON')
  for (const sql of MIGRATIONS) {
    db.exec(sql)
  }
  db.prepare(
    `INSERT INTO workspaces (id, name, root_path, created_at) VALUES ('ws-1', 'Test WS', '/tmp/test', 1)`
  ).run()
  return db
}

describe('side-question-repo', () => {
  let db: Database.Database

  beforeEach(() => {
    db = createTestDb()
  })

  it('creates, lists, replies, and deletes standalone, chat, pdf-text, and pdf-image side questions', () => {
    const tStandalone = createSideQuestion(
      { workspaceId: 'ws-1', anchor: { kind: 'standalone', fileName: 'GTS.pdf', page: 2 }, question: 'RREF là gì?' },
      db
    )
    const tPdfText = createSideQuestion(
      {
        workspaceId: 'ws-1',
        anchor: {
          kind: 'pdf-text',
          fileId: 'f-1',
          fileName: '07_Gauss.pdf',
          page: 11,
          quoteText: 'a_pq != 0',
          rects: [{ x: 0.1, y: 0.2, w: 0.3, h: 0.05 }]
        },
        question: 'Tại sao phải khác 0?'
      },
      db
    )
    const tPdfImg = createSideQuestion(
      {
        workspaceId: 'ws-1',
        anchor: {
          kind: 'pdf-image',
          fileId: 'f-1',
          fileName: '07_Gauss.pdf',
          page: 11,
          rect: { x: 0.2, y: 0.3, w: 0.5, h: 0.2 }
        },
        question: 'Đọc giúp công thức trong hình',
        imageBase64: 'data:image/png;base64,AAA='
      },
      db
    )
    const tChat = createSideQuestion(
      {
        workspaceId: 'ws-1',
        anchor: { kind: 'chat', sessionId: 's-1', messageId: 'm-1', quoteText: 'partial pivoting', occurrence: 0 },
        question: 'Khác gì complete pivoting?'
      },
      db
    )

    addSideQuestionMessage({ threadId: tPdfImg.id, role: 'assistant', content: 'Đây là phép khử hàng.' }, db)

    const loadedImg = getSideQuestion(tPdfImg.id, db)
    expect(loadedImg?.imageBase64).toBe('data:image/png;base64,AAA=')
    expect(loadedImg?.messages).toHaveLength(2)
    expect(loadedImg?.messages[1].content).toBe('Đây là phép khử hàng.')

    const all = listSideQuestions('ws-1', db)
    expect(all.map((x) => x.id).sort()).toEqual(
      [tStandalone.id, tPdfText.id, tPdfImg.id, tChat.id].sort()
    )

    deleteSideQuestion(tPdfText.id, db)
    expect(getSideQuestion(tPdfText.id, db)).toBeNull()
    expect(listSideQuestions('ws-1', db)).toHaveLength(3)
  })
})
