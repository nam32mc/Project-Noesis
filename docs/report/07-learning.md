# 07 — CÁC TÍNH NĂNG HỖ TRỢ HỌC TẬP TÍCH CỰC

## 1. Mục tiêu kỹ thuật
Để biến môi trường học tập thành một trợ lý đồng hành thực sự thay vì một công cụ tra cứu thụ động, Noesis xây dựng 3 tính năng sư phạm nhằm kích thích người học tự tư duy:
- **Gia sư sư phạm Socratic:** Không cung cấp ngay đáp án hoàn chỉnh mà đưa ra các gợi ý nhỏ tuần tự, đặt câu hỏi gợi mở để người học tự tìm ra lời giải.
- **Sinh đề trắc nghiệm tự động (Quiz Generator):** Tự động tạo các câu hỏi trắc nghiệm khách quan 4 lựa chọn từ các phân đoạn tài liệu để người học tự kiểm tra mức độ nắm bắt kiến thức sau mỗi chương/bài.
- **Cắt ảnh công thức toán (Snapshot):** Cho phép người học dùng chuột quét chọn trực tiếp một vùng công thức, đồ thị hoặc bảng biểu trên tài liệu để yêu cầu giải thích hoặc trích xuất mã nguồn công thức toán học.

## 2. Cách làm & Giải pháp công nghệ

### 2.1. Chế độ Gia sư gợi mở (Socratic Mode)
- **Cơ chế hoạt động:** Sử dụng chung khối phân đoạn tài liệu tìm được từ động cơ truy xuất lai nhưng thay thế lời nhắc hệ thống bằng chỉ dẫn gia sư gợi mở.
- **Quy tắc sư phạm:** Mô hình được chỉ dẫn mỗi lượt chỉ làm một trong 3 việc: (1) đặt một câu hỏi gợi mở ngắn, (2) đưa ra một gợi ý nhỏ kèm mã nguồn trích dẫn, hoặc (3) xác nhận phần người học đã làm đúng và định hướng bước tiếp theo. Mỗi lượt phản hồi bị khống chế độ dài tối đa khoảng 120 từ để tránh gây quá tải thông tin.
- **Nút xem đáp án đầy đủ:** Khi người học bế tắc hoặc muốn đối chiếu kết quả cuối cùng, giao diện cung cấp nút bấm "Cho tôi đáp án" để chuyển đổi sang chế độ giải thích toàn diện có kèm đầy đủ các mã trích dẫn.

### 2.2. Module Sinh đề trắc nghiệm (Quiz Generator)
- **Lấy mẫu phân đoạn:** Khi người học chọn danh sách tài liệu và số lượng câu hỏi, hệ thống tiến hành lấy mẫu phân tán các phân đoạn nội dung có độ dài trên 300 ký tự để đảm bảo độ phủ rộng trên toàn bộ tài liệu.
- **Ràng buộc cấu trúc dữ liệu:** Mô hình được yêu cầu sinh duy nhất một cấu trúc dữ liệu JSON gồm danh sách câu hỏi, 4 phương án lựa chọn, chỉ số đáp án đúng (0–3), lời giải thích chi tiết và mã tham chiếu phân đoạn nguồn.
- **Kiểm định và Xáo trộn:** Hệ thống kiểm định tính hợp lệ của cấu trúc dữ liệu phản hồi, tự động lọc bỏ các câu hỏi có phương án trùng lặp, xáo trộn ngẫu nhiên thứ tự 4 đáp án để tránh thiên lệch vị trí, và lưu trữ đề thi vào cơ sở dữ liệu.
- **Chấm điểm và Giải thích:** Khi nộp bài, hệ thống tự động so khớp các lựa chọn, tính tổng điểm và hiển thị giải thích chi tiết kèm liên kết nguồn tài liệu cho từng câu hỏi.

### 2.3. Cắt ảnh công thức (Snapshot)
- **Tương tác trên giao diện:** Người học kích hoạt chế độ cắt ảnh trên trình xem tài liệu, kéo chuột chọn vùng hình chữ nhật chứa công thức hoặc đồ thị.
- **Xử lý ảnh:** Vùng chọn được trích xuất từ phần tử canvas thành chuỗi dữ liệu ảnh định dạng nén (giới hạn cạnh lớn nhất không vượt quá 1600 điểm ảnh để tránh quá tải bộ nhớ).
- **Tác vụ hỗ trợ:** Cung cấp 3 nút tác vụ nhanh: Giải thích ý nghĩa và điều kiện áp dụng của công thức, Chuyển đổi nội dung ảnh sang mã nguồn công thức LaTeX, hoặc Tạo câu hỏi trắc nghiệm liên quan trực tiếp đến ảnh đã chọn.

## 3. Kết quả hiện tại
- Đã cài đặt hoàn chỉnh giao diện và luồng điều phối cho cả 3 tính năng học tập trên ứng dụng:
  - `[ẢNH CHỤP: Giao diện đối thoại gia sư gợi mở Socratic kèm nút xem đáp án]`.
  - `[ẢNH CHỤP: Màn hình làm bài trắc nghiệm và kết quả chấm điểm kèm chip nguồn]`.
  - `[ẢNH CHỤP: Khung cắt ảnh công thức Snapshot và bảng tác vụ nhanh]`.
- **Mức độ thử nghiệm thực tế:** Các tính năng học tập này hiện mới dừng lại ở mức độ thử nghiệm chức năng nội bộ trên tập tài liệu kiểm thử; hệ thống chưa tiến hành đo lường diện rộng về mức độ cải thiện kết quả học tập của người học.

## 4. Hạn chế
- **Tốc độ xử lý của mô hình cục bộ:** Dựa trên các quan sát thực tế trong quá trình thử nghiệm (chưa đo lường chính thức):
  - Khi sử dụng mô hình cục bộ có chế độ suy luận, thời gian xử lý bước suy luận khiến độ trễ trước khi xuất hiện ký tự đầu tiên lên tới 8–16 giây ở lượt hội thoại thông thường.
  - Tác vụ sinh đề trắc nghiệm đòi hỏi mô hình sinh cấu trúc dữ liệu phức tạp, khoảng 20–25 giây (quan sát, chưa đo chính thức) cho mỗi câu hỏi (một đề thi 5 câu có thể mất khoảng 1,5 đến 2 phút để hoàn tất).
- **Rủi ro sai lệch cấu trúc dữ liệu:** Dù đã có cơ chế kiểm tra và thử lại yêu cầu khi dữ liệu sinh bị lỗi cú pháp, tỷ lệ sinh thành công ở lần gọi đầu tiên vẫn phụ thuộc nhiều vào khả năng tuân thủ định dạng của từng mô hình: `[NGƯỜI LÀM ĐIỀN SỐ: Tỷ lệ câu hỏi trắc nghiệm hợp lệ không cần retry]`.
- **Tính năng cắt ảnh phụ thuộc vào khả năng thị giác:** Tính năng xử lý ảnh Snapshot [NGƯỜI LÀM XÁC NHẬN: đã thử Snapshot với Gemini chưa?]; tuy nhiên khi chạy cục bộ, tính năng này đòi hỏi mô hình nạp trong phần mềm hỗ trợ phải là mô hình thị giác máy tính (Vision Model), nếu chạy mô hình thuần văn bản hệ thống sẽ báo lỗi không hỗ trợ xử lý ảnh.
