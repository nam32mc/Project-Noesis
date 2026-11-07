# BÁO CÁO TIẾN ĐỘ ĐỒ ÁN 2

## Xây dựng ứng dụng Workspace hỗ trợ học tập thông minh dựa trên kỹ thuật RAG

- Sinh viên thực hiện: Trần Sơn Nam
- Mã số sinh viên: 20237370
- Lớp / Khóa: Toán Tin 03 - K68
- Giảng viên hướng dẫn: Thầy Nguyễn Huy Trường
- Mã nguồn: https://github.com/nam32mc/Project-Noesis
- Thời gian thực hiện: Học kỳ I, Năm học 2026 – 2027

---

## Tóm tắt tiến độ

Noesis là ứng dụng máy tính giúp sinh viên ôn thi từ chính tài liệu của mình (PDF, DOCX, PPTX): hỏi đáp có trích dẫn, bấm vào trích dẫn thì mở đúng trang hoặc slide và tô vàng đoạn liên quan; ngoài ra có chế độ gia sư Socratic, cắt ảnh công thức để hỏi và sinh đề trắc nghiệm.

Đến thời điểm này, phần lõi của ứng dụng đã chạy được từ đầu đến cuối: mở thư mục, xem tài liệu, lập chỉ mục, hỏi đáp, làm quiz. Điểm yếu lớn nhất là chất lượng truy xuất và hỏi đáp khi dùng model chạy cục bộ. Đo một lần trên 50 câu hỏi, tìm kiếm từ khóa BM25 đạt Hit@5 = 0,70, tìm kiếm lai đạt 0,64 và tìm kiếm vector chỉ đạt 0,30 (Mục 4.1). Nguyên nhân đang ở dạng giả thuyết, kèm các thí nghiệm kiểm chứng ở Chương 5. Ứng dụng chưa có OCR và chưa đóng gói thành bộ cài.

| Nhóm công việc | Trạng thái | Ghi chú |
|---|---|---|
| Kiến trúc, lưu trữ dữ liệu | Hoàn thành | Electron hai tiến trình, một file SQLite |
| Xem tài liệu (PDF/DOCX/PPTX) | Hoàn thành một phần | PPTX chế độ text tốt nhưng canvas còn lỗi; trích dẫn mới nhảy trang, chưa bôi vàng |
| Xử lý và chia đoạn tài liệu | Hoàn thành, còn hạn chế | Công thức trong PDF bị vỡ; chưa có OCR |
| Truy xuất thông tin | Chạy được, cần cải thiện | Vector cục bộ yếu, hybrid thấp hơn BM25 |
| Hỏi đáp RAG và chat | Chạy được, chất lượng kém | Đã nạp được file vào AI nhưng trả lời yếu, hay ảo giác |
| Tính năng học tập | Chạy được chức năng | Socratic, Quiz, Snapshot; chất lượng phụ thuộc model |
| Đóng gói, OCR | Chưa làm | |

Kiểm thử tự động: typecheck không có lỗi ở cả hai tiến trình; 55/55 unit test (16 file) đều đạt.

---

# Chương 1. Tổng quan đề tài

## 1.1. Bài toán

Sinh viên khi ôn thi thường phải đọc nhiều giáo trình PDF, tài liệu tóm tắt DOCX và slide PPTX. Các tài liệu này nhiều công thức, nhiều thuật ngữ kỹ thuật tiếng Việt lẫn tiếng Anh, và sai một chỉ số hay một dấu cũng đổi nghĩa bài toán.

Chatbot AI có thể giải thích nhanh, nhưng khi áp dụng vào việc học từ tài liệu riêng thì có ba điểm bất tiện. Mô hình có thể diễn giải sai định nghĩa hoặc biến đổi sai công thức. Câu trả lời thường không chỉ ra thông tin nằm ở trang nào, nên người học phải tự dò lại. Nhiều công cụ cần kết nối Internet và gửi tài liệu lên máy chủ bên ngoài.

## 1.2. Mục tiêu và phạm vi

Noesis hướng tới một ứng dụng chạy trên máy cá nhân, ưu tiên xử lý cục bộ. Khi dùng model cục bộ (qua LM Studio), dữ liệu không rời khỏi máy. Khi dùng dịch vụ đám mây (Gemini), ứng dụng chỉ gửi các đoạn văn bản liên quan đến câu hỏi chứ không gửi cả file. Các chức năng chính:

