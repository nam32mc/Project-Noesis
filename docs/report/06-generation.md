# 06 — SINH CÂU TRẢ LỜI RAG VÀ HỘI THOẠI TRỢ LÝ

## 1. Mục tiêu kỹ thuật
Tầng sinh câu trả lời đóng vai trò tổng hợp các đoạn tài liệu tìm được thành lời giải thích hoàn chỉnh, chính xác và có căn cứ rõ ràng cho người học. Hệ thống hội thoại đặt ra 4 mục tiêu:
- **Hạn chế việc mô hình tự viết số trang:** Ngăn chặn việc mô hình tự bịa số trang, số slide hay tên tệp không có thật trong tài liệu.
- **Duy trì ngữ cảnh đa lượt hội thoại:** Tự động nhận diện và viết lại các câu hỏi phụ thuộc ngữ cảnh lịch sử trước khi thực hiện truy xuất tài liệu.
- **Trải nghiệm đàm thoại tự nhiên:** Trả lời linh hoạt cả các câu hỏi chuyên sâu về tài liệu lẫn các câu hỏi trao đổi kiến thức chung.
- **Hiển thị trực tiếp công thức toán:** Sinh định dạng công thức LaTeX để giao diện hiển thị trực quan các biểu thức đại số.

## 2. Cách làm & Quy trình sinh phản hồi

```mermaid
sequenceDiagram
    autonumber
    actor User as Sinh viên
    participant UI as Giao diện React
    participant RAG as Điều phối RAG
    participant LLM as Mô hình AI (Local/Cloud)
    participant Search as Động cơ Tìm kiếm lai

    User->>UI: Nhập câu hỏi
    UI->>RAG: Gửi yêu cầu kèm lịch sử hội thoại
    alt Có lịch sử trò chuyện
        RAG->>LLM: Viết lại thành câu hỏi độc lập (Condense)
        LLM-->>RAG: Câu hỏi độc lập ngữ cảnh
    end
    RAG->>Search: Truy xuất 5 phân đoạn hàng đầu
    Search-->>RAG: Danh sách phân đoạn kèm mã [C1]..[C5]
    RAG->>UI: Phát sự kiện danh sách nguồn ban đầu
    RAG->>LLM: Gửi lời nhắc hệ thống + Khối ngữ cảnh + Lịch sử + Câu hỏi
    loop Truyền luồng phản hồi (Streaming)
        LLM-->>RAG: Từng đoạn ký tự văn bản
        RAG-->>UI: Cập nhật luồng chữ trên màn hình
    end
    RAG->>RAG: Chuẩn hóa trích dẫn & Kiểm tra mã nguồn thực tế
    alt Câu trả lời không trích dẫn mã nào
        RAG->>UI: Phát cập nhật danh sách nguồn rỗng
    end
    RAG->>UI: Hoàn tất phản hồi & Lưu lịch sử CSDL
```

### 2.1. Cơ chế trích dẫn theo mã định danh phân đoạn (Chunk-ID Citation)
Để giải quyết bài toán mô hình tự bịa nguồn gốc, Noesis áp dụng nguyên tắc quản lý trích dẫn chặt chẽ:
- Khi đưa tài liệu vào ngữ cảnh, hệ thống đánh nhãn cố định từng phân đoạn từ `[C1]` đến `[C5]`. Lời nhắc quy định nghiêm ngặt: mô hình chỉ được phép gắn mã `[C1]`, `[C2]`... ngay sau ý lấy từ tài liệu và tuyệt đối không được tự viết số trang hay tên tệp.
- Tại tầng điều phối, hệ thống tự động đối chiếu các mã trích dẫn với siêu dữ liệu hình học đã lưu trong cơ sở dữ liệu để chuyển thành các chip trích dẫn có thể nhấp chuột trên giao diện.

