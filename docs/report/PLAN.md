# KẾ HOẠCH BÁO CÁO TIẾN ĐỘ ĐỒ ÁN NOESIS

> Tài liệu lập kế hoạch cho Báo cáo tiến độ (12–18 trang). Không chứa code mới, không sửa `src/`.
> Nguyên tắc: Báo cáo chia theo NHÓM KỸ THUẬT (không theo tuần/mốc); chỉ dùng sự thật từ code.

---

## PHẦN 1 — BẢNG SỰ THẬT ĐÃ KIỂM CHỨNG

| Dữ kiện | Giá trị thực tế trong mã nguồn | File làm bằng chứng |
|---|---|---|
| Provider AI hỗ trợ | 3 provider: Local (LM Studio), Gemini, OpenRouter. Chọn qua Settings UI, lưu `meta.api_provider` | `src/shared/types.ts:17`, `src/main/ai/client.ts:18`, `src/renderer/src/components/settings/SettingsPanel.tsx` |
| URL Local API | `http://localhost:1234/v1` (tự động chuẩn hóa thêm `/v1` nếu người dùng nhập thiếu) | `src/shared/constants.ts:13`, `src/main/ai/client.ts:22-28` |
| Embedding model (Gemini) | `gemini-embedding-2` (fallback `gemini-embedding-2-preview`, `gemini-embedding-001`), 768 chiều | `src/shared/constants.ts:6-11`, `src/main/ai/embedding.ts:101-116` |
| Embedding model (Local) | Người dùng chọn trong LM Studio (thực tế đã test: `text-embedding-nomic-embed-text-v1.5@f16`), ép đúng 768 chiều | `src/main/ai/embedding.ts:81-88`, `src/shared/constants.ts:11`, `docs/results/SUMMARY.md` |
| Embedding model (OpenRouter) | `openai/text-embedding-3-small`, 768 chiều | `src/shared/constants.ts:16` |
| Chat model mặc định | Gemini: `gemini-3.5-flash`; Local: do người dùng chọn (đã test `qwen_qwen3.5-9b`); OpenRouter: `google/gemini-2.0-flash-exp:free` | `src/shared/constants.ts:4,15`, `src/main/ai/client.ts:61-68`, `docs/NOTES.md` |
| Kích thước chunk & Overlap | `targetChars: 900`, `maxChars: 1500`, `minChars: 200`, `overlapMaxChars: 400` | `src/shared/constants.ts:20-25`, `src/main/core/chunker.ts:81-140` |
| Top-K truy xuất | FTS top-k: 20; Vector top-k: 20 (overfetch 100); Sau RRF: 12; Đưa vào prompt: 5 chunk (`[C1]`..`[C5]`) | `src/shared/constants.ts:26-33`, `src/main/retrieval/hybrid-search.ts:24-37`, `src/main/retrieval/retrieve-rows.ts:24-30` |
| Tham số RRF | $k = 60$, công thức RRF score = $\sum 1 / (60 + \text{rank})$ | `src/shared/constants.ts:30`, `src/main/core/rrf.ts:1-24` |
| Ngưỡng điểm lọc tài liệu | **KHÔNG CÓ**. Gửi toàn bộ 5 chunk; model tự quyết theo prompt; nếu không trích `[Cn]` thì UI ẩn nguồn | `src/main/rag/rag-pipeline.ts:42-56,96-99`, `src/main/ai/prompts.ts:14-21` |
| Contextual header cho chunk | **CÓ MỘT PHẦN**. Khi embed ghép `${heading}\n${content}`, nhưng DB lưu content thô và heading riêng cột | `src/main/indexing/indexer.ts:208`, `src/main/core/chunker.ts:98`, `src/main/db/migrations.ts:39` |
| Condense câu hỏi | **CÓ**. Khi có lịch sử chat, tóm tắt 3 tin gần nhất thành 1 câu hỏi độc lập (giới hạn $\le 400$ ký tự) | `src/main/ai/condense.ts:5-38`, `src/main/rag/rag-pipeline.ts:37-39` |
| Rerank | **CÓ NHƯNG MẶC ĐỊNH TẮT**. Rerank bằng LLM qua prompt xếp hạng trả về JSON ranking | `src/main/ai/rerank.ts:10-51`, `src/main/retrieval/retrieve-rows.ts:27-29` |
| Ngữ cảnh trang đang mở | **KHÔNG CÓ**. Không truyền trang/đoạn đang mở vào chat RAG; chỉ có Snapshot cắt ảnh công thức riêng | `src/main/rag/rag-pipeline.ts:15-32`, `src/renderer/src/stores/chatStore.ts:114-161` |
| Golden set & Kết quả eval | 50 câu (25 factual, 15 reasoning, 10 multihop). Đã chạy đo thật 25/10 (BM25 MRR 0.505, Vector 0.232, Hybrid 0.401) | `eval/golden_set.json`, `docs/results/SUMMARY.md`, `docs/results/report-2026-10-25T14-36-42-337Z.md` |
| Kết quả typecheck / lint / test | `typecheck`: PASS (0 lỗi); `lint`: 0 lỗi (76 cảnh báo CRLF `Delete ␍`); `test`: PASS 55/55 test (16 test files) | `Project Noesis/package.json`, chạy terminal kiểm chứng ngày 06/11/2026 |

