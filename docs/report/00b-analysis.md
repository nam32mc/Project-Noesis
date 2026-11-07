# 00b — KHẢO SÁT, PHÂN RÃ CHỨC NĂNG VÀ USE CASE

## 1. Khảo sát nhu cầu và Phân tích giải pháp hiện có
Sinh viên ngành Toán – Tin ứng dụng khi ôn tập tài liệu chuyên ngành gặp rào cản lớn do tính chất tài liệu chứa nhiều công thức đại số, thuật ngữ kỹ thuật và yêu cầu tính chính xác cao. Phân tích sơ bộ các giải pháp hiện có phổ biến hiện nay cho thấy:
- **Nhóm trình đọc tài liệu thông thường:** Hỗ trợ xem tệp nhanh và tìm kiếm từ khóa cơ bản, nhưng hoàn toàn thiếu khả năng hiểu ngữ nghĩa, không hỗ trợ giải thích công thức hay tương tác hỏi đáp thông minh.
- **Nhóm chatbot trực tuyến hỗ trợ tải tệp:** Cho phép đối thoại tự nhiên và tổng hợp kiến thức từ tệp tải lên, nhưng câu trả lời thường mang tính diễn giải chung, không định vị trích dẫn trực quan tới trang/đoạn cụ thể, dễ xảy ra ảo giác đối với công thức toán và phụ thuộc đường truyền mạng bên ngoài.
- **Nhóm phần mềm ghi chú tri thức cá nhân:** Cung cấp khả năng liên kết tri thức và ghi chép có cấu trúc, song đòi hỏi người dùng phải tự tổ chức và liên kết dữ liệu thủ công, thiếu cơ chế tự động lập chỉ mục ngữ nghĩa và truy xuất đoạn chứng cứ khi ôn thi.

| Tiêu chí so sánh | Trình đọc thông thường | Chatbot trực tuyến | Phần mềm ghi chú tri thức | Ứng dụng đề xuất (Noesis) |
|---|---|---|---|---|
| **Hỏi đáp theo ngữ cảnh tài liệu** | Không hỗ trợ | Có hỗ trợ | Không hỗ trợ | Có hỗ trợ (RAG chuyên sâu) |
| **Trích dẫn bấm chuyển trang/đoạn** | Không hỗ trợ | Hiếm khi hỗ trợ | Thủ công qua liên kết | Hỗ trợ trực quan (nhảy & tô màu) |
| **Hỗ trợ công thức & Tiếng Việt** | Chỉ hiển thị tĩnh | Đôi khi lỗi định dạng | Hỗ trợ qua plugin | Có (hiển thị bằng KaTeX) |
| **Hoạt động cục bộ không cần mạng** | Hoàn toàn cục bộ | Tùy sản phẩm | Hỗ trợ cục bộ | Hỗ trợ cục bộ là chính (Local-first) |

## 2. Phân rã chức năng hệ thống

```mermaid
graph TD
    Root["Hệ thống Không gian học tập Noesis"]
    
    Root --> M1["1. Quản lý tài liệu & Không gian"]
    M1 --> M11["Mở và quản lý thư mục học tập"]
    M1 --> M12["Quét và phát hiện tệp thay đổi"]
    M1 --> M13["Trình xem đa định dạng PDF / DOCX / PPTX"]
    
    Root --> M2["2. Xử lý & Lập chỉ mục tài liệu"]
    M2 --> M21["Bóc tách khối văn bản và cấu trúc"]
    M2 --> M22["Phân đoạn ngữ cảnh bảo toàn tiêu đề"]
    M2 --> M23["Tạo véc-tơ nhúng và lưu trữ CSDL nhúng"]
    
    Root --> M3["3. Truy xuất & Hỏi đáp thông minh"]
    M3 --> M31["Tìm kiếm lai kết hợp từ khóa và ngữ nghĩa"]
    M3 --> M32["Sinh phản hồi RAG kèm mã trích dẫn"]
    M3 --> M33["Định vị và làm nổi bật trích dẫn trên tài liệu"]
    
    Root --> M4["4. Hỗ trợ học tập chủ động"]
    M4 --> M41["Gia sư gợi mở từng bước"]
    M4 --> M42["Cắt ảnh công thức trích xuất công thức"]
    M4 --> M43["Sinh đề và chấm trắc nghiệm tự động"]
```

## 3. Mô hình Use Case

```mermaid
flowchart LR
    User(["Sinh viên"])
    
    subgraph Core_Workspace ["Không gian tài liệu"]
        UC1["Mở thư mục học tập"]
        UC2["Lập chỉ mục tài liệu"]
        UC3["Xem tài liệu đa định dạng"]
    end
    
    subgraph RAG_Interaction ["Tương tác thông minh"]
        UC4["Hỏi đáp có trích dẫn"]
        UC5["Chuyển đến vị trí trích dẫn"]
        UC6["Đối thoại gợi mở"]
        UC7["Cắt ảnh công thức"]
    end
    
    subgraph Self_Assessment ["Đánh giá & Cấu hình"]
        UC8["Làm bài trắc nghiệm tự động"]
        UC9["Cấu hình mô hình xử lý"]
    end
    
    User --> UC1
    User --> UC2
    User --> UC3
    User --> UC4
    User --> UC5
    User --> UC6
    User --> UC7
    User --> UC8
    User --> UC9
```

### Đặc tả chi tiết 3 Use Case chính

