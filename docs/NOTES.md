# NOTES — Ghi chú thực hiện (tạo theo plan W9, cập nhật 25/10)

> Quy ước: mục `E2E W9-T1` (checklist), `Lỗi đang kẹt`, `Đã cắt`, `Hạn chế`. Mọi task ghi kết quả ✔/✘ kèm ngày.

## Trạng thái kiểm chứng bản build code ngày 25/10

- `npm run typecheck` ✔ (node + web)
- `npm test` ✔ **55/55** (13 file cũ 44 test + 11 test mới: apply-ranking 4, eval-metrics 4, gen-metrics 3)
- `npx eslint` ✔ 0 error (cảnh báo `␍` là line-ending CRLF/LF đã biết — AGENTS.md §6, không phải lỗi code)
- LM Studio đang TẮT khi làm (curl `/v1/models` không phản hồi) → mọi bước Verify cần app + LM Studio còn chờ.

## E2E W9-T1 — Checklist demo luồng chính (LM Studio) — CHỜ CHẠY

Trạng thái: **chưa chạy** — cần [NGƯỜI LÀM]: bật LM Studio (Start Server, đã load LLM + embedding 768 chiều) + đặt 3 file thật vào `fixtures/` (đã có `fixtures/README.md` hướng dẫn).

| # | Bước | Kỳ vọng | Kết quả |
|---|---|---|---|
| 1 | Settings → Provider LM Studio → Kiểm tra | "Tìm thấy N model", chọn đúng LLM + embedding | ✔ 25/10 (URL phải có `/v1` + embedding id kèm `@f16`; log server xác nhận `/v1/models` trả 3 model) |
| 2 | Mở folder fixtures → Index | 3 file → `indexed` (hoặc `needs_ocr`), không treo | ✔ 25/10 (10/11 file index xong qua Qwen3.5-9B + nomic@f16; 1 PDF scan → cần OCR — đúng hành vi) |
| 3 | Hỏi câu factual từ PDF → bấm nguồn | PDF nhảy trang + khung vàng đúng vị trí | ⏳ |
| 4 | Hỏi câu từ DOCX → bấm nguồn | Nhảy đúng block + highlight | ⏳ |
| 5 | Hỏi câu từ PPTX → bấm nguồn | Nhảy đúng slide + highlight (cả 2 chế độ canvas/text) | ⏳ |
| 6 | Socratic: hỏi câu tính toán → "Cho tôi đáp án" | Gợi mở trước, đáp án đầy đủ có `[Cn]` sau | ⏳ |
| 7 | Cắt công thức → "Trích LaTeX" | Khối ```latex đúng (model vision) hoặc lỗi hướng dẫn rõ | ⏳ |
| 8 | Quiz 5 câu → làm → nộp | Điểm + giải thích + chip nguồn nhảy được | ✘ 25/10 phát hiện 2 bug → **đã sửa cùng ngày**: (a) SQL `no such column: f.name` trong quiz-generator (bảng files không có cột name, giờ lấy basename(rel_path)); (b) bấm file/tab tài liệu không thoát khỏi khung quiz — `openFile`/`setActive` giờ set `centerView='documents'`. Chờ chạy lại sau restart app |
| 9 | Đóng/mở lại app | Chat, thumbnail, quiz, index còn nguyên | ⏳ |
| 10 | TẮT LM Studio → hỏi 1 câu | Lỗi TV hướng dẫn bật lại; không treo; UI thoát "đang trả lời" | ⏳ |

Ghi chú từ log LM Studio 25/10 18:45-18:49: trước khi sửa URL, app gọi `POST /embeddings` và `GET /models` (thiếu `/v1`) → LM Studio trả 200 rỗng → lỗi "trả về 0 vectors" gây nhiễu. Đã vá `getLocalUrl()` tự thêm `/v1` — các phiên sau không cần nhập đúng.

## Đánh giá model local Qwen3.5-9B (test trực tiếp LM Studio 25/10 tối)

- ✅ Chat đơn giản: content sạch, reasoning tách field riêng (`reasoning_content`) — KHÔNG lọt vào UI (stream lẫn non-stream).
- ❌ **Quiz fail nguyên nhân thật**: app gửi `response_format: {type:'json_object'}` → LM Studio chỉ nhận `'json_schema'|'text'` → **HTTP 400** mọi lần gọi `generateOnce` JSON. Đã bỏ field này trong `generateOnceLocal` (prompt đã tự buộc JSON; kèm strip `<think>` phòng hờ ở `generate.ts` + `parseQuizJson`). Test lại sau fix-simulation: JSON chuẩn, 2 câu đẹp / 43.5s.
- ⚠️ Model LUÔN thinking (thử `chat_template_kwargs` + `/no_think` đều bị bỏ qua) → độ trễ: ~8-16s trước chữ đầu khi chat, quiz ~20-25s/câu (5 câu ≈ 1.5-2 phút spinner). Đây là đặc điểm model, không phải bug — ghi vào Hạn chế của báo cáo.
- Cải thiện UX theo phàn nàn "hiện 5 nguồn dù câu trả lời bảo không đề cập": rag-pipeline giờ phát lại `sources: []` khi câu trả lời KHÔNG trích [Cn] nào (W9-T1).
- So sánh nhanh để demo: Qwen3.5-9B (reasoning, chậm, sâu) vs Qwen2.5-7B-Instruct (non-reasoning, nhanh) — cân nhắc đổi model trong Settings nếu demo cần mượt.


## W9-T3 — Lỗi biên (19 dòng)

| # | Tình huống | Kết quả |
|---|---|---|
| 1 | Provider Gemini thiếu key / local ẩn ô key | ✔ code có sẵn từ trước (SettingsPanel ẩn ô key khi local) — verify GUI ⏳ |
| 2 | Local: LM Studio tắt → `fetch failed` | ✔ 25/10 code: `toAppError` nhận diện mạng + thông điệp theo provider — chờ E2E dòng 10 |
| 3 | Gemini mất mạng | ✔ 25/10 code (cùng nhánh dòng 2) |
| 4 | Local: model chưa tải (400/404) | ✔ 25/10 code (nhánh 404 + 400 chứa "model") |
| 5 | Local: embedding dim ≠ 768 | ✔ 25/10 code: `embedLocal` chặn trước khi ghi vec0, báo tên model + dim |
| 6 | Local: model không hỗ trợ ảnh | ✔ 25/10 code (NO_IMAGE_RE trong `toAppError`) |
| 7 | PDF hỏng/mật khẩu | ⏳ (đã có từ W4 — cần tái hiện) |
| 8 | PDF scan → `needs_ocr` | ⏳ (đã có từ W4) |
| 9 | DOCX/PPTX không chữ | ⏳ |
| 10 | File > 200MB | ⏳ |
| 11 | File bị xoá khi đang mở | ⏳ |
| 12 | Workspace folder biến mất | ⏳ |
| 13 | Đổi model embedding → banner index lại | ⏳ (code DROP+pending có từ W1) |
| 14 | Khoá ô nhập khi stream | ✔ 25/10 code: `ChatInput` disabled khi `isStreaming`, chỉ còn nút Dừng |
| 15 | 429 khi index (Gemini) | ⏳ (`withRetry` có sẵn — verify) |
| 16 | Quiz JSON hỏng (model yếu) | ⏳ (generator retry 3 — verify message) |
| 17 | React crash → ErrorBoundary | ✔ 25/10 code: `ErrorBoundary` bao App (main.tsx) |
| 18 | Renderer crash → reload | ✔ 25/10 code: `render-process-gone` → log + reload |
| 19 | Lỗi Main không bắt | ✔ 25/10 code: `uncaughtException`/`unhandledRejection` → logger |

## W9-T5 — Phím tắt (code ✔ 25/10, verify GUI ⏳)

`useGlobalShortcuts` gắn ở App: Ctrl+K (focus chat qua event), Ctrl+B, Ctrl+O, Ctrl+W (preventDefault, capture), Ctrl+Tab/Shift. "S"/Esc giữ nguyên xử lý trong PDFViewer (có sẵn). Đã thêm mục "Phím tắt" cuối SettingsPanel.

## W9-T6 — PPTX "chế độ text" (code ✔ 25/10, verify GUI ⏳)

Nút toggle trên toolbar PptxViewer (icon FileText). Chế độ text phủ lên canvas (canvas vẫn sống phía dưới — không phải load lại khi đổi qua lại), đọc `file:getPptxSlides` (parser jszip). `gotoSlide` dùng chung 2 chế độ; `pendingJump` ([Slide N] từ chat) hoạt động cả 2 (text: cuộn + nền vàng 2.8s). **2 monkey-patch lineHeight/DPR: KHÔNG đụng, còn nguyên.**

## W10 — Rerank & Eval (code ✔ 25/10, unit test ✔, chạy thật ⏳ chờ LM Studio + golden set)

- **T1 Rerank**: `core/apply-ranking.ts` (4 test), `ai/rerank.ts` (`llmRerank` qua `generateOnce`, mọi lỗi → giữ thứ tự RRF), `retrieval/retrieve-rows.ts` tách dùng chung, `rag-pipeline` gọi qua `retrieveRows({rerank: isRerankEnabled()})`. Contract: `settings:get.rerankEnabled` + kênh `settings:setRerank` (đã cập nhật docs/02). UI: checkbox trong SettingsPanel.
- **T2 Eval harness**: `core/eval-metrics.ts` (4 test), `eval/run-eval.ts` (đọc `eval/golden_set.json` từ gốc project, pre-check file/trang, đo Hit@1/3/5 + MRR trên đủ `fuseTopK`=12 ứng viên, cache embedding query trong `hybrid-search`, báo cáo JSON+MD vào `userData/eval/`, lỗi giữa chừng → lưu báo cáo một phần), `ipc/eval.ts` đăng ký `eval:run` + phát `eval:progress`. Dev panel (chỉ hiện DEV) trong SettingsPanel.
- **T3 Metric sinh**: `core/gen-metrics.ts` (3 test), `eval/judge.ts` (5 hàm judge, retry 2 lần khi sai số phần tử), wire vào run-eval (`withGeneration`); metric nào lỗi → `skipped`, không chặn cả câu.
- **Còn lại (T4)**: chạy thật 50 câu + `docs/results/SUMMARY.md` — chờ golden set 50 câu [NGƯỜI LÀM] + LM Studio.

## Lỗi đang kẹt

(chưa có)

## Đã cắt

(chưa có)

## Hạn chế

(chưa có — sẽ ghi từ W10-T4: judge = provider hiện tại có thể thiên lệch; golden set 1 người soạn)