---

## PHẦN 2 — DANH SÁCH TÍNH NĂNG THEO TRẠNG THÁI

### 1. Hoàn chỉnh (Đã kiểm chứng bằng code và test)
- **Kiến trúc 2 tiến trình & IPC bảo mật**: Tách biệt Main và Renderer; contextIsolation, sandbox; whitelist kênh IPC hai chiều có type-safety (`src/preload/index.ts`, `src/shared/ipc.ts`, `src/main/ipc/register.ts`).
- **Quản lý Workspace & File Explorer**: Mở thư mục, quét đệ quy các file `.pdf`, `.docx`, `.pptx`, theo dõi hash SHA-256 tránh re-index trùng lặp (`src/main/indexing/indexer.ts:22-30`, `src/main/db/workspace-repo.ts`).
- **Bộ bóc tách đa định dạng (Parsers)**: PDF (PDF.js + tọa độ bbox chuẩn hóa 0..1), DOCX (Mammoth + block HTML), PPTX (JSZip trích xuất text XML + ảnh slide) (`src/main/parsers/`).
- **Phân mảnh văn bản (Smart Chunker)**: Cắt khối theo ngữ nghĩa, bảo toàn cấu trúc phân cấp heading và kế thừa overlap đoạn trước (`src/main/core/chunker.ts`).
- **Lưu trữ CSDL nhúng SQLite 1 tệp**: Bảng `chunks`, `files`, `chunks_fts` (FTS5 unicode61 tokenizer), `chunk_vectors` (sqlite-vec `vec0` 768d cosine) (`src/main/db/migrations.ts`).
- **Trình xem tài liệu tương tác**: PDFViewer (nhảy trang, vẽ khung vàng highlight), DocxViewer (nhảy block, highlight), PptxViewer Hybrid (chế độ canvas có monkey-patch fix tràn chữ + chế độ text dự phòng) (`src/renderer/src/components/viewer/`).
- **Nhảy trích dẫn tức thời (Citation Jump)**: Bấm `[C1]`..`[C5]` trên tin nhắn tự mở tab file, cuộn đến vị trí và highlight trực quan (`src/renderer/src/components/chat/CitationTag.tsx`, `src/renderer/src/stores/workspaceStore.ts:133-176`).
- **Bảo mật API key**: Lưu trữ và mã hóa qua Electron `safeStorage`, chỉ giải mã ở Main process (`src/main/ai/key-store.ts`).
- **Khung đánh giá tự động (Eval Harness)**: Chạy đo Hit@1/3/5, MRR theo cấu hình trên tập dữ liệu chuẩn `eval/golden_set.json` (`src/main/eval/run-eval.ts`, `src/main/core/eval-metrics.ts`).

