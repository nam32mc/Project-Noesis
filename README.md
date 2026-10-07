# 🏛️ Noesis (Νόησις) — AI Study Desktop Workspace

Desktop Workspace kiểu VS Code dành cho sinh viên: mở folder tài liệu học tập (PDF, PPTX, Word), hỏi đáp AI có trích dẫn chính xác kèm highlight trực quan, luyện tập phản biện theo phong cách Socratic và sinh đề thi trắc nghiệm thông minh.

---

## 🚀 Khởi Chạy Nhanh

```bash
# 1. Cài đặt dependencies (đã hoàn thành ở Tuần 0)
npm install

# 2. Khởi chạy môi trường Dev
npm run dev

# 3. Kiểm tra Typescript & Build
npm run typecheck
npm run build
```

---

## 🛠️ Công Nghệ Chính

- **Frontend**: Electron, React 18, TypeScript, Zustand, Lucide Icons, `react-resizable-panels`
- **Backend (Electron Main)**: Node.js, `better-sqlite3`, `sqlite-vec`
- **AI Integration**: Gemini 2.0 Flash (Streaming SSE & Multimodal Vision), Gemini text-embedding-004
- **Sidecar**: Python 3.11+, MiniLM Cross-Encoder Reranker, RAGAS Framework
