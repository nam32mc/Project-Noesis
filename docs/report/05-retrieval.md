# 05 — TRUY XUẤT THÔNG TIN VÀ ĐÁNH GIÁ SƠ BỘ

## 1. Mục tiêu kỹ thuật
Để hỗ trợ việc ôn tập và hỏi đáp chính xác, hệ thống cần tìm ra đúng các phân đoạn tài liệu có chứa nội dung giải đáp cho câu hỏi của người học. Động cơ truy xuất trong ứng dụng Noesis được thiết kế với 3 mục tiêu:
- **Kết hợp đa phương pháp tìm kiếm (Hybrid Search):** Tận dụng thế mạnh của tìm kiếm từ khóa (BM25) để bắt chính xác các thuật ngữ chuyên môn và tìm kiếm véc-tơ (Vector Search) để nắm bắt ngữ nghĩa khái quát.
- **Hợp nhất thứ hạng không phụ thuộc thang điểm (RRF):** Sử dụng giải thuật Reciprocal Rank Fusion để gộp hai danh sách kết quả có bản chất thang đo khác nhau mà không cần chuẩn hóa điểm số phức tạp.
- **Đánh giá khách quan bằng bộ dữ liệu chuẩn:** Xây dựng quy trình đo lường định lượng tự động (Eval Harness) để theo dõi các chỉ số Hit@k và MRR trực tiếp trên môi trường thực tế.

## 2. Cách làm & Thiết kế Động cơ Truy xuất

### 2.1. Kiến trúc tìm kiếm lai (Hybrid Search)
Quy trình truy xuất khi nhận được một câu hỏi diễn ra như sau:
1. **Tìm kiếm từ khóa BM25:** Truy vấn bảng ảo SQLite FTS5 thông qua bộ tách từ `unicode61`. Bảng ảo này lập chỉ mục trên cả nội dung (`content`) và tiêu đề (`heading`), trả về tối đa 20 phân đoạn ứng viên hàng đầu.
2. **Tìm kiếm véc-tơ tương đồng:** Câu hỏi được tạo véc-tơ nhúng 768 chiều. Tiến trình truy vấn bảng ảo `sqlite-vec` lấy trước 100 véc-tơ gần nhất theo khoảng cách cosine, sau đó lọc theo không gian làm việc để lấy 20 phân đoạn ứng viên hàng đầu. Cần lưu ý rằng khi lập chỉ mục, thông tin tiêu đề (`heading`) đã được ghép trực tiếp vào đầu nội dung trước khi tính toán véc-tơ nhúng.
3. **Hợp nhất thứ hạng RRF:** Kết hợp hai danh sách ứng viên (tối đa 20 phần tử mỗi bên) bằng công thức điểm tích lũy:
   $$RRF\_Score(d) = \sum_{m \in \{bm25, vec\}} \frac{1}{60 + rank_m(d)}$$
   Hệ thống chọn ra 12 phân đoạn có điểm số RRF cao nhất (`fuseTopK = 12`).
4. **Tùy chọn xếp hạng lại (Rerank):** Nếu người dùng bật tính năng xếp hạng lại trong Cài đặt, danh sách 12 phân đoạn sẽ được gửi tới mô hình ngôn ngữ để xếp hạng lại độ liên quan. Mặc định tính năng này tắt để tối ưu tốc độ.
5. **Cắt danh sách nạp ngữ cảnh:** Chọn 5 phân đoạn có thứ hạng cao nhất (`finalTopK = 5`) để đưa vào lời nhắc hội thoại.

## 3. Kết quả đo đạc thực nghiệm

### 3.1. Điều kiện thử nghiệm
- **Thời điểm thực hiện:** Đo 1 lần duy nhất vào ngày 25/10/2026, chưa lặp lại trên các cấu hình khác.
- **Quy mô và Chế độ:** 50 câu hỏi trong bộ dữ liệu chuẩn, thực thi ở chế độ truy xuất thuần túy (retrieval-only, không kích hoạt sinh câu trả lời), tính năng xếp hạng lại (rerank) đang tắt.
- **Mô hình phục vụ:** Mô hình nhúng véc-tơ chạy cục bộ `text-embedding-nomic-embed-text-v1.5@f16` (768 chiều, nạp trong phần mềm LM Studio).
- **Phạm vi đánh giá:** Đo lường trên tập 12 ứng viên sau hợp nhất (`fuseTopK = 12`), xác định vị trí xuất hiện đầu tiên của phân đoạn chuẩn làm căn cứ tính Hit@k và MRR.