- Mở thư mục tài liệu, xem PDF/DOCX/PPTX ngay trong ứng dụng.
- Hỏi đáp dựa trên tài liệu, mỗi ý có mã trích dẫn bấm được.
- Gia sư Socratic: gợi ý từng bước thay vì đưa đáp án ngay.
- Cắt ảnh công thức hoặc đồ thị để hỏi mô hình.
- Sinh đề trắc nghiệm 4 lựa chọn và chấm điểm.

## 1.3. Các giải pháp hiện có

Đây là phân tích sơ bộ theo nhóm công cụ, chưa phải khảo sát người dùng.

| Tiêu chí | Trình đọc tài liệu thông thường | Chatbot trực tuyến cho tải file | Phần mềm ghi chú tri thức | Noesis |
|---|---|---|---|---|
| Hỏi đáp theo nội dung tài liệu | Không | Có | Không | Có |
| Trích dẫn bấm được tới đúng vị trí | Không | Tùy sản phẩm | Thủ công | Có |
| Công thức toán và tiếng Việt | Chỉ hiển thị | Tùy sản phẩm | Tùy plugin | Có (hiển thị bằng KaTeX) |
| Chạy cục bộ | Có | Tùy sản phẩm | Có | Có, ưu tiên cục bộ |

## 1.4. Công nghệ và môi trường thử nghiệm

- Ứng dụng: Electron, React 18, TypeScript.
- Lưu trữ và tìm kiếm: SQLite một file (better-sqlite3), tìm kiếm từ khóa FTS5 (BM25), tìm kiếm vector bằng sqlite-vec.
- Mô hình AI: LM Studio (giao diện tương thích OpenAI) cho chạy cục bộ; Google GenAI SDK cho đám mây; OpenRouter là tùy chọn dự phòng.
- Môi trường thử nghiệm: Laptop Intel Core i5-12500H, RAM 32GB DDR4, GPU NVIDIA GeForce RTX 4070 (eGPU); mô hình ngôn ngữ lớn qwen_qwen3.5-9b và mô hình nhúng text-embedding-nomic-embed-text-v1.5@f16 chạy trên phần mềm LM Studio.

---

# Chương 2. Phân tích và thiết kế hệ thống

## 2.1. Phân rã chức năng

```mermaid
graph TD
    Root["Noesis"]
    Root --> A["Quản lý tài liệu"]
    A --> A1["Mở và quét thư mục"]
    A --> A2["Xem PDF / DOCX / PPTX"]
    Root --> B["Xử lý và lập chỉ mục"]
    B --> B1["Bóc tách văn bản"]
    B --> B2["Chia đoạn"]
    B --> B3["Tạo embedding và lưu CSDL"]
    Root --> C["Hỏi đáp"]
    C --> C1["Tìm kiếm lai"]
    C --> C2["Sinh câu trả lời có trích dẫn"]
    C --> C3["Nhảy tới vị trí trích dẫn"]
    Root --> D["Học tập"]
    D --> D1["Gia sư Socratic"]
    D --> D2["Cắt ảnh công thức"]
    D --> D3["Sinh đề và chấm trắc nghiệm"]
```

## 2.2. Use case

```mermaid
flowchart LR
    U(["Sinh viên"])
    U --> UC1["Mở thư mục học tập"]
    U --> UC2["Lập chỉ mục tài liệu"]
    U --> UC3["Xem tài liệu"]
    U --> UC4["Hỏi đáp có trích dẫn"]
    U --> UC5["Bấm trích dẫn để nhảy tới vị trí"]
    U --> UC6["Học với gia sư Socratic"]
    U --> UC7["Cắt ảnh công thức để hỏi"]
    U --> UC8["Làm bài trắc nghiệm"]
    U --> UC9["Cấu hình model AI"]
```

Ba use case chính được mô tả chi tiết dưới đây.

**Hỏi đáp có trích dẫn.** Điều kiện: đã chọn thư mục và lập chỉ mục xong.
1. Sinh viên nhập câu hỏi.
2. Nếu đã có lịch sử trò chuyện, hệ thống viết lại câu hỏi thành câu độc lập.
3. Hệ thống tìm các đoạn tài liệu liên quan bằng tìm kiếm lai.
4. Hệ thống gửi các đoạn đó, gắn mã [C1]..[C5], cùng câu hỏi tới mô hình và hiển thị câu trả lời theo luồng.
5. Hệ thống chuyển mã trích dẫn thành nút bấm được.

