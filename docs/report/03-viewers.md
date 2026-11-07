# 03 — GIAO DIỆN VÀ TRÌNH XEM TÀI LIỆU TƯƠNG TÁC

## 1. Mục tiêu kỹ thuật
Trong quá trình học tập và ôn luyện, việc đọc tài liệu song song với hỏi đáp đòi hỏi không gian hiển thị trực quan và khả năng truy nguyên nguồn gốc tức thời. Module trình xem tài liệu được xây dựng nhằm đáp ứng 3 mục tiêu:
- **Đọc trực tiếp đa định dạng:** Hiển thị trực tiếp các tệp giáo trình PDF, tệp tóm tắt DOCX và bài giảng trình chiếu PPTX ngay trong ứng dụng mà không cần phụ thuộc vào phần mềm văn phòng bên ngoài.
- **Liên kết ngữ cảnh trích dẫn hai chiều:** Khi người học bấm vào mã nguồn trích dẫn trong câu trả lời của trợ lý, hệ thống tự động mở đúng tài liệu, chuyển đến đúng vị trí (trang, đoạn, slide) và làm nổi bật vùng văn bản chứa thông tin làm căn cứ.
- **Tối ưu hóa hiển thị bài giảng trình chiếu:** Giảm hiện tượng vỡ khung, kiểm thử thủ công hiện tượng phình to hoặc đè chữ khi hiển thị bài giảng trên các màn hình có mật độ điểm ảnh và tỷ lệ thu phóng (DPI/DPR) khác nhau.

## 2. Cách làm & Giải pháp hiển thị

### 2.1. Kiến trúc trình xem tài liệu đa định dạng
Ứng dụng xây dựng 3 bộ hiển thị chuyên biệt cho từng loại định dạng:
- **Trình xem PDF (PDF Viewer):** Sử dụng thư viện phân tích tài liệu PDF trên nền canvas kết hợp lớp văn bản trong suốt (text layer). Hệ thống tính toán tọa độ hộp bao (bounding box) chuẩn hóa từ 0 đến 1 cho từng dòng chữ, cho phép vẽ khung phủ nổi bật (BBoxOverlay) tương ứng theo tỷ lệ thu phóng của trang.
- **Trình xem DOCX (Docx Viewer):** Chuyển đổi nội dung tài liệu Word sang cấu trúc khối HTML có gắn thuộc tính định danh phân đoạn (`data-block`). Khi cần hiển thị trích dẫn, trình xem tự động cuộn đến phần tử tương ứng và áp dụng hiệu ứng viền màu để thu hút thị giác.
- **Trình xem PPTX lai ghép (Hybrid PPTX Viewer):** 
  - *Chế độ đồ họa canvas (mặc định):* Sử dụng động cơ dựng hình canvas để tái hiện màu sắc, hình khối và bố cục slide. Hệ thống bổ sung hai cơ chế hiệu chỉnh: điều chỉnh độ cao dòng dựa trên kích thước chữ lớn nhất trong phân đoạn và khóa tỷ lệ điểm ảnh để ngăn hiện tượng phình to chữ trên màn hình độ phân giải cao.
  - *Chế độ văn bản thuần (dự phòng):* Trích xuất trực tiếp các thẻ văn bản và hình ảnh từ cấu trúc gói tệp nén, hiển thị dưới dạng các thẻ danh sách tuần tự. Người học có thể chủ động chuyển đổi qua lại giữa hai chế độ thông qua nút bấm trên thanh công cụ khi gặp các bài giảng có bố cục phức tạp.

### 2.2. Cơ chế nhảy trích dẫn trực quan (Citation Jump)
Khi mô hình ngôn ngữ hoàn tất câu trả lời kèm các mã tham chiếu:
1. Giao diện hội thoại nhận diện các mã nguồn và hiển thị thành các nút chip trích dẫn có thể nhấp chuột.
2. Khi người học nhấp vào một chip trích dẫn, hệ thống phát tín hiệu điều hướng kèm siêu dữ liệu vị trí:
   - Đối với PDF: Tự động kích hoạt chuyển đến trang tài liệu và kích hoạt lớp vẽ khung viền vàng bao quanh tọa độ các dòng chữ.
   - Đối với DOCX: Tự động cuộn khung nhìn tới khối văn bản mang chỉ số tương ứng.
   - Đối với PPTX: Chuyển slide trình chiếu đến trang tương ứng và làm nổi bật phân đoạn văn bản.

## 3. Kết quả hiện tại
- Đã cài đặt hoàn chỉnh giao diện xem tài liệu 3 cột hỗ trợ co giãn linh hoạt: Cây thư mục bên trái, Trình xem tài liệu ở giữa (hỗ trợ nhiều tab đồng thời) và Khung hội thoại/Gia sư/Trắc nghiệm ở bên phải.
- Cơ chế nhảy trích dẫn và làm nổi bật đã hoạt động trên cả 3 định dạng tài liệu trong các bài thử nghiệm thực tế:
  - `[ẢNH CHỤP: Màn hình PDF hiển thị khung highlight vàng khi bấm nguồn trích dẫn]`.
  - `[ẢNH CHỤP: Trình xem PPTX ở chế độ Hybrid kèm nút chuyển chế độ text]`.
  - `[ẢNH CHỤP: Trình xem DOCX cuộn tới khối văn bản được trích dẫn]`.

## 4. Hạn chế
- **Độ chính xác làm nổi bật chưa được đo lường chính thức:** Hiện tại tính năng làm nổi bật trích dẫn mới chỉ được kiểm thử thủ công trên các tệp mẫu trong bộ dữ liệu kiểm tra nội bộ; chưa có bộ số đo định lượng đánh giá tỷ lệ lệch tọa độ khung viền trên các tài liệu PDF có bố cục phức tạp hoặc tỷ lệ co dãn bất đối xứng.
- **Hạn chế dựng hình bài giảng trình chiếu:** Với các bài giảng PPTX sử dụng nhiều hiệu ứng hình họa phức tạp, bảng biểu lồng nhau hoặc phông chữ hiếm, chế độ đồ họa canvas đôi khi hiển thị chưa hoàn toàn đồng nhất với phần mềm chuyên dụng (mặc dù đã có chế độ văn bản thuần để đọc nội dung dự phòng).
