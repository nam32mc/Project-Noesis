# SUMMARY — Đánh giá Retrieval Noesis (bản đầu, 25/10)

> Nguồn: `report-2026-10-25T14-36-42-337Z.{json,md}` (sinh tự động bởi `run-eval`, chạy qua đúng pipeline của app).
> Cấu hình: provider **local (LM Studio)**, LLM `qwen_qwen3.5-9b` (không dùng cho retrieval), embedding `text-embedding-nomic-embed-text-v1.5@f16` (768 chiều). Golden set **50 câu** (25 factual, 15 reasoning, 10 multihop) soạn từ chính 6 tài liệu của workspace `doan1` (báo cáo đồ án robot + 2 tài liệu ôn vấn đáp + chương tiếng Anh + OOP.pptx). Đo trên 12 ứng viên (fuseTopK), Hit@k theo rank đầu tiên của chunk gold.

## Bảng tổng hợp (retrieval-only, chưa rerank)

| Cấu hình | Hit@1 | Hit@3 | Hit@5 | MRR |
|---|---|---|---|---|
| bm25 (FTS5) | **0.360** | **0.560** | **0.700** | **0.505** |
| vector (nomic 768) | 0.180 | 0.220 | 0.300 | 0.232 |
| hybrid (RRF k=60) | 0.260 | 0.420 | 0.640 | 0.401 |

## 5 nhận xét (đều dẫn từ bảng trên)

1. **BM25 mạnh bất ngờ trên tài liệu tiếng Việt chuyên ngành**: Hit@5 = 0.700. Tokenizer `unicode61` tách âm tiết tiếng Việt kết hợp bigram phrase trong `fts-query` bắt tốt thuật ngữ (Christoffel, SCARA, Lyapunov, "đối xứng lệch") vốn lặp lại y hệt giữa câu hỏi và tài liệu.
2. **Vector yếu (Hit@5 = 0.300) — hai nguyên nhân**: (a) `nomic-embed-text-v1.5` huấn luyện thiên tiếng Anh, chênh ngữ nghĩa tiếng Việt chuyên ngành Toán-Tin; (b) app gọi `/embeddings` không kèm prefix nhiệm vụ `search_query:`/`search_document:` mà nomic v1.5 khuyến nghị — điểm cần cải thiện (thêm prefix khi embed, hoặc đổi model multilingual).
3. **Hybrid (RRF) THUA bm25 đơn thuần** (Hit@5 0.640 < 0.700; MRR 0.401 < 0.505): danh sách vector kém chất lượng được RRF coi "ngang hàng" BM25, đẩy chunk đúng xuống. Đây là kết quả trung thực — không chỉnh số liệu; nghiệm trọng số/thành phần hybrid là hướng cải tiến (điểm cải thiện: chỉ ghép vector khi có tín hiệu BM25 yếu, hoặc giảm vecTopK).
4. **Multihop lợi nhất từ hybrid** (Hit@5 0.800 cả bm25 lẫn hybrid; MRR hybrid 0.523 > vector 0.412): câu cần ghép nhiều đoạn/tài liệu được hưởng từ hai nguồn ứng viên khác nhau — đúng động cơ thiết kế hybrid, dù tổng thể chưa thắng.
5. **Reasoning tốt ở bm25 (MRR 0.624)**: câu hỏi suy luận dùng lại thuật ngữ kỹ thuật của tài liệu (giữ yên → τ = N(θ); α β δ; pick-and-place), FTS bắt chuẩn; thất bại chủ yếu ở câu diễn đạt trần tục không trùng từ khoá (ví dụ nhóm câu về "game Bắn Gà" — slide ít chữ, chunk thưa).

## Hạn chế (ghi vào báo cáo)

- Golden set do 1 người soạn, bám 6 tài liệu của chính workspace demo.
- Đo retrieval-only trên 12 ứng viên; chưa có `hybrid+rerank` (rerank qua LLM local chậm do model reasoning — chạy riêng) và chưa có metric sinh (LLM-judge).
- Embedding tiếng Việt là điểm yếu hệ thống đã biết của cấu hình local-first (thiết kế hybrid + BM25 chính là để bù — mục 2, 3).

## Việc tiếp theo

- [ ] Chạy thêm `hybrid+rerank` (ngâm LLM xếp hạng 12 ứng viên).
- [ ] Metric sinh (faithfulness, relevancy, context precision/recall) với judge = model hiện tại — cân nhắc judge thiên lệch (judge = generator).
- [ ] Thử embedding có task-prefix hoặc model multilingual rồi đo lại vector/hybrid.
