# 04 — XỬ LÝ VÀ PHÂN MẢNH TÀI LIỆU HỌC TẬP

## 1. Mục tiêu kỹ thuật
Để hệ thống tìm kiếm và mô hình ngôn ngữ lớn có thể tiếp cận chính xác nội dung học tập, văn bản từ các tệp thô cần được bóc tách và phân chia thành các đoạn trích có ý nghĩa ngữ cảnh hoàn chỉnh. Quá trình xử lý tài liệu học tập đặt ra 3 yêu cầu cốt lõi:
- **Chuẩn hóa phông chữ và ký tự tiếng Việt:** Chuẩn hoá NFC trước khi lưu để tránh sai lệch giữa các dạng biểu diễn Unicode (dựng sẵn và tổ hợp) trong tài liệu kỹ thuật tiếng Việt.
- **Phân đoạn thông minh bảo toàn tiêu đề (Smart Chunking):** Phân chia văn bản thành các khối có độ dài phù hợp với cửa sổ ngữ cảnh, duy trì thông tin phân cấp tiêu đề của chương/mục và kế thừa phần gối đầu để không làm đứt mạch ý nghĩa.
- **Lưu giữ siêu dữ liệu định vị (Locator):** Gắn kết từng phân đoạn với thông tin hình học hoặc chỉ số cấu trúc để phục vụ việc hiển thị làm nổi bật trích dẫn.

## 2. Cách làm & Quy trình xử lý dữ liệu

```mermaid
flowchart TD
    RawFile["Tài liệu gốc (PDF / DOCX / PPTX)"] --> Parser["Bộ bóc tách chuyên biệt theo định dạng"]
    Parser --> Normalize["Chuẩn hóa Unicode dạng dựng sẵn (NFC)"]
    Normalize --> RawBlocks["Danh sách khối văn bản thô (ParsedBlock)"]
    
    RawBlocks --> BoundaryDetect["Nhận diện ranh giới ngữ nghĩa (Tiêu đề / Slide)"]
    BoundaryDetect --> Chunker["Bộ phân đoạn văn bản (Smart Chunker)"]
    
    Chunker --> ChunkDraft["Phân đoạn hoàn chỉnh (ChunkDraft)"]
    ChunkDraft --> GenLocator["Tạo cấu trúc định vị (Locator)"]
    ChunkDraft --> AttachHeading["Gắn tiêu đề ngữ cảnh vào nội dung"]
    
    GenLocator --> StoreDB["Lưu CSDL: Bảng chunks + chunks_fts + chunk_vectors"]
    AttachHeading --> StoreDB
```

### 2.1. Bóc tách và Chuẩn hóa văn bản
- **Chuẩn hóa Unicode NFC:** Toàn bộ chuỗi văn bản trích xuất từ mọi định dạng đều được xử lý qua hàm chuẩn hóa Unicode dạng dựng sẵn (NFC) và loại bỏ các ký tự điều khiển rác trước khi đưa vào các bước tiếp theo.
- **Bóc tách PDF:** Trích xuất các phần tử văn bản từ trang, sắp xếp thứ tự dòng theo chiều dọc (từ trên xuống) và chiều ngang (từ trái qua phải), ghép các ký tự liền kề thành dòng và nhận diện tiêu đề thông qua tỷ lệ kích thước phông chữ so với trung vị của toàn tài liệu.
- **Bóc tách DOCX:** Phân tích mã nguồn tài liệu Word sang cây cấu trúc, trích xuất văn bản từ các thẻ đoạn văn, tiêu đề và bảng biểu, đồng thời gắn nhãn chỉ số phân đoạn tăng dần.
- **Bóc tách PPTX:** Giải nén gói tệp tin, phân tích cú pháp XML để trích xuất văn bản từ các khung hình họa (shape), nhận diện tiêu đề slide và phân tách thành danh sách các đoạn văn bản.