### 3.2. Bảng kết quả tổng hợp

| Cấu hình truy xuất | Hit@1 | Hit@3 | Hit@5 | MRR | Số câu đánh giá |
|---|---|---|---|---|---|
| **bm25 (FTS5)** | **0.360** | **0.560** | **0.700** | **0.505** | 50 |
| **hybrid (RRF $k=60$)** | 0.260 | 0.420 | 0.640 | 0.401 | 50 |
| **vector (nomic 768 chiều)** | 0.180 | 0.220 | 0.300 | 0.232 | 50 |

### 3.3. Bảng phân tích chi tiết theo loại câu hỏi

*Kết quả phân rã theo 3 nhóm câu hỏi trên 50 câu (25 câu sự thật, 15 câu suy luận, 10 câu đa bước nhảy):*

| Cấu hình | Loại câu hỏi | Hit@1 | Hit@3 | Hit@5 | MRR | Số lượng |
|---|---|---|---|---|---|---|
| **bm25** | Factual (Sự thật) | 0.240 | 0.480 | 0.680 | 0.426 | 25 |
| | Reasoning (Suy luận) | 0.533 | 0.667 | 0.667 | 0.624 | 15 |
| | Multihop (Đa bước nhảy) | 0.400 | 0.600 | 0.800 | 0.523 | 10 |
| **vector** | Factual (Sự thật) | 0.160 | 0.200 | 0.240 | 0.201 | 25 |
| | Reasoning (Suy luận) | 0.133 | 0.133 | 0.200 | 0.165 | 15 |
| | Multihop (Đa bước nhảy) | 0.300 | 0.400 | 0.600 | 0.412 | 10 |
| **hybrid** | Factual (Sự thật) | 0.240 | 0.320 | 0.600 | 0.360 | 25 |
| | Reasoning (Suy luận) | 0.200 | 0.467 | 0.600 | 0.390 | 15 |
| | Multihop (Đa bước nhảy) | 0.400 | 0.600 | 0.800 | 0.523 | 10 |

## 4. Hạn chế của Phép đo và Phân tích mẫu dữ liệu

### 4.1. Hạn chế của bộ dữ liệu chuẩn
- **Phạm vi tài liệu hẹp:** 50 câu hỏi được xây dựng dựa trên 6 tệp tài liệu thuộc hai chủ đề học tập cụ thể: Đồ án mô hình hóa động lực học robot (5 tệp PDF) và Lập trình hướng đối tượng (1 tệp bài giảng trình chiếu PPTX).
- **Phương pháp biên soạn:** [NGƯỜI LÀM ĐIỀN: golden set do ai tạo và bằng cách nào].

### 4.2. Khảo sát 5 câu hỏi mẫu trong bộ dữ liệu chuẩn
Khảo sát ngẫu nhiên 5 câu hỏi mẫu đại diện cho 3 nhóm câu hỏi cho thấy đặc điểm nội dung câu hỏi có tác động lớn đến kết quả đo:
1. *Câu factual (f013):* "Ký hiệu Christoffel Γijk có công thức như thế nào?" $\to$ Chứa cụm từ khóa chuyên môn hiếm gặp ("Christoffel", "Γijk").
2. *Câu factual (f024):* "Game trong bài tập lớn OOP có tên gì, chủ đề và bảng màu ra sao?" $\to$ Chứa tên riêng ("Bắn Gà", "Space Shooter").
3. *Câu reasoning (r001):* "Nếu muốn tay máy giữ nguyên tư thế đứng yên tại góc θ thì mô-men các khớp cần cấp là bao nhiêu?" $\to$ Chứa điều kiện toán học đặc thù ("đứng yên", "τ = N(θ)").
4. *Câu reasoning (r006):* "Tính đối xứng lệch của Ṁ − 2C có ý nghĩa gì khi chứng minh ổn định bằng Lyapunov?" $\to$ Chứa thuật ngữ toán lý thuyết đặc trưng ("đối xứng lệch", "Lyapunov").
5. *Câu multihop (m001):* "So sánh phương pháp Denavit-Hartenberg và phương pháp tích các hàm mũ PoE..." $\to$ Chứa các thuật ngữ kỹ thuật viết hoa nguyên bản ("Denavit-Hartenberg", "PoE").