### 2. Chạy được nhưng yếu (Cần cải thiện kỹ thuật)
- **Truy xuất Vector với AI local**: Nomic Embed v1.5 thiên tiếng Anh, không được cấp task prefix `search_query:` dẫn đến Hit@5 chỉ đạt 0.300 (`src/main/ai/embedding.ts:40-51`, `docs/results/SUMMARY.md`).
- **Hợp nhất Hybrid RRF**: RRF cố định $k=60$ đánh đồng trọng số FTS và Vector khiến kết quả Vector yếu kéo tụt BM25 (Hybrid Hit@5 0.640 < BM25 0.700) (`src/main/core/rrf.ts`, `docs/results/SUMMARY.md`).
- **RAG Chat với LLM local nhỏ**: Độ trễ cao (Qwen3.5-9B suy luận thinking 8–16s trước khi ra chữ), dễ bị ảo giác do không có ngưỡng lọc điểm (`src/main/ai/generate.ts:100-179`, `docs/NOTES.md`).
- **Sinh đề trắc nghiệm (Quiz Generator)**: Thời gian sinh lâu (20–25s/câu trên local), rủi ro sai lệch định dạng JSON khi model chèn thẻ `<think>` (đã lọc bằng regex) (`src/main/quiz/quiz-generator.ts`, `src/main/core/quiz-validate.ts:13-38`).
- **Gia sư Socratic**: Prompt gợi mở bước nhỏ nhưng model local năng lực lập luận hạn chế dễ giải hộ hoặc đi lạc đề (`src/main/ai/prompts.ts:23-32`).
- **Cắt ảnh công thức (Snapshot)**: Tốt trên Gemini Vision; với Local phụ thuộc model multimodal của LM Studio, nếu model text thuần sẽ báo lỗi (`src/main/ai/generate.ts:46-54`, `src/main/ai/errors.ts:28-31`).
- **Condense câu hỏi**: Chỉ kiểm tra độ dài $< 400$ ký tự, chưa có bộ lọc ngữ nghĩa nếu model trả lời luôn thay vì viết lại câu hỏi (`src/main/ai/condense.ts:29-33`).
- **Rerank bằng LLM**: Đã triển khai nhưng chạy trên model local quá chậm do overhead gọi model reasoning (`src/main/ai/rerank.ts`, `docs/results/SUMMARY.md`).

### 3. Chưa làm (Kế hoạch giai đoạn tới)
- **OCR tài liệu scan**: Chưa tích hợp OCR; PDF scan chỉ gắn cờ `needs_ocr` (`src/main/indexing/indexer.ts:180`).
- **Ngưỡng điểm động (Score Threshold)**: Chưa có cơ chế chặn tài liệu rác bằng ngưỡng số học trước khi đưa vào prompt (`src/main/rag/rag-pipeline.ts`).
- **Chế độ ngữ cảnh đang mở (Active Tab Context)**: Chưa ưu tiên tài liệu/trang người dùng đang đọc vào prompt chat (`src/main/rag/rag-pipeline.ts`).
- **Đóng gói bộ cài đặt (Installer Packaging)**: Chưa build và thử nghiệm gói cài đặt NSIS trên máy tính sạch (`package.json:18-22`).
- **Đánh giá so sánh trực tiếp Local vs Cloud**: Chưa chạy trọn vẹn tập test trên cả hai môi trường để đối chiếu số liệu (`docs/results/SUMMARY.md`).

---

## PHẦN 3 — DÀN Ý BÁO CÁO TIẾN ĐỘ

### Mục 0: Giới thiệu & Bảng tóm tắt trạng thái
- **Ý chính**: Bối cảnh ôn thi môn Toán-Tin; mục tiêu trợ lý học tập desktop an toàn dữ liệu; bảng tổng kết trạng thái các nhóm chức năng (Hoàn thành / Chạy được, cần cải thiện / Chưa thực hiện).
- **File kiểm chứng**: `src/shared/constants.ts`, `Project Noesis/package.json`.
- **Minh họa**: Bảng tổng hợp trạng thái các module kỹ thuật.
- **Placeholder**: `[NGƯỜI LÀM ĐIỀN: Thời gian bắt đầu thực hiện, cấu hình máy thử nghiệm]`.

### Mục 0b: Khảo sát, Phân rã chức năng & Use Case
- **Ý chính**: Khảo sát nhu cầu ôn tập ($\le 25$ dòng); so sánh 3 nhóm công cụ (trình đọc PDF thường, chatbot web upload file, ứng dụng ghi chú) trên 4 tiêu chí; cây phân rã chức năng 3 cấp; biểu đồ Use Case actor Sinh viên kèm đặc tả 3 use case chính ("Hỏi đáp có trích dẫn", "Lập chỉ mục thư mục", "Làm bài trắc nghiệm").
- **File kiểm chứng**: `src/shared/ipc.ts`, `src/main/indexing/indexer.ts`, `src/main/rag/rag-pipeline.ts`, `src/main/quiz/quiz-generator.ts`.
- **Minh họa**: Sơ đồ cây phân rã `graph TD`, sơ đồ use case `flowchart LR`.
- **Placeholder**: Không.

