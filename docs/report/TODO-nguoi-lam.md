# DANH MỤC CÁC CÔNG VIỆC VÀ DỮ LIỆU CẦN NGƯỜI LÀM TỰ HOÀN THIỆN

> Tài liệu này tổng hợp toàn bộ các điểm đánh dấu yêu cầu dữ liệu thực tế, ảnh chụp màn hình, số đo phần cứng và ví dụ thực nghiệm cần bổ sung trước khi xuất bản báo cáo chính thức.

---

## 1. Thông tin trang bìa & Hồ sơ sinh viên
*Nằm tại: `docs/report/report.md` (Phần Trang bìa)*

- [ ] **Họ và tên sinh viên:** Điền tên thật thay cho `[Họ và tên sinh viên]`.
- [ ] **Mã số sinh viên:** Điền mã số thay cho `[MSSV]`.
- [ ] **Lớp / Khóa học:** Điền tên lớp sinh hoạt và khóa học thay cho `[Tên lớp, Khóa học]`.
- [ ] **Giảng viên hướng dẫn:** Điền học hàm, học vị và họ tên giảng viên thay cho `[Họ và tên Giảng viên hướng dẫn]`.
- [ ] **Thời gian thực hiện:** Điền thời gian thực hiện thay cho `[Thời gian thực hiện]`.
- [ ] **Đường dẫn mã nguồn:** Cập nhật đường dẫn kho lưu trữ thay cho `https://github.com/[username]/project-noesis`.

---

## 2. Thông số phần cứng & Môi trường thử nghiệm
*Nằm tại: `docs/report/00-intro.md` và `docs/report/report.md` (Mục 0 & Mục 2)*

- [ ] **Cấu hình máy tính cá nhân thử nghiệm:** Thay thế `[NGƯỜI LÀM ĐIỀN: cấu hình máy thử nghiệm, model chat local và kích thước]` bằng thông số thực tế (CPU, dung lượng RAM, card đồ họa rời GPU và dung lượng VRAM nếu có).
- [ ] **Tên và kích thước mô hình ngôn ngữ cục bộ:** Ghi rõ tên mô hình nạp trong phần mềm hỗ trợ (ví dụ: Qwen2.5-7B hoặc Qwen3.5-9B, định dạng lượng tử hóa).
- [ ] **Cấu hình cửa sổ ngữ cảnh:** Thay thế `[NGƯỜI LÀM ĐIỀN SỐ: context length đặt trong LM Studio]` tại Mục 06 bằng con số thiết lập thực tế trong phần mềm (ví dụ: 4096, 8192, hoặc 16384 token).

---

## 3. Các số đo hiệu năng cần thu thập thêm
*Nằm tại: `docs/report/02-storage.md`, `docs/report/04-processing.md`, `docs/report/07-learning.md`*

- [ ] **Dung lượng CSDL:** Thay thế `[NGƯỜI LÀM ĐIỀN SỐ: Kích thước tệp noesis.db sau khi index 100 trang tài liệu]` tại Mục 02 bằng số megabyte thực tế đọc từ tệp cơ sở dữ liệu trên máy.
- [ ] **Thời gian xử lý tài liệu:** Thay thế `[NGƯỜI LÀM ĐIỀN SỐ: Thời gian parse trung bình cho 1 file PDF 20 trang]` tại Mục 04 bằng số giây đo được khi lập chỉ mục một tệp PDF mẫu.
- [ ] **Tỷ lệ sinh đề thi thành công:** Thay thế `[NGƯỜI LÀM ĐIỀN SỐ: Tỷ lệ câu hỏi trắc nghiệm hợp lệ không cần retry]` tại Mục 07 (ước lượng tỷ lệ % hoặc ghi nhận số lần phần mềm phải tự động gửi lại yêu cầu).
- [ ] **Xác nhận tính năng Snapshot:** Xác nhận và điền thay cho `[NGƯỜI LÀM XÁC NHẬN: đã thử Snapshot với Gemini chưa?]` tại Mục 07.

---

## 4. Danh mục 7 ảnh chụp màn hình minh họa thực tế
*Nằm tại: Phụ lục B của `docs/report/report.md` và rải rác tại các mục liên quan*

- [ ] **Ảnh 1 — Tổng thể giao diện:** Chụp toàn cảnh ứng dụng khi mở thư mục tài liệu (phục vụ Mục 01 và Trang bìa).
- [ ] **Ảnh 2 — Đọc PDF & Highlight vàng:** Chụp trang PDF đang mở kèm khung viền màu vàng nổi bật bao quanh đoạn trích khi bấm chip nguồn `[C1]` (phục vụ Mục 03).
- [ ] **Ảnh 3 — Trình xem PPTX Hybrid:** Chụp slide bài giảng trình chiếu ở chế độ canvas và hiển thị nút chuyển sang chế độ văn bản thuần (phục vụ Mục 03).
- [ ] **Ảnh 4 — Trình xem DOCX:** Chụp khối văn bản trong tài liệu Word được cuộn tới và làm nổi bật (phục vụ Mục 03).
- [ ] **Ảnh 5 — Đối thoại Gia sư Socratic:** Chụp màn hình khung trò chuyện hiển thị câu hỏi gợi mở của gia sư và nút bấm "Cho tôi đáp án" (phục vụ Mục 07).
- [ ] **Ảnh 6 — Đề thi và Chấm điểm trắc nghiệm:** Chụp màn hình kết quả bài làm trắc nghiệm với các phương án đúng/sai và phần giải thích có gắn liên kết nguồn (phục vụ Mục 07).
- [ ] **Ảnh 7 — Cắt ảnh công thức Snapshot:** Chụp thao tác kéo chuột chọn vùng công thức toán học và hộp thoại tác vụ nhanh (phục vụ Mục 07).

---

## 5. Dữ liệu thực nghiệm & Ví dụ lỗi thực tế
*Nằm tại: `docs/report/05-retrieval.md` và `docs/report/06-generation.md`*

- [ ] **Nguồn gốc bộ dữ liệu chuẩn:** Bổ sung phương pháp biên soạn thay cho `[NGƯỜI LÀM ĐIỀN: golden set do ai tạo và bằng cách nào]` tại Mục 05 (ví dụ: tác giả tự soạn dựa trên các đề thi vấn đáp cũ hoặc câu hỏi trắc nghiệm cuối chương).
- [ ] **Ví dụ lỗi thực tế 1 (Ảo giác nội dung):** Thay thế `[VÍ DỤ LỖI THẬT 1: câu hỏi → chunk lấy được → câu trả lời model local bị ảo giác]` tại Mục 06 bằng một trường hợp cụ thể: câu hỏi bạn đã hỏi, nội dung phân đoạn tài liệu tìm thấy, và câu trả lời mô hình cục bộ tự suy diễn sai.
- [ ] **Ví dụ lỗi thực tế 2 (Trích dẫn sai):** Thay thế `[VÍ DỤ LỖI THẬT 2: câu hỏi → chunk lấy được → câu trả lời model local trích dẫn sai]` tại Mục 06 bằng một trường hợp mô hình gắn mã trích dẫn nhưng nội dung phân đoạn không chứa thông tin đó.

---

## 6. Kế hoạch thời gian hoàn thiện
*Nằm tại: `docs/report/08-future.md` (Mục 3)*

- [ ] **Lộ trình công việc:** Thay thế `[NGƯỜI LÀM ĐIỀN: Kế hoạch phân bổ thời gian thực hiện chi tiết cho các đầu việc hoàn thiện trên]` bằng bảng phân bổ thời gian và mốc hoàn thành dự kiến cho đợt báo cáo nghiệm thu cuối cùng.
