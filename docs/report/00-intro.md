# 00 — GIỚI THIỆU TỔNG QUAN VÀ TIẾN ĐỘ THỰC HIỆN

## 1. Bối cảnh và Động lực nghiên cứu
Trong quá trình học tập và ôn luyện các học phần kỹ thuật và tính toán (trong bộ tài liệu thử nghiệm của dự án gồm mô hình hóa động lực học robot và lập trình hướng đối tượng), sinh viên thường phải làm việc với khối lượng lớn tài liệu học thuật ở nhiều định dạng khác nhau: giáo trình và bài báo định dạng PDF, tài liệu tóm tắt DOCX, và bài giảng trình chiếu PPTX. Các tài liệu này mang đặc thù:
- Chứa mật độ cao các công thức toán học, ký hiệu đại số và biểu đồ cấu trúc.
- Sử dụng thuật ngữ kỹ thuật tiếng Việt kết hợp các khái niệm học thuật chuẩn quốc tế.
- Đòi hỏi tính chính xác cao: một sai lệch nhỏ về chỉ số hay dấu trong công thức đều làm biến đổi bản chất của bài toán.

Sự phát triển của các mô hình ngôn ngữ lớn (LLM) mở ra tiềm năng ứng dụng trợ lý ảo vào giáo dục. Tuy nhiên, nhiều công cụ chatbot trực tuyến hiện nay bộc lộ một số hạn chế khi áp dụng vào học tập tài liệu chuyên ngành:
1. **Nguy cơ ảo giác thông tin (Hallucination):** Mô hình có thể diễn giải chưa chuẩn xác các định nghĩa học thuật hoặc suy diễn sai các biến đổi công thức trong tài liệu gốc.
2. **Khoảng cách kiểm chứng (Citation Gap):** Câu trả lời thường ở dạng văn bản chung, chưa định vị trực quan thông tin nằm tại trang nào trong PDF, đoạn nào trong DOCX, hay slide nào trong PPTX, khiến người học phải mất thời gian dò tìm lại.
3. **Giới hạn về kết nối và tính riêng tư:** Nhiều công cụ đòi hỏi kết nối Internet liên tục và gửi dữ liệu lên máy chủ bên ngoài, tạo rào cản khi sinh viên làm việc với các tài liệu học tập cá nhân hoặc trong môi trường mạng không ổn định.

Dự án **Noesis** được xây dựng nhằm giải quyết các thách thức trên bằng một ứng dụng máy tính (Desktop App) hoạt động theo định hướng **cục bộ là chính (Local-first)**, kết hợp kỹ thuật Truy xuất tăng cường cho việc sinh (RAG), hỗ trợ hiển thị công thức LaTeX, định vị trích dẫn trực quan và phương pháp sư phạm gợi mở (Socratic). Trong đó, ở chế độ cục bộ, toàn bộ dữ liệu tài liệu và tiến trình xử lý không rời khỏi máy tính người dùng; khi sử dụng chế độ đám mây, hệ thống chỉ gửi các đoạn văn bản trích xuất có liên quan đến câu hỏi thay vì toàn bộ tệp tài liệu.

## 2. Công nghệ chủ đạo và Môi trường thử nghiệm
- **Nền tảng ứng dụng:** Electron (mô hình kiến trúc phân tách hai tiến trình), React 18, TypeScript (chế độ kiểm tra tĩnh nghiêm ngặt).
- **Lưu trữ và Truy xuất nhúng:** Cơ sở dữ liệu SQLite trong một tệp duy nhất (`better-sqlite3`), tích hợp tìm kiếm từ khóa FTS5 (BM25, bộ tách từ `unicode61`) và tìm kiếm ngữ nghĩa `sqlite-vec` (chỉ mục véc-tơ, khoảng cách cosine).
- **Giao diện mô hình AI:** Hỗ trợ kết nối cục bộ không phụ thuộc đám mây qua LM Studio (giao diện tương thích OpenAI API), kết nối đám mây qua Google GenAI SDK, cùng tùy chọn dự phòng thông qua cổng dịch vụ OpenRouter.
- **Môi trường thử nghiệm cục bộ:** [NGƯỜI LÀM ĐIỀN: cấu hình máy thử nghiệm, model chat local và kích thước].

## 3. Mục tiêu và Kết quả kiểm thử tự động
Báo cáo này trình bày kết quả nghiên cứu và thực nghiệm kỹ thuật của dự án Noesis tính đến thời điểm hiện tại. Nội dung báo cáo được cấu trúc theo các nhóm kỹ thuật thay vì trình tự thời gian, tập trung phân tích trung thực kiến trúc, kết quả đo lường và các vấn đề kỹ thuật đã xác định kèm nguyên nhân.