Ngoại lệ: mất kết nối hoặc model chưa chạy thì hiện thông báo lỗi; người dùng hủy giữa chừng thì dừng luồng và giữ phần đã nhận.

**Lập chỉ mục thư mục.** Điều kiện: đã chọn thư mục.
1. Hệ thống quét đệ quy các file .pdf, .docx, .pptx và so mã băm để bỏ qua file không đổi.
2. Với mỗi file: bóc tách văn bản, chia đoạn, tạo embedding theo lô.
3. Ghi đoạn văn bản và vector vào CSDL trong một giao dịch.
4. Gửi tiến độ về giao diện.

Ngoại lệ: PDF dạng ảnh không có lớp chữ thì được gắn trạng thái cần OCR và bỏ qua; file hỏng thì ghi lỗi cho file đó và tiếp tục các file còn lại.

**Làm bài trắc nghiệm.** Điều kiện: có ít nhất một file đã lập chỉ mục.
1. Sinh viên chọn file, số câu và độ khó.
2. Hệ thống lấy mẫu các đoạn dài trên 300 ký tự, rải đều trên các file đã chọn.
3. Mô hình sinh đề dạng JSON; hệ thống kiểm tra, loại câu có đáp án trùng, xáo trộn thứ tự đáp án.
4. Sinh viên làm bài, nộp, xem điểm và giải thích kèm liên kết nguồn.

Ngoại lệ: chưa chọn file hoặc nội dung quá ngắn thì chặn từ đầu; JSON sai định dạng thì thử lại, quá số lần thử thì báo lỗi.

## 2.3. Kiến trúc tổng thể

Ứng dụng tách thành hai tiến trình Electron. Tiến trình giao diện (React) chỉ lo hiển thị và không được đọc file hay truy cập CSDL. Tiến trình chính (Node.js) làm mọi việc nặng: đọc file, phân tích tài liệu, SQLite, gọi mô hình AI. Hai bên nói chuyện qua một lớp preload chỉ cho phép một danh sách kênh cố định: 32 kênh gọi có phản hồi và 3 kênh sự kiện một chiều (`chat:event` cho luồng câu trả lời, `index:progress`, `eval:progress`). Cửa sổ bật `contextIsolation` và `sandbox`, tắt `nodeIntegration`.

```mermaid
graph LR
    subgraph R["Renderer (React)"]
        V["Trình xem tài liệu"]
        C["Chat, Quiz"]
    end
    subgraph P["Preload"]
        W["Danh sách kênh IPC"]
    end
    subgraph M["Main (Node.js)"]
        PA["Parser và chunker"]
        S["Tìm kiếm lai"]
        AI["Kết nối model: LM Studio, Gemini"]
        DB[("noesis.db")]
    end
    R <--> P <--> M
    PA --> DB
    S --> DB
```

API key của dịch vụ đám mây chỉ được lưu và giải mã ở tiến trình chính bằng `safeStorage` của hệ điều hành. Giao diện chỉ biết cờ `hasKey` (đã có khóa hay chưa), không bao giờ nhận chuỗi khóa.

## 2.4. Thiết kế cơ sở dữ liệu

Toàn bộ dữ liệu nằm trong một file `noesis.db`: thư mục, file, đoạn văn bản, chỉ mục từ khóa, vector, hội thoại và bài quiz.

```mermaid
erDiagram
    WORKSPACES ||--o{ FILES : chứa
    WORKSPACES ||--o{ CHAT_SESSIONS : có
    WORKSPACES ||--o{ QUIZZES : có
    FILES ||--o{ CHUNKS : chia_thành
    CHUNKS ||--|| CHUNKS_FTS : đồng_bộ_trigger
    CHUNKS ||--|| CHUNK_VECTORS : cùng_id
    CHAT_SESSIONS ||--o{ CHAT_MESSAGES : gồm
    QUIZZES ||--o{ QUIZ_QUESTIONS : gồm
    QUIZZES ||--o{ QUIZ_ATTEMPTS : lượt_làm

    FILES {
        string id PK
        string rel_path
        string content_hash
        string status
    }
    CHUNKS {
        int id PK
        string file_id FK
        string content
        string heading
        int page_start
        string locator_json
    }
    CHUNK_VECTORS {
        int chunk_id PK
        float768 embedding
    }
```

