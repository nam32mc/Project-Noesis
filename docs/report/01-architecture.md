# 01 — KIẾN TRÚC HỆ THỐNG VÀ CƠ CHẾ AN TOÀN

## 1. Mục tiêu kỹ thuật
Ứng dụng được thiết kế nhằm phục vụ nhu cầu học tập và tra cứu cục bộ trên máy tính cá nhân của người học. Để đáp ứng tính sẵn sàng cao, bảo vệ dữ liệu tài liệu cá nhân và đảm bảo trải nghiệm giao diện người dùng mượt mà, kiến trúc phần mềm phải thỏa mãn 3 yêu cầu trọng tâm:
- **Phân lập môi trường thực thi:** Tách biệt tuyệt đối giữa tầng hiển thị giao diện và tầng logic xử lý tệp nặng/truy vấn cơ sở dữ liệu.
- **An toàn và bảo mật dữ liệu:** Ngăn chặn các lỗ hổng thực thi mã từ xa, bảo vệ khóa định danh dịch vụ và kiểm soát chặt chẽ quyền đọc/ghi hệ thống tệp.
- **Giao tiếp bất đồng bộ hai chiều:** Hỗ trợ truyền dữ liệu dạng luồng (streaming) cho các phản hồi từ mô hình ngôn ngữ lớn và phát tín hiệu tiến độ thời gian thực khi lập chỉ mục tài liệu.

## 2. Cách làm & Giải pháp kiến trúc

### 2.1. Mô hình phân tách hai tiến trình
Hệ thống áp dụng mô hình phân tách hai tiến trình chuẩn trên nền tảng ứng dụng máy tính:
- **Tiến trình giao diện (Renderer Process):** Được xây dựng bằng thư viện hiển thị thành phần React, quản lý trạng thái tập trung thông qua Zustand và áp dụng giao diện CSS thuần tối giản. Tiến trình giao diện bị cô lập hoàn toàn khỏi hệ điều hành, không có quyền truy cập trực tiếp vào hệ thống tệp hay thư viện CSDL để triệt tiêu nguy cơ bảo mật.
- **Cầu nối trung gian (Preload Bridge):** Đóng vai trò là cổng kiểm soát an toàn. Cầu nối này được cấu hình với các tham số bảo vệ nghiêm ngặt: bật cô lập ngữ cảnh (`contextIsolation: true`), bật cơ chế hộp cát (`sandbox: true`) và vô hiệu hóa tích hợp môi trường Node.js (`nodeIntegration: false`).
- **Tiến trình chính (Main Process):** Chạy trên môi trường Node.js, chịu trách nhiệm thực thi các tác vụ nặng: bóc tách tệp nhị phân, giao dịch CSDL SQLite, quản lý chỉ mục véc-tơ và điều phối các lệnh gọi mô hình trí tuệ nhân tạo.

```mermaid
graph TD
    subgraph UI_Layer ["TẦNG GIAO DIỆN (Renderer Process - React)"]
        Viewers["Trình xem tài liệu (PDF / DOCX / PPTX)"]
        ChatUI["Khung hội thoại RAG & Gia sư gợi mở"]
        QuizUI["Module làm bài trắc nghiệm tự động"]
    end

    subgraph Security_Bridge ["CẦU NỐI AN TOÀN (Preload Bridge)"]
        Bridge["Danh sách kênh IPC Whitelist (Hai chiều)"]
    end

    subgraph Core_Layer ["TẦNG XỬ LÝ HỆ THỐNG (Main Process - Node.js)"]
        Parsers["Bộ bóc tách & Phân đoạn văn bản"]
        SearchEngine["Động cơ tìm kiếm lai (BM25 + Vector + RRF)"]
        AiClient["Bộ kết nối mô hình (Cục bộ LM Studio & Đám mây)"]
        EmbeddedDB[("CSDL SQLite nhúng duy nhất")]
    end

    UI_Layer <--> Bridge <--> Core_Layer
    Core_Layer --> EmbeddedDB
```

### 2.2. Cơ chế IPC Whitelist có kiểm tra kiểu tĩnh
Mọi tương tác giữa giao diện và hệ thống đều bị giới hạn trong danh sách kênh trắng (IPC Whitelist) được định nghĩa chặt chẽ:
- **Kênh gọi đồng bộ/bất đồng bộ có phản hồi (Invoke Map):** Gồm 32 kênh được kiểm soát kiểu dữ liệu đầu vào và đầu ra, bao gồm điều khiển cửa sổ, quản lý thư mục, cấu hình, lập chỉ mục và điều phối hội thoại.
- **Kênh phát sự kiện một chiều từ tiến trình chính (Event Map):** Gồm 3 kênh truyền luồng sự kiện: truyền luồng phản hồi từng từ (`chat:event`), báo cáo tiến độ chỉ mục (`index:progress`), và tiến độ đánh giá hệ thống (`eval:progress`).

### 2.3. Cơ chế mã hóa và bảo mật khóa định danh
Đối với trường hợp sử dụng dịch vụ đám mây, khóa giao diện lập trình ứng dụng (API Key) được quản lý theo nguyên tắc:
- Khóa chỉ được lưu trữ và giải mã tại tiến trình chính thông qua hệ thống bảo mật phần cứng của hệ điều hành (`safeStorage`).
- Tiến trình giao diện hoàn toàn không nắm giữ giá trị chuỗi khóa mà chỉ nhận cờ trạng thái nhị phân (`hasKey: boolean`) để điều khiển việc hiển thị các nút thao tác.
- Hệ thống tệp CSDL SQLite chỉ chứa siêu dữ liệu và không lưu khóa thô dưới dạng văn bản thuần.

## 3. Kết quả hiện tại
- Đã cài đặt hoàn chỉnh kiến trúc phân tầng an toàn với toàn bộ các kênh giao tiếp hai chiều.
- Tiến trình giao diện hoạt động độc lập với tầng phân tích tệp nhị phân.
- Đã triển khai bộ kiểm thử tự động cho toàn bộ các hàm logic thuần túy (thuật toán phân mảnh, chuẩn hóa tọa độ, hợp nhất thứ hạng RRF, tính điểm trắc nghiệm và các chỉ số đo lường): **55/55 ca kiểm thử vượt qua thành công** trong môi trường tự động hóa.

## 4. Hạn chế
- Cơ chế phân tách hai tiến trình đòi hỏi việc tuần tự hóa (serialization) dữ liệu qua cầu nối IPC đối với các tệp tài liệu nhị phân dung lượng lớn.
- Hệ thống hiện tại mới tập trung kiểm thử đơn vị cho phần logic nghiệp vụ; độ trễ truyền dữ liệu qua IPC và mức độ chiếm dụng bộ nhớ của tiến trình giao diện khi mở cùng lúc nhiều tài liệu chưa được đo lường chính thức bằng bộ chỉ số định lượng.