Kết quả kiểm tra tự động mã nguồn hiện tại đạt:
- **Kiểm tra kiểu dữ liệu tĩnh (Typecheck):** Đạt, không có lỗi (bao gồm cả tiến trình chính và tiến trình giao diện).
- **Bộ kiểm thử đơn vị tự động (Unit Test):** 55/55 ca kiểm thử vượt qua thành công (16 tệp kiểm thử chuyên biệt cho các thuật toán lõi).

## 4. Bảng tổng hợp trạng thái các nhóm kỹ thuật

| Nhóm kỹ thuật | Mục tiêu cốt lõi | Trạng thái hiện tại | Ghi chú & Đánh giá sơ bộ |
|---|---|---|---|
| **1. Kiến trúc hệ thống & An toàn** | Phân tách hai tiến trình, bảo mật API key, IPC an toàn | **Hoàn thành** | Khung giao tiếp hai chiều hoàn tất; cơ chế đã cài đặt, có kiểm thử đơn vị cho phần logic thuần; chưa đo hiệu năng |
| **2. Lưu trữ dữ liệu nhúng** | CSDL SQLite duy nhất, tìm kiếm FTS5 và Vector nhúng | **Hoàn thành** | 1 tệp CSDL duy nhất; FTS5 đồng bộ bằng trigger, vector ghi trong cùng giao dịch |
| **3. Trình xem tài liệu tương tác** | Đọc PDF, DOCX, PPTX; nhảy trích dẫn trực quan | **Hoàn thành** | Hỗ trợ 3 định dạng; cơ chế nhảy tới trang/slide và tô vàng vị trí đã cài đặt, độ chính xác hiển thị tùy thuộc định dạng tài liệu |
| **4. Xử lý & Phân mảnh tài liệu** | Bóc tách đa định dạng, cắt lát bảo toàn tiêu đề và ngữ cảnh | **Hoàn thành, có hạn chế đã biết** | Chuẩn hóa Unicode NFC; Smart Chunker 900 ký tự; hạn chế với PDF quét ảnh (chưa có OCR) và công thức xé nhỏ |
| **5. Truy xuất thông tin (Retrieval)** | Tìm kiếm lai BM25 + Vector + RRF | **Chạy được, cần cải thiện** | Đo một lần (25/10/2026), 50 câu, retrieval thuần, rerank tắt; chi tiết ở Mục 5. BM25 cao nhất, vector cục bộ yếu; nguyên nhân chưa kiểm chứng |
| **6. Sinh phản hồi RAG & Chat** | Hỏi đáp kèm mã nguồn, phân tách câu hỏi độc lập | **Chạy được, cần cải thiện** | Pipeline trích dẫn hoạt động; độ trễ quan sát thấy ở model cục bộ có chế độ suy luận (chưa đo chính thức) và thiếu ngưỡng điểm cứng lọc nhiễu |
| **7. Tính năng học tập bổ trợ** | Gia sư gợi mở Socratic, sinh đề trắc nghiệm, cắt ảnh công thức | **Chạy được, cần cải thiện** | Sinh đề trắc nghiệm 4 lựa chọn và đối thoại Socratic đã hoạt động; tốc độ sinh đề trên mô hình cục bộ còn chậm; tính năng cắt ảnh (Snapshot) phụ thuộc vào việc mô hình trong LM Studio có hỗ trợ thị giác máy tính (ảnh) hay không |
| **8. Hoàn thiện sản phẩm & Đóng gói** | Bộ cài đặt người dùng cuối, nhận dạng quang học OCR | **Chưa thực hiện** | Chưa tích hợp bộ nhận dạng ký tự OCR cho tài liệu quét; chưa đóng gói bản cài đặt độc lập trên máy sạch |

*Bảng tóm tắt kết quả đo đạc thực nghiệm sơ bộ (chế độ retrieval thuần, 50 câu, rerank tắt):*

| Phương pháp truy xuất | Hit@5 | MRR |
|---|---|---|
| Từ khóa BM25 (FTS5) | 0.700 | 0.505 |
| Lai ghép Hybrid (RRF $k=60$) | 0.640 | 0.401 |
| Véc-tơ ngữ nghĩa (Vector 768 chiều) | 0.300 | 0.232 |

---
*Ghi chú: Toàn bộ danh mục tập tin mã nguồn và chứng cứ kiểm chứng kỹ thuật được tổng hợp chi tiết trong Phụ lục Đối chiếu mã nguồn ở cuối báo cáo.*