#### Use Case 1: Hỏi đáp có trích dẫn
- **Tác nhân:** Sinh viên.
- **Mục tiêu:** Nhận câu trả lời giải thích dựa trên tài liệu đã mở kèm mã trích dẫn để kiểm chứng nguồn gốc.
- **Điều kiện tiên quyết:** Thư mục học tập đã được chọn và tài liệu đã được lập chỉ mục thành công.
- **Luồng sự kiện chính:**
  1. Sinh viên nhập câu hỏi vào khung hội thoại và gửi yêu cầu.
  2. Hệ thống kiểm tra lịch sử trò chuyện, thực hiện viết lại câu hỏi độc lập ngữ cảnh nếu cần.
  3. Hệ thống thực hiện tìm kiếm lai (từ khóa và véc-tơ), chọn lọc các phân đoạn văn bản liên quan nhất.
  4. Hệ thống đóng gói các phân đoạn kèm mã nguồn vào lời nhắc và gửi tới mô hình ngôn ngữ lớn.
  5. Hệ thống hiển thị luồng phản hồi văn bản tới giao diện người dùng.
  6. Hệ thống chuẩn hóa các mã trích dẫn và hiển thị danh sách nguồn tham khảo có thể nhấp chuột.
- **Luồng ngoại lệ (từ mã xử lý thực tế):**
  - *Mô hình chưa sẵn sàng hoặc mất kết nối:* Hệ thống bắt lỗi kết nối, hiển thị thông báo hướng dẫn người dùng khởi động lại phần mềm hỗ trợ hoặc kiểm tra cấu hình mạng.
  - *Người dùng hủy yêu cầu giữa chừng:* Hệ thống gửi tín hiệu ngắt luồng sinh dữ liệu, lưu lại phần văn bản đã nhận và hiển thị trạng thái đã dừng.

#### Use Case 2: Lập chỉ mục thư mục tài liệu
- **Tác nhân:** Sinh viên.
- **Mục tiêu:** Quét toàn bộ tài liệu trong thư mục để phân tích cấu trúc, tạo véc-tơ và lưu vào CSDL cục bộ.
- **Điều kiện tiên quyết:** Người dùng đã cấp quyền truy cập vào thư mục trên hệ thống tệp.
- **Luồng sự kiện chính:**
  1. Sinh viên chọn thao tác lập chỉ mục cho thư mục hiện hành.
  2. Hệ thống quét đệ quy các tệp có định dạng hợp lệ (.pdf, .docx, .pptx) và tính mã băm kiểm tra tệp thay đổi.
  3. Với từng tệp cần xử lý, hệ thống bóc tách văn bản, tọa độ định vị và thông tin phân đoạn.
  4. Hệ thống phân chia văn bản thành các phân mảnh nhỏ, ghép thông tin tiêu đề và tạo véc-tơ nhúng.
  5. Hệ thống ghi nhận thông tin phân mảnh và véc-tơ vào CSDL SQLite trong một giao dịch an toàn.
  6. Hệ thống phát tín hiệu tiến độ xử lý và cập nhật trạng thái hoàn tất trên giao diện.
- **Luồng ngoại lệ (từ mã xử lý thực tế):**
  - *Tệp PDF là bản quét ảnh thiếu lớp chữ:* Hệ thống phát hiện số trang rỗng vượt ngưỡng, chuyển trạng thái tệp sang yêu cầu nhận dạng quang học OCR và ghi nhận thông báo mà không làm gián đoạn toàn bộ tiến trình.
  - *Tệp bị hỏng định dạng hoặc không đọc được:* Hệ thống ghi nhận thông báo lỗi chi tiết cho tệp tương ứng, đánh dấu trạng thái lỗi và tiếp tục xử lý các tệp còn lại.

#### Use Case 3: Làm bài trắc nghiệm tự động
- **Tác nhân:** Sinh viên.
- **Mục tiêu:** Tạo đề kiểm tra kiến thức tự động từ tài liệu đã chọn và nhận kết quả chấm điểm tức thì.
- **Điều kiện tiên quyết:** Đã có ít nhất một tệp tài liệu trong thư mục được lập chỉ mục thành công.
- **Luồng sự kiện chính:**
  1. Sinh viên chọn các tệp tài liệu cần ôn tập, chọn số lượng câu hỏi và độ khó mong muốn.
  2. Hệ thống lấy mẫu phân tán các phân đoạn nội dung từ các tệp đã chọn.
  3. Hệ thống yêu cầu mô hình sinh tập câu hỏi 4 lựa chọn, đáp án đúng và giải thích theo cấu trúc dữ liệu quy định.
  4. Hệ thống kiểm định tính hợp lệ của dữ liệu phản hồi, xáo trộn thứ tự các lựa chọn và hiển thị đề thi.
  5. Sinh viên thực hiện chọn phương án trả lời cho từng câu và nhấn nộp bài.
  6. Hệ thống chấm điểm tự động, hiển thị câu đúng/sai, lời giải thích chi tiết và liên kết nguồn tài liệu tương ứng.
- **Luồng ngoại lệ (từ mã xử lý thực tế):**
  - *Người dùng chưa chọn tệp hoặc tệp chưa có nội dung đủ độ dài:* Hệ thống chặn yêu cầu sớm và thông báo sinh viên cần chọn tệp có nội dung phù hợp.
  - *Dữ liệu sinh từ mô hình sai định dạng cấu trúc:* Hệ thống tự động kích hoạt cơ chế thử lại yêu cầu; nếu vượt quá số lần thử mà vẫn thất bại, hệ thống thông báo lỗi định dạng tới người dùng.