### 2.2. Hai chế độ chỉ dẫn hệ thống (Prompt)
Hệ thống thiết kế 2 bộ chỉ dẫn hệ thống:
1. **Chế độ nghiêm ngặt (Strict Prompt):** Yêu cầu mô hình chỉ được trả lời dựa trên các đoạn tài liệu được cung cấp; nếu tài liệu không đề cập thì bắt buộc phải tuyên bố không tìm thấy.
2. **Chế độ trợ lý tổng quát (Chat Prompt - Mặc định hiện tại):** Hoạt động tương tự một trợ lý lập trình/học tập thông minh: nếu câu hỏi liên quan đến tài liệu thì ưu tiên trả lời theo tài liệu kèm mã nguồn; nếu người học chào hỏi, trao đổi kiến thức chung ngoài tài liệu hoặc chưa có tài liệu nào, mô hình sẽ trả lời tự nhiên mà không bị ép buộc phải từ chối.

## 3. Kết quả hiện tại
- Đã cài đặt hoàn chỉnh pipeline xử lý từ viết lại câu hỏi, truy xuất lai, truyền luồng văn bản tới chuẩn hóa trích dẫn.
- Tính năng nhảy trích dẫn từ câu trả lời về đúng vị trí tài liệu đã được tích hợp trên giao diện người dùng.

## 4. Hạn chế và Vấn đề đã Xác định

### 4.1. Đánh giá chất lượng sinh
- **Chưa đo lường chính thức chất lượng sinh:** Hiện tại hệ thống **chưa chạy đánh giá định lượng chất lượng sinh (chưa chạy đánh giá bằng mô hình thẩm định - LLM-judge)** để đo các chỉ số độ trung thực (faithfulness), độ liên quan của câu trả lời (answer relevancy) và độ chính xác ngữ cảnh. Các nhận định hiện tại hoàn toàn dựa trên quan sát thực tế trong quá trình thử nghiệm.

### 4.2. Các hạn chế kỹ thuật đối với mô hình cục bộ
1. **Không có ngưỡng điểm lọc tài liệu (Score Threshold):** Pipeline hiện tại gửi toàn bộ 5 phân đoạn tìm được vào lời nhắc và phó mặc cho mô hình tự quyết định độ liên quan. Các mô hình cục bộ nhỏ (<10 tỷ tham số) thường có năng lực phân biệt ngữ cảnh yếu (giả thuyết, chưa kiểm chứng), dẫn đến việc cố gắng gán ghép các đoạn tài liệu không liên quan vào câu trả lời.
2. **Không kiểm soát độ dài và số lượng từ của lời nhắc:** Ứng dụng hiện tại không đếm trước số lượng từ hoặc token của lời nhắc trước khi gửi sang phần mềm phục vụ cục bộ. Kích thước cửa sổ ngữ cảnh hoàn toàn phụ thuộc vào thông số nạp mô hình trên phần mềm LM Studio: `[NGƯỜI LÀM ĐIỀN SỐ: context length đặt trong LM Studio]`. Nếu tổng độ dài lời nhắc (lịch sử + ngữ cảnh) vượt ngưỡng này, phần mềm sẽ tự ngắt cụt nội dung hoặc báo lỗi.
3. **Thiếu kiểm tra ngữ nghĩa ở bước viết lại câu hỏi (Condense):** Bước viết lại câu hỏi chỉ kiểm tra độ dài văn bản dưới 400 ký tự. Nếu mô hình cục bộ hiểu nhầm chỉ thị và trả lời trực tiếp câu hỏi thay vì viết lại câu hỏi độc lập, đoạn trả lời này sẽ bị đưa vào động cơ tìm kiếm, có thể làm sai lệch kết quả truy xuất tài liệu tiếp theo.

### 4.3. Các trường hợp lỗi thực tế cần bổ sung
Trong quá trình vận hành thực tế với mô hình ngôn ngữ nhỏ chạy cục bộ, hệ thống ghi nhận các hiện tượng suy luận sai lệch cần được minh họa cụ thể:
- `[VÍ DỤ LỖI THẬT 1: câu hỏi → chunk lấy được → câu trả lời model local bị ảo giác]`.
- `[VÍ DỤ LỖI THẬT 2: câu hỏi → chunk lấy được → câu trả lời model local trích dẫn sai]`.