Bảng `chunks_fts` (FTS5) đánh chỉ mục cả `content` lẫn `heading`, dùng bộ tách từ `unicode61 remove_diacritics 0` để giữ dấu tiếng Việt, và được đồng bộ bằng trigger khi chèn hoặc xóa. Bảng `chunk_vectors` (sqlite-vec, `vec0`) lưu vector 768 chiều, khoảng cách cosine. Khi lập chỉ mục lại một file, các đoạn mới và vector mới được ghi trong cùng một giao dịch. Vì `vec0` không có xóa dây chuyền, vector cũ phải được xóa thủ công bằng câu lệnh riêng.

## 2.5. Thiết kế xử lý tài liệu

```mermaid
flowchart LR
    F["PDF / DOCX / PPTX"] --> P["Parser"] --> N["Chuẩn hóa NFC"] --> C["Chunker"] --> E["Embedding theo lô"] --> D[("noesis.db")]
```

- Parser: PDF lấy từng dòng chữ kèm tọa độ và nhận tiêu đề theo cỡ chữ so với trung vị; DOCX lấy đoạn, tiêu đề, bảng và đánh số khối; PPTX giải nén gói và đọc XML của từng slide. Mọi văn bản đều chuẩn hóa Unicode NFC trước khi lưu.
- Chunker: đoạn mục tiêu 900 ký tự, tối đa 1500, tối thiểu 200, gối đầu tối đa 400 ký tự (không gối ở tiêu đề và slide). Mỗi đoạn mang theo tiêu đề của mục chứa nó; tiêu đề này cũng được ghép vào đầu nội dung khi tính embedding.
- Locator: với PDF là danh sách trang và các hình chữ nhật chuẩn hóa về khoảng 0 đến 1; với DOCX là chỉ số các khối; với PPTX là số thứ tự slide. Locator dùng để tô vàng đúng vị trí khi bấm trích dẫn.

## 2.6. Thiết kế truy xuất và sinh câu trả lời

Truy xuất gồm các bước:
1. BM25 trên FTS5 lấy 20 đoạn đầu.
2. Vector lấy 100 vector gần nhất, lọc theo thư mục đang mở, giữ 20 đoạn đầu.
3. Gộp hai danh sách bằng Reciprocal Rank Fusion (RRF) với k = 60, giữ 12 đoạn.
4. Tùy chọn: cho mô hình xếp hạng lại 12 đoạn (mặc định tắt).
5. Lấy 5 đoạn đầu đưa vào lời nhắc.

RRF chỉ dùng thứ hạng nên không cần chuẩn hóa điểm của hai phương pháp có thang đo khác nhau.

Sinh câu trả lời:

```mermaid
sequenceDiagram
    actor U as Sinh viên
    participant UI as Giao diện
    participant R as Điều phối RAG
    participant S as Tìm kiếm lai
    participant L as Mô hình AI
    U->>UI: Nhập câu hỏi
    UI->>R: Câu hỏi và lịch sử
    opt Có lịch sử
        R->>L: Viết lại thành câu hỏi độc lập
    end
    R->>S: Truy xuất 5 đoạn
    S-->>R: Các đoạn gắn mã C1..C5
    R->>L: Lời nhắc hệ thống, ngữ cảnh, lịch sử, câu hỏi
    L-->>UI: Phát từng đoạn chữ (streaming)
    R->>R: Kiểm tra mã trích dẫn, lưu lịch sử
```

Trích dẫn theo mã đoạn: mô hình chỉ được viết [C1]..[C5]; hệ thống tự đối chiếu mã với file, trang và vị trí đã lưu. Cách này hạn chế việc mô hình tự bịa số trang hoặc tên file, nhưng không đảm bảo mô hình gắn mã đúng đoạn. Có hai bộ lời nhắc: chế độ nghiêm ngặt (chỉ trả lời theo tài liệu) và chế độ chat tổng quát, là mặc định hiện nay, trong đó mô hình ưu tiên tài liệu khi liên quan và trả lời tự nhiên khi không liên quan hoặc chưa có tài liệu.

---

# Chương 3. Kết quả thực hiện

## 3.1. Giao diện và trình xem tài liệu