### Mục 1: Kiến trúc ứng dụng
- **Khuôn**: Mục tiêu (bảo mật, desktop local-first) $\to$ Cách làm (Electron 2 tiến trình, IPC Whitelist, an toàn khóa) $\to$ Kết quả (type-safe IPC, 55 unit tests pass) $\to$ Hạn chế (overhead IPC khi truyền nhị phân lớn).
- **File kiểm chứng**: `src/preload/index.ts`, `src/shared/ipc.ts`, `src/main/ai/key-store.ts`, `src/main/window.ts`.
- **Minh họa**: Sơ đồ kiến trúc 2 tiến trình `graph TD` qua cầu Preload Bridge.
- **Placeholder**: `[ẢNH CHỤP: Giao diện tổng thể ứng dụng mở workspace tài liệu]`.

### Mục 2: Lưu trữ dữ liệu
- **Khuôn**: Mục tiêu (CSDL nhúng phi máy chủ) $\to$ Cách làm (SQLite 1 tệp duy nhất, FTS5 BM25, sqlite-vec `vec0`) $\to$ Kết quả (giao dịch ACID, trigger đồng bộ FTS) $\to$ Hạn chế (`vec0` chưa hỗ trợ cascade delete tự động).
- **File kiểm chứng**: `src/main/db/migrations.ts`, `src/main/db/connection.ts`, `src/main/retrieval/vector-store.ts`.
- **Minh họa**: Sơ đồ `erDiagram` thực thể CSDL từ `migrations.ts`.
- **Placeholder**: `[NGƯỜI LÀM ĐIỀN SỐ: Kích thước tệp noesis.db sau khi index 100 trang tài liệu]`.

### Mục 3: Giao diện và Trình xem tài liệu
- **Khuôn**: Mục tiêu (trải nghiệm đọc & tra cứu mượt mà) $\to$ Cách làm (Layout 3 cột Zustand, viewer PDF.js, Mammoth DOCX, PptxViewer Hybrid) $\to$ Kết quả (nhảy trích dẫn tức thời, vá lỗi chữ lồng PPTX) $\to$ Hạn chế (PPTX deck phức tạp đôi lúc lệch định dạng).
- **File kiểm chứng**: `src/renderer/src/components/viewer/`, `src/renderer/src/components/layout/`.
- **Minh họa**: `[ẢNH CHỤP: Màn hình PDF có khung highlight vàng]`, `[ẢNH CHỤP: Giao diện PPTX chế độ hybrid]`.
- **Placeholder**: `[ẢNH CHỤP: DOCX viewer với khối văn bản được trích dẫn]`.

### Mục 4: Xử lý & Phân mảnh tài liệu
- **Khuôn**: Mục tiêu (trích xuất cấu trúc văn bản) $\to$ Cách làm (Parser theo định dạng, Smart Chunker 900 ký tự, chuẩn hóa Unicode NFC, locator) $\to$ Kết quả (định vị chính xác dòng/trang) $\to$ Hạn chế (công thức PDF bị phân mảnh, PDF scan thiếu text, PDF nhiều cột).
- **File kiểm chứng**: `src/main/parsers/`, `src/main/core/chunker.ts`, `src/main/core/tokenize.ts`.
- **Minh họa**: Sơ đồ luồng phân mảnh văn bản `flowchart TD` (File $\to$ Parse $\to$ Blocks $\to$ Chunker $\to$ DB).
- **Placeholder**: `[NGƯỜI LÀM ĐIỀN SỐ: Thời gian parse trung bình cho 1 file PDF 20 trang]`.