### 2.2. Thuật toán phân đoạn thông minh (Smart Chunker)
Thuật toán phân đoạn được cấu hình với các tham số định lượng chặt chẽ:
- **Kích thước mục tiêu (`targetChars`):** 900 ký tự cho mỗi phân đoạn.
- **Kích thước tối đa (`maxChars`):** 1500 ký tự; các đoạn văn bản vượt quá ngưỡng này sẽ được chia nhỏ tại ranh giới kết thúc câu hoặc điểm ngắt từ thích hợp.
- **Kích thước tối thiểu (`minChars`):** 200 ký tự; chỉ thực hiện ngắt phân đoạn khi khối nội dung đã tích lũy đủ độ dài tối thiểu nhằm tránh sinh các phân đoạn quá ngắn gây nhiễu ngữ nghĩa.
- **Độ dài gối đầu (`overlapMaxChars`):** Tối đa 400 ký tự; khi chuyển sang phân đoạn mới, đoạn văn bản cuối cùng của phân đoạn trước sẽ được mang sang đầu phân đoạn sau (ngoại trừ trường hợp phân đoạn là tiêu đề hoặc tài liệu trình chiếu) để duy trì tính liền mạch của ngữ cảnh.
- **Bảo toàn tiêu đề (Contextual Heading):** Khi một tiêu đề mới xuất hiện, thông tin tiêu đề này được ghi nhớ và gắn kèm vào siêu dữ liệu của các phân đoạn văn bản kế tiếp trong phạm vi mục đó.

### 2.3. Cấu trúc định vị vị trí (Locator)
Mỗi phân đoạn sau khi tạo ra được gắn kèm một cấu trúc định vị hình học tương ứng với từng loại tệp:
- Đối với PDF: Lưu danh sách trang và mảng các tọa độ hộp bao hình chữ nhật chuẩn hóa (tỷ lệ 0..1 so với chiều rộng và chiều cao trang).
- Đối với DOCX: Lưu mảng các chỉ số khối văn bản (`blockIdxs`) trong tài liệu.
- Đối với PPTX: Lưu số thứ tự của slide trình chiếu chứa nội dung.

## 3. Kết quả hiện tại
- Đã hoàn tất cài đặt toàn bộ quy trình xử lý, chuẩn hóa và phân mảnh văn bản cho 3 định dạng tài liệu phổ biến.
- Các thuật toán xử lý phân đoạn, chuẩn hóa tọa độ hộp bao và tách từ đã được kiểm chứng thông qua các ca kiểm thử tự động.
- Dữ liệu phân mảnh sau khi xử lý được lưu trữ đồng bộ vào cơ sở dữ liệu nhúng, sẵn sàng cho việc lập chỉ mục từ khóa và véc-tơ.

## 4. Hạn chế
- **Phân mảnh công thức toán trong PDF:** Các công thức toán học phức tạp (như phân số nhiều tầng, ma trận, ký hiệu tích phân với cận trên và cận dưới) trong tệp PDF thường bị phân rã thành các chuỗi ký tự và ký hiệu rời rạc, làm suy giảm tính toàn vẹn ngữ nghĩa của biểu thức đại số.
- **Tài liệu quét dạng ảnh (Scanned PDF):** Hệ thống hiện tại chưa tích hợp bộ nhận dạng ký tự quang học (OCR). Khi gặp tệp PDF quét ảnh không chứa lớp văn bản, hệ thống chỉ có thể phát hiện và gắn cờ cảnh báo cần xử lý OCR mà chưa thể trích xuất nội dung để lập chỉ mục.
- **Tài liệu PDF nhiều cột báo chí/học thuật:** Việc sắp xếp tọa độ dòng đơn giản theo trục tọa độ dọc đôi khi có thể dẫn đến hiện tượng đọc ngang qua hai cột nếu khoảng cách dòng giữa hai cột có độ cao tương đồng.
- Thời gian xử lý tệp phụ thuộc vào kích thước tài liệu và mật độ trang: `[NGƯỜI LÀM ĐIỀN SỐ: Thời gian parse trung bình cho 1 file PDF 20 trang]`.