Giao diện gồm cây thư mục bên trái, vùng xem tài liệu nhiều tab ở giữa, khung chat, gia sư và quiz bên phải.

![Giao diện tổng thể ứng dụng](images/GiaoDienApp.png)

Tình trạng thực tế ở từng định dạng tài liệu:
- **PDF:** Vẽ bằng canvas kết hợp lớp văn bản. Về cơ chế trích dẫn, hiện tại khi người dùng bấm vào mã trích dẫn thì hệ thống mới chỉ điều hướng chuyển tới đúng trang tài liệu, **chưa bôi vàng (highlight) được đoạn văn bản trích dẫn** do thuật toán tính toán và ánh xạ tọa độ hộp bao (bounding box) chưa hoàn thiện.

![Điều hướng nhảy tới trang trích dẫn tài liệu](images/TrichDan.png)

- **DOCX:** Chuyển sang HTML có đánh dấu khối. Khi bấm trích dẫn, trình xem tự động cuộn tới khối văn bản tương ứng và áp dụng hiệu ứng viền màu.

![Trình xem DOCX cuộn tới khối được trích dẫn](images/Docx.png)

- **PPTX:** Đã xây dựng hai chế độ hiển thị: chế độ văn bản thuần (text mode) đọc trực tiếp từ XML hoạt động ổn định và hiển thị nội dung slide rõ ràng; tuy nhiên **chế độ đồ họa canvas vẫn còn lỗi (bug) chưa khắc phục được** (vỡ bố cục, lệch vị trí chữ khi dựng hình slide).

![Trình xem bài giảng PPTX ở chế độ văn bản thuần](images/PPTXtext.png)

## 3.2. Xử lý và chia đoạn tài liệu

Quy trình ở Mục 2.5 đã được cài đặt cho cả ba định dạng, các hàm chia đoạn, chuẩn hóa tọa độ và tách từ có unit test. Hạn chế đã biết:

- Công thức nhiều tầng (phân số, ma trận, tích phân có cận) trong PDF thường bị tách thành chuỗi ký hiệu rời rạc.
- PDF dạng ảnh chưa có lớp chữ chỉ được gắn cờ cần OCR, chưa trích được nội dung.
- PDF nhiều cột có thể bị đọc ngang qua hai cột vì dòng được sắp theo tọa độ dọc.
- Thời gian parse: [NGƯỜI LÀM ĐIỀN SỐ: thời gian parse trung bình cho 1 file PDF 20 trang].

## 3.3. Truy xuất và hỏi đáp

Tìm kiếm lai, rerank tùy chọn, viết lại câu hỏi, truyền luồng câu trả lời và chuẩn hóa trích dẫn đã chạy được thành một chuỗi liên tục. Số đo của phần truy xuất ở Mục 4.1. Chất lượng câu trả lời chưa được đo bằng công cụ: ứng dụng đã có bộ đo bằng mô hình thẩm định nhưng chưa chạy lần nào, nên các nhận xét về câu trả lời chỉ dựa trên quan sát khi dùng.

## 3.4. Tính năng học tập

- **Gia sư Socratic:** Dùng chung ngữ cảnh truy xuất nhưng đổi lời nhắc để mỗi lượt chỉ đặt một câu gợi mở, một gợi ý nhỏ hoặc xác nhận phần làm đúng. Tuy nhiên, khi thử nghiệm thực tế với mô hình cục bộ, mô hình thường hiểu sai chỉ dẫn, trả lời thẳng đáp án hoặc phản hồi chưa đúng trọng tâm bài toán (xem ảnh minh họa lỗi phản hồi).

![Thử nghiệm hội thoại với gia sư Socratic khi gặp lỗi phản hồi](images/Socraticbug.png)

- **Sinh đề trắc nghiệm:** Mô hình sinh đề dạng JSON gồm câu hỏi, 4 lựa chọn, đáp án đúng và giải thích. Ứng dụng đã hoàn thiện giao diện làm bài, chấm điểm tự động và hiển thị kết quả kèm giải thích nguồn.

![Giao diện làm bài trắc nghiệm](images/Quiz.png)

![Màn hình kết quả làm bài trắc nghiệm và giải thích](images/QuizResult.png)

