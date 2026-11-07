# 02 — LƯU TRỮ DỮ LIỆU NHÚNG VÀ CƠ SỞ DỮ LIỆU

## 1. Mục tiêu kỹ thuật
Để phục vụ mục tiêu hoạt động cục bộ là chính (Local-first) mà không đòi hỏi người dùng phải cài đặt thêm các hệ quản trị CSDL máy chủ độc lập (như PostgreSQL, Chroma hay Qdrant), hệ thống lưu trữ của Noesis phải thỏa mãn:
- **Tất cả trong một tệp duy nhất (Single Embedded Database):** Toàn bộ siêu dữ liệu không gian làm việc, danh mục tệp, phân mảnh văn bản, chỉ mục tìm kiếm từ khóa và chỉ mục véc-tơ đều được đóng gói trong một tệp CSDL duy nhất.
- **Tìm kiếm lai nhúng:** Tích hợp trực tiếp khả năng tìm kiếm toàn văn (BM25) và tìm kiếm độ tương đồng véc-tơ (Cosine Distance) ngay trong môi trường nhúng.
- **Tính toàn vẹn giao dịch (ACID):** Đảm bảo việc thêm, xóa hoặc cập nhật chỉ mục tài liệu diễn ra trọn vẹn, không để lại dữ liệu rác hay trạng thái bất nhất khi có lỗi xảy ra.

## 2. Cách làm & Thiết kế Cơ sở dữ liệu

### 2.1. Cấu trúc lược đồ thực thể (Entity Relationship)
Cơ sở dữ liệu của ứng dụng được xây dựng trên nền tảng SQLite nhúng, bao gồm các bảng thực thể quan hệ và hai bảng ảo chuyên dụng cho truy xuất:

```mermaid
erDiagram
    WORKSPACES ||--o{ FILES : "chứa"
    WORKSPACES ||--o{ CHAT_SESSIONS : "sở hữu"
    WORKSPACES ||--o{ QUIZZES : "tạo ra"
    
    FILES ||--o{ CHUNKS : "phân rã thành"
    
    CHUNKS ||--|| CHUNKS_FTS : "đồng bộ qua trigger"
    CHUNKS ||--|| CHUNK_VECTORS : "liên kết khóa id"
    
    CHAT_SESSIONS ||--o{ CHAT_MESSAGES : "lưu trữ"
    
    QUIZZES ||--o{ QUIZ_QUESTIONS : "gồm các câu"
    QUIZZES ||--o{ QUIZ_ATTEMPTS : "lịch sử làm"

    WORKSPACES {
        string id PK
        string name
        string root_path
        int created_at
        int last_indexed_at
    }

    FILES {
        string id PK
        string workspace_id FK
        string rel_path
        string ext
        int size_bytes
        int mtime_ms
        string content_hash
        string status
        string error_msg
        int page_count
    }

    CHUNKS {
        int id PK
        string file_id FK
        int chunk_index
        string content
        string heading
        int page_start
        int page_end
        string label
        string locator_json
    }

    CHUNKS_FTS {
        string content
        string heading
    }

    CHUNK_VECTORS {
        int chunk_id PK
        float_array embedding
    }

    CHAT_SESSIONS {
        string id PK
        string workspace_id FK
        string title
        int created_at
        int updated_at
    }

    CHAT_MESSAGES {
        string id PK
        string session_id FK
        string role
        string content
        string sources_json
        string mode
        string image_thumb
        int created_at
    }

    QUIZZES {
        string id PK
        string workspace_id FK
        string title
        string config_json
        int created_at
    }

    QUIZ_QUESTIONS {
        string id PK
        string quiz_id FK
        int idx
        string question
        string options_json
        int correct_index
        string explanation
        int chunk_id
        string source_json
    }

    QUIZ_ATTEMPTS {
        string id PK
        string quiz_id FK
        string answers_json
        int score
        int total
        int submitted_at
    }
```

### 2.2. Bảng ảo tìm kiếm từ khóa FTS5
Hệ thống sử dụng bảng ảo FTS5 của SQLite với cấu hình chuyên biệt:
- Bảng ảo `chunks_fts` khai báo lập chỉ mục trên **cả hai trường dữ liệu: nội dung đoạn trích (`content`) và tiêu đề ngữ cảnh (`heading`)**.
- Sử dụng bộ tách từ `unicode61 remove_diacritics 0` để bảo toàn nguyên vẹn dấu tiếng Việt có dấu và các ký tự đặc biệt trong thuật ngữ toán học.
- Dữ liệu giữa bảng phân mảnh chính và bảng ảo FTS5 được tự động đồng bộ hóa thông qua hai trigger cơ sở dữ liệu: trigger sau khi chèn (`AFTER INSERT`) và trigger sau khi xóa (`AFTER DELETE`).

### 2.3. Bảng ảo véc-tơ sqlite-vec
Khả năng tìm kiếm ngữ nghĩa được hiện thực hóa thông qua phần mở rộng `sqlite-vec`:
- Bảng ảo `chunk_vectors` sử dụng cấu trúc `vec0` với độ dài véc-tơ cố định 768 chiều và áp dụng thước đo khoảng cách cosine (`distance_metric=cosine`).
- Khóa chính định danh phân mảnh trong bảng véc-tơ được ánh xạ trực tiếp từ khóa số nguyên của bảng phân mảnh chính.

## 3. Kết quả hiện tại
- Toàn bộ trạng thái của ứng dụng (thư mục, tài liệu, phân đoạn, véc-tơ, hội thoại và trắc nghiệm) được lưu trữ gọn gàng trong 1 tệp CSDL duy nhất tại thư mục dữ liệu người dùng (`noesis.db`).
- Quy trình lập chỉ mục tài liệu hoạt động theo giao dịch an toàn (ACID): trong một tệp tài liệu, việc chèn các phân mảnh văn bản và các véc-tơ nhúng tương ứng được thực thi trong cùng một giao dịch, đảm bảo dữ liệu từ khóa và véc-tơ được ghi trong cùng một giao dịch.

## 4. Hạn chế
- **Thiếu cơ chế xóa phân tầng tự động ở bảng véc-tơ:** Do bảng ảo `vec0` của tiện ích mở rộng chưa hỗ trợ ràng buộc khóa ngoại có xóa phân tầng (`ON DELETE CASCADE`), khi một tệp tài liệu bị xóa hoặc lập chỉ mục lại, hệ thống phải thực hiện câu lệnh xóa véc-tơ thủ công bằng mã điều khiển để tránh tình trạng véc-tơ mồ côi.
- Chưa có số đo thực tế về dung lượng tăng trưởng của tệp cơ sở dữ liệu và thời gian phản hồi truy vấn khi số lượng tài liệu tăng lên hàng nghìn tệp: `[NGƯỜI LÀM ĐIỀN SỐ: Kích thước tệp noesis.db sau khi index 100 trang tài liệu]`.