### Mục 5: Truy xuất thông tin & Đánh giá sơ bộ
- **Khuôn**: Mục tiêu (tìm đúng đoạn tài liệu) $\to$ Cách làm (Hybrid Search kết hợp FTS5 BM25 và Vector Search qua RRF $k=60$) $\to$ Kết quả (BM25 Hit@5 đạt 0.700, MRR 0.505) $\to$ Hạn chế ("Vấn đề đã xác định": Vector yếu do embedding thiếu task-prefix, RRF kéo tụt BM25).
- **File kiểm chứng**: `src/main/retrieval/hybrid-search.ts`, `src/main/core/rrf.ts`, `docs/results/SUMMARY.md`.
- **Minh họa**: Bảng đối chiếu số liệu thực tế Hit@1, Hit@3, Hit@5, MRR của BM25, Vector, Hybrid từ SUMMARY.md.
- **Placeholder**: `[ẢNH CHỤP: DevEvalPanel khi chạy đánh giá trên giao diện]`.

### Mục 6: Sinh câu trả lời RAG & Hội thoại
- **Khuôn**: Mục tiêu (trả lời chính xác có nguồn dẫn) $\to$ Cách làm (Pipeline sinh kèm mã chunk `[C1]`..`[C5]`, Condense lịch sử, hỗ trợ model Local & Cloud) $\to$ Kết quả (trích dẫn chuẩn xác, không cho model tự bịa số trang) $\to$ Hạn chế (model local nhỏ có độ trễ cao, dễ lạc đề khi câu hỏi nằm ngoài tài liệu).
- **File kiểm chứng**: `src/main/rag/rag-pipeline.ts`, `src/main/ai/prompts.ts`, `src/main/ai/generate.ts`.
- **Minh họa**: Sơ đồ luồng xử lý RAG `sequenceDiagram` (Renderer $\to$ Pipeline $\to$ Search $\to$ LLM $\to$ Stream).
- **Placeholder**: `[VÍ DỤ LỖI THẬT 1: Câu hỏi và câu trả lời model local bị hallucination]`, `[VÍ DỤ LỖI THẬT 2: Câu hỏi model local trích sai ngữ cảnh]`.

### Mục 7: Tính năng học tập tích cực
- **Khuôn**: Mục tiêu (hỗ trợ tự học chủ động) $\to$ Cách làm (Gia sư Socratic gợi ý từng bước, Quiz Generator sinh đề trắc nghiệm tự động từ chunk, Snapshot cắt ảnh công thức) $\to$ Kết quả (sinh đề 4 lựa chọn có chấm điểm và giải thích) $\to$ Hạn chế (Quiz sinh chậm trên local, model vision cần VRAM lớn).
- **File kiểm chứng**: `src/main/quiz/quiz-generator.ts`, `src/main/ipc/snapshot.ts`, `src/main/core/quiz-validate.ts`.
- **Minh họa**: `[ẢNH CHỤP: Màn hình làm bài trắc nghiệm và chấm điểm]`, `[ẢNH CHỤP: Khung cắt ảnh công thức Snapshot]`.
- **Placeholder**: `[NGƯỜI LÀM ĐIỀN SỐ: Tỷ lệ câu hỏi trắc nghiệm hợp lệ không cần retry]`.

### Mục 8: Hướng phát triển hoàn thiện
- **Ý chính**: Cải thiện retrieval (thêm task prefix cho embedding, điều chỉnh trọng số Hybrid thay vì RRF cứng); bổ sung ngưỡng điểm hard-filter; đưa ngữ cảnh tab đang đọc vào prompt; benchmark định lượng toàn diện Local vs Gemini; tích hợp OCR cho PDF scan; đóng gói hoàn chỉnh installer.
- **File kiểm chứng**: `docs/results/SUMMARY.md`, `src/main/indexing/indexer.ts`.
- **Minh họa**: Biểu đồ lộ trình cải tiến kỹ thuật `flowchart LR`.
- **Placeholder**: `[NGƯỜI LÀM ĐIỀN: Kế hoạch phân bổ tuần làm việc thực tế tiếp theo]`.

---

## PHẦN 4 — CHẨN ĐOÁN NHANH CHẤT LƯỢNG RAG/CHAT LOCAL