- **Cắt ảnh công thức (Snapshot):** Kéo chuột chọn vùng trên trang PDF, ảnh được cắt từ canvas và thu nhỏ tối đa 1600 điểm ảnh, rồi gửi kèm một trong ba tác vụ nhanh: giải thích, chuyển sang LaTeX, hoặc sinh câu hỏi.

![Chọn vùng công thức toán học và bảng tác vụ nhanh](images/ScreenshotAsk.png)

Các tính năng này mới được thử chức năng trên bộ tài liệu mẫu, chưa đánh giá trên người dùng thật. Snapshot với model cục bộ chỉ chạy nếu model nạp trong LM Studio hỗ trợ ảnh.

## 3.5. Kiểm thử tự động

Có 55 unit test (16 file) cho phần logic thuần: chia đoạn, chuẩn hóa tọa độ, RRF, kiểm tra JSON quiz, các độ đo đánh giá. Typecheck không có lỗi. Chưa có kiểm thử giao diện và chưa đo hiệu năng.

---

# Chương 4. Đánh giá và vấn đề tồn tại

## 4.1. Thí nghiệm truy xuất

Điều kiện: đo một lần vào ngày 25/10/2026, chưa lặp lại. Chỉ đo phần truy xuất (không chạy mô hình sinh câu trả lời), rerank tắt, 50 câu hỏi. Embedding là `text-embedding-nomic-embed-text-v1.5@f16`, 768 chiều, chạy trong LM Studio. Mỗi câu có một đoạn tài liệu chuẩn; Hit@k là tỷ lệ câu mà đoạn chuẩn nằm trong k kết quả đầu, MRR là trung bình nghịch đảo thứ hạng của đoạn chuẩn đầu tiên. Danh sách đánh giá là 12 đoạn sau khi gộp.

| Cấu hình | Hit@1 | Hit@3 | Hit@5 | MRR |
|---|---|---|---|---|
| BM25 (FTS5) | 0,360 | 0,560 | 0,700 | 0,505 |
| Hybrid (RRF, k = 60) | 0,260 | 0,420 | 0,640 | 0,401 |
| Vector (nomic, 768 chiều) | 0,180 | 0,220 | 0,300 | 0,232 |

Theo loại câu hỏi (25 câu sự thật, 15 câu suy luận, 10 câu nhiều bước), Hit@5 và MRR:

| Cấu hình | Sự thật | Suy luận | Nhiều bước |
|---|---|---|---|
| BM25 | 0,680 / 0,426 | 0,667 / 0,624 | 0,800 / 0,523 |
| Hybrid | 0,600 / 0,360 | 0,600 / 0,390 | 0,800 / 0,523 |
| Vector | 0,240 / 0,201 | 0,200 / 0,165 | 0,600 / 0,412 |

Nhận xét: BM25 cao nhất ở tổng thể và không thua hybrid ở nhóm nào; hybrid thấp hơn BM25 chủ yếu ở nhóm sự thật và suy luận; vector yếu rõ nhất ở hai nhóm này.

Hạn chế của phép đo:
- Bộ câu hỏi chỉ dựa trên 6 file thuộc hai chủ đề: động lực học robot (5 PDF) và lập trình hướng đối tượng (1 PPTX). Kết quả chưa nói được gì về các môn khác.
- Cách tạo bộ câu hỏi: [NGƯỜI LÀM ĐIỀN: golden set do ai tạo và bằng cách nào].
- Qua xem 5 câu mẫu (f013, f024, r001, r006, m001), nhiều câu chứa thuật ngữ nguyên văn như "Christoffel", "Lyapunov", "Denavit-Hartenberg". Đây có thể là lý do BM25 đạt kết quả cao, nhưng mới là quan sát trên 5 câu, chưa kiểm chứng trên cả 50 câu.

## 4.2. Các vấn đề về chất lượng truy xuất

Các nguyên nhân dưới đây đều là giả thuyết, chưa kiểm chứng.

1. Vector cục bộ yếu (Hit@5 = 0,30). Model nomic-embed-text-v1.5 được huấn luyện chủ yếu trên tiếng Anh, và ứng dụng hiện gửi văn bản không kèm tiền tố nhiệm vụ (`search_query:` khi truy vấn, `search_document:` khi lập chỉ mục) mà model này khuyến nghị.
2. Hybrid thấp hơn BM25 (0,64 so với 0,70). RRF với k cố định cho hai danh sách trọng số ngang nhau, nên danh sách vector chất lượng thấp có thể đẩy lùi đoạn mà BM25 đã xếp đúng.
3. Công thức bị vỡ khi bóc tách từ PDF nên embedding không còn biểu diễn được ý nghĩa đầy đủ của biểu thức.
4. Chưa có ngưỡng điểm: hệ thống luôn lấy đủ 5 đoạn dù điểm liên quan thấp, nên có thể đưa đoạn không liên quan vào ngữ cảnh.