*Giả thuyết từ mẫu quan sát (chưa kiểm chứng trên toàn bộ 50 câu):* Qua khảo sát 5 câu hỏi mẫu trên, các câu hỏi có xu hướng chứa các thuật ngữ kỹ thuật mang tính định danh xuất hiện nguyên văn trong tài liệu. Đây là một giả thuyết giải thích vì sao phương pháp khớp từ khóa BM25 (FTS5) đạt kết quả cao trong thử nghiệm này; tuy nhiên hiện tượng này mới chỉ quan sát sơ bộ trên 5 câu mẫu, chưa được thống kê định lượng trên toàn bộ 50 câu (cần lưu ý ở nhóm câu đa bước nhảy multihop, BM25 và Hybrid có cùng Hit@5 = 0.800).

## 5. Các Vấn đề Kỹ thuật đã Xác định và Thí nghiệm đề xuất
Từ kết quả thực nghiệm, hệ thống xác định 4 vấn đề kỹ thuật lớn kèm các giả thuyết nguyên nhân (đều đánh dấu **chưa kiểm chứng**) và kế hoạch thí nghiệm đối chứng:

1. **Hiệu năng tìm kiếm véc-tơ cục bộ còn thấp (Hit@5 = 0.300):**
   - *Giả thuyết chưa kiểm chứng:* Mô hình `nomic-embed-text-v1.5` được huấn luyện chủ yếu trên ngữ liệu tiếng Anh và tài liệu học thuật tổng quát; đồng thời ứng dụng hiện tại đang gửi văn bản thô mà thiếu tiền tố chỉ định nhiệm vụ (`search_query:` khi truy vấn và `search_document:` khi lập chỉ mục) theo khuyến nghị kỹ thuật của mô hình.
   - *Thí nghiệm kiểm chứng đề xuất:* Bổ sung tiền tố nhiệm vụ vào mã xử lý nhúng véc-tơ và chạy lại đánh giá; hoặc thử nghiệm thay thế bằng một mô hình nhúng véc-tơ đa ngữ (Multilingual Embedding).
2. **Thuật toán hợp nhất RRF làm suy giảm hiệu năng của BM25 (Hit@5 0.640 < 0.700):**
   - *Giả thuyết chưa kiểm chứng:* RRF với hệ số cố định $k=60$ đánh đồng trọng số đóng góp của cả hai nguồn danh sách, khiến danh sách véc-tơ có chất lượng thấp đẩy lùi các phân đoạn chính xác mà BM25 đã tìm thấy lên vị trí cao.
   - *Thí nghiệm kiểm chứng đề xuất:* Thử nghiệm cơ chế hợp nhất có trọng số (ví dụ gán trọng số 0.7 cho BM25 và 0.3 cho Vector) hoặc chỉ sử dụng kết quả véc-tơ khi điểm số BM25 dưới một ngưỡng tin cậy.
3. **Phân mảnh công thức toán học làm phân tán ngữ nghĩa:**
   - *Giả thuyết chưa kiểm chứng:* Ký hiệu toán học bị chia cắt khi bóc tách từ PDF khiến véc-tơ không gom cụm được ý nghĩa đại số hoàn chỉnh.
   - *Thí nghiệm kiểm chứng đề xuất:* Phân nhóm đánh giá riêng biệt giữa tập câu hỏi thuần chữ và tập câu hỏi chứa công thức toán để đo lường mức độ ảnh hưởng.
4. **Thiếu cơ chế lọc ngưỡng điểm tối thiểu (Score Threshold):**
   - *Giả thuyết chưa kiểm chứng:* Hệ thống luôn lấy đủ 5 phân đoạn bất kể điểm liên quan cao hay thấp, dẫn đến việc đưa các đoạn văn bản rác vào ngữ cảnh câu trả lời.
   - *Thí nghiệm kiểm chứng đề xuất:* Khảo sát phân bố điểm số để thiết lập ngưỡng điểm sàn trước khi chuyển giao phân đoạn cho tầng sinh phản hồi.