1. **Nguồn gốc & bản chất Embedding Local**:
   - *Cách lấy*: Gọi POST đến `${baseUrl}/embeddings` qua hàm `embedOpenAiCompatible` (`src/main/ai/embedding.ts:26-91`).
   - *Model sử dụng*: Lấy theo cấu hình người dùng tải trong LM Studio (`meta.embedding_model`), thực tế eval dùng `text-embedding-nomic-embed-text-v1.5@f16` (`docs/results/SUMMARY.md`).
   - *Sai khác so với Gemini*: Gemini dùng SDK Google GenAI có `taskType: 'RETRIEVAL_DOCUMENT'/'RETRIEVAL_QUERY'`. Local gửi mảng text trần, **thiếu tiền tố nhiệm vụ `search_query:` và `search_document:`** mà Nomic yêu cầu.
   - *Tình trạng index*: Đã lập chỉ mục thực tế 10 file tài liệu trong workspace `doan1` bằng chính model này (`docs/NOTES.md:19`).

2. **Cấu hình Context Length & Kiểm tra độ dài Prompt**:
   - *Vị trí cấu hình*: Trong `streamOpenAiText` (`src/main/ai/generate.ts:103-108`) và `generateOnceOpenAi` (`src/main/ai/generate.ts:198-203`), payload gửi lên `/chat/completions` **hoàn toàn không có tham số `max_tokens` hay `context_length`**.
   - *Kiểm soát độ dài*: **Không có bước kiểm tra độ dài prompt**. Nếu prompt (gồm lịch sử + 5 chunk tài liệu) vượt quá ngữ cảnh nạp trong LM Studio, server sẽ tự cắt bớt hoặc báo lỗi HTTP 400.

3. **Cơ chế quyết định dùng tài liệu**:
   - **Hoàn toàn giao cho LLM qua Prompt**, không có ngưỡng điểm số học (hard threshold) trong code (`src/main/rag/rag-pipeline.ts:42-56`).
   - Trong `CHAT_SYSTEM` (`src/main/ai/prompts.ts:14-21`), prompt yêu cầu model tự nhận diện đoạn tài liệu có liên quan hay không. Ở đầu ra, pipeline chỉ kiểm tra nếu model không trích `[Cn]` thì ẩn danh sách nguồn (`src/main/rag/rag-pipeline.ts:96-99`). Với các model nhỏ (<10B tham số), khả năng tự lọc này rất yếu, dẫn đến hiện tượng đọc hiểu sai hoặc ảo giác thông tin.

4. **Hành vi của Condense trên Local**:
   - `condenseQuestion` (`src/main/ai/condense.ts`) chạy xuyên suốt qua `generateOnce` nên hoạt động bình thường trên model local.
   - **Không có cơ chế phát hiện model trả lời thay vì viết lại câu hỏi**. Điều kiện duy nhất là `length > 400` thì fallback (`src/main/ai/condense.ts:30-32`). Nếu model local trả lời luôn câu hỏi bằng đoạn văn ngắn dưới 400 ký tự, chuỗi đó sẽ bị đưa vào làm câu truy vấn retrieval, làm hỏng hoàn toàn kết quả tìm kiếm.

5. **Tiêu đề chương/mục (Heading) trong Chunk**:
   - Khi embed vector: `indexer.ts:208` có ghép `heading + "\n" + content`.
   - Trong CSDL: bảng `chunks` lưu `content` gốc riêng và `heading` riêng (`src/main/db/migrations.ts:38-39`). Heading trích xuất từ heuristic font chữ trong PDF (`pdf-parser.ts:113-115`), thẻ `h1-h6` trong DOCX, hoặc title trong PPTX. Với PDF công thức hoặc không rõ tiêu đề, trường này rỗng.

6. **Log / Panel Debug điểm số Retrieval**:
   - **Không có panel hiển thị điểm trực quan cho lượt chat**. Hệ thống chỉ có `debug:parseFile` để xem cấu trúc khối tĩnh của file (`src/shared/ipc.ts:66`) và `DevEvalPanel.tsx` để kích hoạt benchmark offline xuất báo cáo ra file disk (`src/renderer/src/components/settings/DevEvalPanel.tsx`).

---

## PHẦN 5 — DANH SÁCH VIỆC NGƯỜI LÀM PHẢI TỰ THỰC HIỆN

