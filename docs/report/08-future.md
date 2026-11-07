# 08 — HƯỚNG PHÁT TRIỂN VÀ KẾ HOẠCH HOÀN THIỆN

## 1. Mục tiêu giai đoạn hoàn thiện
Dựa trên các kết quả đo đạc thực nghiệm và các vấn đề kỹ thuật đã xác định trong các phần trước, giai đoạn tiếp theo của dự án tập trung vào việc nâng cao chất lượng truy xuất ngữ nghĩa, tối ưu hóa trải nghiệm tương tác với mô hình cục bộ và hoàn thiện sản phẩm để có thể triển khai thực tế tới sinh viên.

## 2. Các hướng cải tiến kỹ thuật trọng tâm

```mermaid
flowchart LR
    subgraph S1 ["1. Tối ưu Động cơ Truy xuất"]
        E1["Bổ sung tiền tố nhiệm vụ / Đổi mô hình nhúng đa ngữ"]
        E2["Hợp nhất thích ứng có trọng số thay cho RRF cố định"]
        E3["Cài đặt ngưỡng điểm tối thiểu lọc phân đoạn rác"]
    end

    subgraph S2 ["2. Nâng cao Chất lượng Hội thoại"]
        C1["Tích hợp phân đoạn tab tài liệu đang mở"]
        C2["Kiểm tra ngữ nghĩa bước viết lại câu hỏi"]
        C3["Đánh giá đối chứng định lượng Cục bộ vs Đám mây"]
    end

    subgraph S3 ["3. Hoàn thiện Ứng dụng Desktop"]
        P1["Tích hợp bộ nhận dạng ký tự quang học OCR"]
        P2["Đóng gói bộ cài đặt độc lập trên máy sạch"]
    end

    S1 --> S2 --> S3
```

### 2.1. Cải thiện chất lượng Động cơ Tìm kiếm lai
1. **Thử nghiệm tối ưu hóa mô hình nhúng véc-tơ:**
   - Tiến hành thí nghiệm bổ sung cặp tiền tố chỉ định nhiệm vụ (`search_query:` đối với câu truy vấn và `search_document:` đối với phân đoạn nội dung) cho mô hình nhúng cục bộ hiện tại để đánh giá mức độ cải thiện chỉ số Hit@k.
   - Thử nghiệm tích hợp mô hình nhúng véc-tơ đa ngữ (Multilingual Embedding) hỗ trợ tiếng Việt chuyên sâu để khắc phục khoảng cách ngôn ngữ kỹ thuật.
2. **Cơ chế hợp nhất thứ hạng có trọng số thích ứng:**
   - Thay thế giải thuật RRF cào bằng trọng số bằng giải thuật có trọng số linh hoạt (ví dụ: ưu tiên trọng số cho BM25 khi câu hỏi chứa nhiều từ khóa định danh và tăng trọng số véc-tơ khi câu hỏi mang tính khái quát).
   - Thiết lập bộ lọc ngưỡng điểm tối thiểu (Score Threshold) để loại bỏ các phân đoạn có độ tương quan thấp trước khi đưa vào lời nhắc hội thoại, giảm thiểu hiện tượng ảo giác thông tin.

### 2.2. Nâng cao trải nghiệm tương tác và độ tin cậy
1. **Tích hợp ngữ cảnh tài liệu đang mở (Active Tab Context):**
   - Đưa thông tin về tệp tài liệu và trang người học đang đọc trực tiếp vào đầu lời nhắc hội thoại, cho phép người học hỏi nhanh các nội dung trên màn hình ("trang này nói gì", "giải thích công thức ở slide hiện tại") mà không cần truy xuất toàn diện qua toàn bộ thư mục.
2. **Bảo vệ ngữ nghĩa bước viết lại câu hỏi (Condense Gate):**
   - Bổ sung bộ lọc kiểm tra cú pháp và định dạng để đảm bảo mô hình cục bộ chỉ sinh ra một câu hỏi độc lập duy nhất; tự động hủy bỏ kết quả nếu mô hình trả lời trực tiếp nội dung câu hỏi.
3. **Thực hiện đánh giá đối chứng định lượng toàn diện (Benchmark):**
   - Chạy bộ công cụ kiểm thử tự động trên cả hai môi trường: mô hình cục bộ và mô hình đám mây, tiến hành đo lường đầy đủ cả 4 chỉ số sinh (độ trung thực, độ liên quan, độ chính xác ngữ cảnh và độ bao phủ) bằng mô hình thẩm định độc lập.

### 2.3. Hoàn thiện tính năng sản phẩm và Đóng gói
1. **Tích hợp nhận dạng ký tự quang học (OCR):**
   - Tích hợp thư viện xử lý ảnh và bóc tách ký tự để tự động chuyển đổi các trang PDF quét ảnh thành các khối văn bản có tọa độ, cho phép lập chỉ mục và tìm kiếm trên các tài liệu giáo trình cũ.
2. **Đóng gói bộ cài đặt người dùng cuối:**
   - Cấu hình và tạo gói cài đặt phần mềm hoàn chỉnh cho hệ điều hành máy tính cá nhân, kiểm thử quy trình cài đặt và thực thi trên máy tính sạch không cài đặt sẵn môi trường lập trình.

## 3. Kế hoạch triển khai dự kiến
`[NGƯỜI LÀM ĐIỀN: Kế hoạch phân bổ thời gian thực hiện chi tiết cho các đầu việc hoàn thiện trên]`.
