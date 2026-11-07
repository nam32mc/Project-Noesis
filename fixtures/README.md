# fixtures/ — Tài liệu mẫu để test & demo

**[NGƯỜI LÀM]** Đặt vào thư mục này 3 file thật (plan W9-T1):

1. `sample.pdf` — PDF có công thức toán, ≥ 20 trang (nên có cả đoạn nhiều cột để thử highlight).
2. `sample.docx` — DOCX có cấu trúc heading rõ.
3. `sample.pptx` — PPTX nhiều slide (có thể copy `OOP.pptx` đã dùng kiểm chứng viewer).

Lưu ý:
- File trong `fixtures/` **không** được đóng gói vào installer (đã loại bởi `electron-builder.yml` → `files: '!{docs,fixtures,eval,scripts}/**'`).
- Golden set eval (W9-T7) tham chiếu `relPath` — khi soạn câu hỏi, dùng đúng tên file đã đặt ở đây.
- Đừng commit file có bản quyền nội dung lớn vào git nếu dự định public repo.