1. **Chụp các ảnh màn hình thực tế**:
   - Ảnh 1: Tổng thể ứng dụng khi mở thư mục tài liệu Toán-Tin (phục vụ Mục 1).
   - Ảnh 2: Khung xem PDF hiển thị trang tài liệu kèm khung viền highlight vàng khi bấm nguồn (phục vụ Mục 3).
   - Ảnh 3: Trình xem PPTX ở chế độ Hybrid và nút chuyển chế độ text (phục vụ Mục 3).
   - Ảnh 4: Giao diện bảng điều khiển đánh giá DevEvalPanel hiển thị các tùy chọn test (phục vụ Mục 5).
   - Ảnh 5: Màn hình hội thoại RAG có các chip trích dẫn `[C1]`, `[C2]` có thể nhấp chuột (phục vụ Mục 6).
   - Ảnh 6: Giao diện làm bài trắc nghiệm Quiz kèm kết quả chấm điểm (phục vụ Mục 7).
   - Ảnh 7: Thao tác kéo chuột chọn vùng công thức và popup Snapshot (phục vụ Mục 7).

2. **Ghi lại 2 ví dụ lỗi thực tế khi chạy AI Local (LM Studio)**:
   - Ví dụ 1: Câu hỏi kiến thức Toán-Tin mà model local bị ảo giác (hallucination) hoặc bịa công thức (phục vụ Mục 6).
   - Ví dụ 2: Tình huống câu hỏi ngoài tài liệu nhưng model local vẫn cố trích dẫn chunk không liên quan (phục vụ Mục 6).

3. **Bổ sung các tham số đo đạc phần cứng & thời gian**:
   - Cấu hình máy tính chạy thử nghiệm (CPU, RAM, GPU/VRAM) (phục vụ Mục 0, 5, 6).
   - Thời gian nạp chỉ mục trung bình cho tệp PDF mẫu (phục vụ Mục 4).
   - Thời gian phản hồi trung bình (độ trễ token đầu tiên) của LM Studio (phục vụ Mục 6).

4. **Trao đổi với Giảng viên hướng dẫn**:
   - Xác nhận kỳ vọng về tỷ trọng giữa phần kỹ thuật phần mềm (Electron, CSDL nhúng) và phần AI/RAG.
   - Thống nhất quy cách trình bày báo cáo tiến độ (mẫu bìa, số trang tối đa).

---

## PHẦN 6 — RỦI RO VÀ ĐIỂM CHƯA CHẮC CHẮN

1. **Điểm mâu thuẫn giữa Tài liệu và Mã nguồn thực tế**:
   - *Prompt Chat*: Tài liệu thiết kế ban đầu (`claudeplan/01-architecture.md`) quy định dùng `RAG_SYSTEM` nghiêm ngặt và chặn chat khi chưa index. Tuy nhiên trong mã nguồn từ 25/10 (`src/main/rag/rag-pipeline.ts` và `src/main/ai/prompts.ts`), hệ thống đã chuyển sang `CHAT_SYSTEM` (cho phép chat tự do như trợ lý IDE, không bắt buộc index). *Giải pháp*: Báo cáo tiến độ sẽ bám sát hành vi thực tế của code hiện tại và giải thích lý do mở rộng trải nghiệm người dùng.
   - *Provider OpenRouter*: Đã xuất hiện trong code (`src/shared/types.ts`, `src/shared/constants.ts`) nhưng không có trong thiết kế ban đầu. *Giải pháp*: Nhắc đến như một tùy chọn mở rộng dự phòng, trọng tâm vẫn là Local và Gemini.

2. **Rủi ro kỹ thuật chưa thể xác minh đầy đủ**:
   - Hiệu năng của LM Studio phụ thuộc hoàn toàn vào cấu hình máy của người dùng; trên máy không có card đồ họa rời (GPU), độ trễ suy luận có thể vượt quá ngưỡng chấp nhận được.
   - Chưa kiểm thử khả năng chịu tải của SQLite khi workspace chứa hàng trăm file dung lượng lớn (>100MB).

3. **Câu hỏi cần người dùng làm rõ trước khi tiến hành viết**:
   - *Câu hỏi 1*: Báo cáo tiến độ này nộp dưới dạng tài liệu Word/PDF in ra hay báo cáo slide trình chiếu?
   - *Câu hỏi 2*: Thầy hướng dẫn có yêu cầu so sánh kết quả định lượng giữa Local và Gemini trong đợt báo cáo này không, hay chấp nhận báo cáo số đo của Local trước?