## 4.3. Các vấn đề về hỏi đáp với model cục bộ

Khi dùng model cục bộ nhỏ, câu trả lời và chat chưa đạt yêu cầu. Phần dưới là các điểm trong thiết kế hiện tại có thể góp phần, chưa được kiểm chứng riêng lẻ.

1. Việc dùng hay bỏ qua tài liệu đang giao hoàn toàn cho model quyết định, không có ngưỡng điểm ở phía code. Model dưới 10 tỷ tham số có thể kém trong việc phán đoán này (giả thuyết, chưa kiểm chứng).
2. Ứng dụng không đếm độ dài lời nhắc. Độ dài ngữ cảnh do LM Studio quyết định lúc nạp model: [NGƯỜI LÀM ĐIỀN SỐ: context length đặt trong LM Studio]. Nếu lời nhắc (5 đoạn, lịch sử, hướng dẫn hệ thống) vượt giới hạn này thì có thể bị cắt hoặc báo lỗi.
3. Bước viết lại câu hỏi chỉ kiểm tra độ dài dưới 400 ký tự. Nếu model trả lời luôn thay vì viết lại, nội dung đó sẽ bị dùng làm câu truy vấn và có thể làm sai kết quả truy xuất.
4. Độ trễ: quan sát thấy 8 đến 16 giây trước khi xuất hiện ký tự đầu ở model có chế độ suy luận, và khoảng 20 đến 25 giây cho mỗi câu khi sinh đề trắc nghiệm (quan sát, chưa đo chính thức).
5. Tỷ lệ đề trắc nghiệm có JSON hợp lệ ngay lần đầu: [NGƯỜI LÀM ĐIỀN SỐ: tỷ lệ câu hợp lệ không cần thử lại].

Ví dụ lỗi thực tế:
- [VÍ DỤ LỖI THẬT 1: câu hỏi → các đoạn lấy được → câu trả lời sai của model local]
- [VÍ DỤ LỖI THẬT 2: câu hỏi → các đoạn lấy được → câu trả lời sai hoặc trích dẫn sai]

## 4.4. Các hạn chế kỹ thuật thực tế cần khắc phục

- **Cơ chế bôi vàng trích dẫn chưa hoàn thiện:** Khi bấm vào mã nguồn, hệ thống mới chỉ lật trang tới đúng số trang tài liệu, chưa thể vẽ khung bôi vàng (highlight) lên đúng vùng văn bản trích dẫn.
- **Trình xem bài giảng PPTX còn lỗi canvas:** Chế độ dựng đồ họa canvas cho PPTX vẫn gặp lỗi lệch bố cục và phông chữ; hệ thống hiện tại đang phải dùng chế độ đọc văn bản thuần (text mode) làm giải pháp tạm thời.
- **Chất lượng sinh của mô hình AI cục bộ yếu:** Dù đã kết nối thành công với LM Studio và nạp tài liệu vào ngữ cảnh, mô hình ngôn ngữ lớn cục bộ (`qwen_qwen3.5-9b`) sinh câu trả lời kém, hay bị ảo giác, suy luận sai lệch và khó tuân thủ đúng phương pháp gợi mở Socratic.
- **Chưa đo lường chính thức hiệu năng:** Chưa đo dung lượng file CSDL và thời gian truy vấn khi tăng số tài liệu (`[NGƯỜI LÀM ĐIỀN SỐ: kích thước noesis.db sau khi lập chỉ mục 100 trang]`), cũng như độ trễ truyền dữ liệu IPC khi mở nhiều tài liệu dung lượng lớn.

---

# Chương 5. Kế hoạch tiếp theo

Dựa trên các hạn chế thực tế đã phát hiện trong quá trình thử nghiệm, các công việc trọng tâm tiếp theo bao gồm:

1. **Khắc phục lỗi hiển thị PPTX:** Sửa lỗi dựng hình canvas cho các slide bài giảng PPTX để hiển thị chuẩn xác đồ họa, hình khối và bố cục song song với chế độ văn bản thuần.
2. **Hoàn thiện thuật toán bôi vàng trích dẫn:** Hoàn thiện việc ánh xạ tọa độ hộp bao (bounding box) từ văn bản PDF lên lớp phủ canvas, đảm bảo khi bấm mã trích dẫn sẽ bôi vàng đúng đoạn văn bản thay vì chỉ mới nhảy trang.
3. **Nâng cao chất lượng RAG và câu trả lời AI:**
   - Tinh chỉnh lời nhắc (prompt engineering) để khống chế hiện tượng ảo giác và ép mô hình cục bộ tuân thủ quy tắc gợi mở Socratic.
   - Thử nghiệm bổ sung tiền tố nhiệm vụ cho `nomic-embed-text` hoặc đổi sang mô hình nhúng véc-tơ đa ngữ để nâng cao chất lượng tìm kiếm vector.
   - Bổ sung ngưỡng lọc điểm tương đồng để loại bỏ các phân đoạn rác trước khi gửi sang mô hình AI.
4. **Đóng gói và triển khai:** Tích hợp tính năng OCR cho tài liệu scan dạng ảnh, đóng gói ứng dụng thành bộ cài đặt hoàn chỉnh cho Windows.

Kế hoạch thời gian: Dự kiến hoàn thiện các hạng mục trên trong 3–4 tuần (hoàn thành trước giữa tháng 12/2026).

---

# Phụ lục A. Các file mã nguồn chính

| Nội dung | File |
|---|---|
| Cấu hình cửa sổ, bảo mật | `src/main/window.ts`, `src/preload/index.ts` |
| Danh sách kênh IPC | `src/shared/ipc.ts` |
| Lưu API key | `src/main/ai/key-store.ts` |
| Lược đồ CSDL, FTS5, vec0 | `src/main/db/migrations.ts` |
| Parser PDF, DOCX, PPTX | `src/main/parsers/` |
| Chunker, hằng số chia đoạn | `src/main/core/chunker.ts`, `src/shared/constants.ts` |
| Tìm kiếm lai, RRF, rerank | `src/main/retrieval/`, `src/main/core/rrf.ts`, `src/main/ai/rerank.ts` |
| Quy trình RAG, trích dẫn, lời nhắc | `src/main/rag/rag-pipeline.ts`, `src/main/core/citations.ts`, `src/main/ai/prompts.ts` |
| Viết lại câu hỏi | `src/main/ai/condense.ts` |
| Quiz | `src/main/quiz/quiz-generator.ts`, `src/main/core/quiz-validate.ts` |
| Snapshot | `src/main/ipc/snapshot.ts` |
| Đánh giá truy xuất | `src/main/eval/run-eval.ts`, `src/main/core/eval-metrics.ts` |
| Kết quả đo ngày 25/10/2026 | `docs/results/` |

# Phụ lục B. Danh mục ảnh chụp thực tế trong báo cáo

| Hình | Tệp ảnh | Nội dung minh họa | Vị trí chèn |
|---|---|---|---|
| 1 | `images/GiaoDienApp.png` | Giao diện tổng thể ứng dụng (cây thư mục, tài liệu, khung chat) | Mục 3.1 |
| 2 | `images/TrichDan.png` | Điều hướng chuyển đến đúng trang chứa nguồn trích dẫn | Mục 3.1 |
| 3 | `images/Docx.png` | Trình xem DOCX tự động cuộn tới khối văn bản trích dẫn | Mục 3.1 |
| 4 | `images/PPTXtext.png` | Trình xem bài giảng PPTX ở chế độ đọc văn bản thuần | Mục 3.1 |
| 5 | `images/Socraticbug.png` | Thử nghiệm đối thoại Socratic khi mô hình cục bộ trả lời lỗi | Mục 3.4 |
| 6 | `images/Quiz.png` | Giao diện làm bài thi trắc nghiệm | Mục 3.4 |
| 7 | `images/QuizResult.png` | Màn hình kết quả làm bài trắc nghiệm và lời giải thích | Mục 3.4 |
| 8 | `images/ScreenshotAsk.png` | Cắt ảnh công thức toán học và bảng 3 tác vụ nhanh | Mục 3.4 |
