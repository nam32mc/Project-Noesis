# BÁO CÁO TIẾN ĐỘ ĐỒ ÁN
## NGHIÊN CỨU VÀ XÂY DỰNG KHÔNG GIAN HỌC TẬP THÔNG MINH TÍCH HỢP RAG VÀ GIA SƯ ẢO (PROJECT NOESIS)

---

* **Sinh viên thực hiện:** [Họ và tên sinh viên]  
* **Mã số sinh viên:** [MSSV]  
* **Lớp / Khóa:** [Tên lớp, Khóa học]  
* **Giảng viên hướng dẫn:** [Họ và tên Giảng viên hướng dẫn]  
* **Mã nguồn dự án (Repository):** `https://github.com/[username]/project-noesis`  
* **Thời gian thực hiện:** [Thời gian thực hiện]  

---

## MỤC LỤC
1. [00 — Giới thiệu tổng quan và Tiến độ thực hiện](#00--giới-thiệu-tổng-quan-và-tiến-độ-thực-hiện)
2. [00b — Khảo sát, Phân rã chức năng và Use Case](#00b--khảo-sát-phân-rã-chức-năng-và-use-case)
3. [01 — Kiến trúc hệ thống và Cơ chế an toàn](#01--kiến-trúc-hệ-thống-và-cơ-chế-an-toàn)
4. [02 — Lưu trữ dữ liệu nhúng và Cơ sở dữ liệu](#02--lưu-trữ-dữ-liệu-nhúng-và-cơ-sở-dữ-liệu)
5. [03 — Giao diện và Trình xem tài liệu tương tác](#03--giao-diện-và-trình-xem-tài-liệu-tương-tác)
6. [04 — Xử lý và Phân mảnh tài liệu học tập](#04--xử-lý-và-phân-mảnh-tài-liệu-học-tập)
7. [05 — Truy xuất thông tin và Đánh giá sơ bộ](#05--truy-xuất-thông-tin-và-đánh-giá-sơ-bộ)
8. [06 — Sinh câu trả lời RAG và Hội thoại trợ lý](#06--sinh-câu-trả-lời-rag-và-hội-thoại-trợ-lý)
9. [07 — Các tính năng hỗ trợ học tập tích cực](#07--các-tính-năng-hỗ-trợ-học-tập-tích-cực)
10. [08 — Hướng phát triển và Kế hoạch hoàn thiện](#08--hướng-phát-triển-và-kế-hoạch-hoàn-thiện)
11. [Phụ lục A: Đối chiếu mã nguồn thực tế](#phụ-lục-a-đối-chiếu-mã-nguồn-thực-tế)
12. [Phụ lục B: Danh mục và Vị trí ảnh chụp minh họa](#phụ-lục-b-danh-mục-và-vị-trí-ảnh-chụp-minh-họa)

---

# 00 — GIỚI THIỆU TỔNG QUAN VÀ TIẾN ĐỘ THỰC HIỆN

## 1. Bối cảnh và Động lực nghiên cứu
Trong quá trình học tập và ôn luyện các học phần kỹ thuật và tính toán (trong bộ tài liệu thử nghiệm của dự án gồm mô hình hóa động lực học robot và lập trình hướng đối tượng), sinh viên thường phải làm việc với khối lượng lớn tài liệu học thuật ở nhiều định dạng khác nhau: giáo trình và bài báo định dạng PDF, tài liệu tóm tắt DOCX, và bài giảng trình chiếu PPTX. Các tài liệu này mang đặc thù:
- Chứa mật độ cao các công thức toán học, ký hiệu đại số và biểu đồ cấu trúc.
- Sử dụng thuật ngữ kỹ thuật tiếng Việt kết hợp các khái niệm học thuật chuẩn quốc tế.
- Đòi hỏi tính chính xác cao: một sai lệch nhỏ về chỉ số hay dấu trong công thức đều làm biến đổi bản chất của bài toán.

Sự phát triển của các mô hình ngôn ngữ lớn (LLM) mở ra tiềm năng ứng dụng trợ lý ảo vào giáo dục. Tuy nhiên, nhiều công cụ chatbot trực tuyến hiện nay bộc lộ một số hạn chế khi áp dụng vào học tập tài liệu chuyên ngành:
1. **Nguy cơ ảo giác thông tin (Hallucination):** Mô hình có thể diễn giải chưa chuẩn xác các định nghĩa học thuật hoặc suy diễn sai các biến đổi công thức trong tài liệu gốc.
2. **Khoảng cách kiểm chứng (Citation Gap):** Câu trả lời thường ở dạng văn bản chung, chưa định vị trực quan thông tin nằm tại trang nào trong PDF, đoạn nào trong DOCX, hay slide nào trong PPTX, khiến người học phải mất thời gian dò tìm lại.
3. **Giới hạn về kết nối và tính riêng tư:** Nhiều công cụ đòi hỏi kết nối Internet liên tục và gửi dữ liệu lên máy chủ bên ngoài, tạo rào cản khi sinh viên làm việc với các tài liệu học tập cá nhân hoặc trong môi trường mạng không ổn định.

Dự án **Noesis** được xây dựng nhằm giải quyết các thách thức trên bằng một ứng dụng máy tính (Desktop App) hoạt động theo định hướng **cục bộ là chính (Local-first)**, kết hợp kỹ thuật Truy xuất tăng cường cho việc sinh (RAG), hỗ trợ hiển thị công thức LaTeX, định vị trích dẫn trực quan và phương pháp sư phạm gợi mở (Socratic). Trong đó, ở chế độ cục bộ, toàn bộ dữ liệu tài liệu và tiến trình xử lý không rời khỏi máy tính người dùng; khi sử dụng chế độ đám mây, hệ thống chỉ gửi các đoạn văn bản trích xuất có liên quan đến câu hỏi thay vì toàn bộ tệp tài liệu.

## 2. Công nghệ chủ đạo và Môi trường thử nghiệm
- **Nền tảng ứng dụng:** Electron (mô hình kiến trúc phân tách hai tiến trình), React 18, TypeScript (chế độ kiểm tra tĩnh nghiêm ngặt).
- **Lưu trữ và Truy xuất nhúng:** Cơ sở dữ liệu SQLite trong một tệp duy nhất (`better-sqlite3`), tích hợp tìm kiếm từ khóa FTS5 (BM25, bộ tách từ `unicode61`) và tìm kiếm ngữ nghĩa `sqlite-vec` (chỉ mục véc-tơ, khoảng cách cosine).
- **Giao diện mô hình AI:** Hỗ trợ kết nối cục bộ không phụ thuộc đám mây qua LM Studio (giao diện tương thích OpenAI API), kết nối đám mây qua Google GenAI SDK, cùng tùy chọn dự phòng thông qua cổng dịch vụ OpenRouter.
- **Môi trường thử nghiệm cục bộ:** [NGƯỜI LÀM ĐIỀN: cấu hình máy thử nghiệm, model chat local và kích thước].

## 3. Mục tiêu và Kết quả kiểm thử tự động
Báo cáo này trình bày kết quả nghiên cứu và thực nghiệm kỹ thuật của dự án Noesis tính đến thời điểm hiện tại. Nội dung báo cáo được cấu trúc theo các nhóm kỹ thuật thay vì trình tự thời gian, tập trung phân tích trung thực kiến trúc, kết quả đo lường và các vấn đề kỹ thuật đã xác định kèm nguyên nhân.

Kết quả kiểm tra tự động mã nguồn hiện tại đạt:
- **Kiểm tra kiểu dữ liệu tĩnh (Typecheck):** Đạt, không có lỗi (bao gồm cả tiến trình chính và tiến trình giao diện).
- **Bộ kiểm thử đơn vị tự động (Unit Test):** 55/55 ca kiểm thử vượt qua thành công (16 tệp kiểm thử chuyên biệt cho các thuật toán lõi).

## 4. Bảng tổng hợp trạng thái các nhóm kỹ thuật

| Nhóm kỹ thuật | Mục tiêu cốt lõi | Trạng thái hiện tại | Ghi chú & Đánh giá sơ bộ |
|---|---|---|---|
| **1. Kiến trúc hệ thống & An toàn** | Phân tách hai tiến trình, bảo mật API key, IPC an toàn | **Hoàn thành** | Khung giao tiếp hai chiều hoàn tất; cơ chế đã cài đặt, có kiểm thử đơn vị cho phần logic thuần; chưa đo hiệu năng |
| **2. Lưu trữ dữ liệu nhúng** | CSDL SQLite duy nhất, tìm kiếm FTS5 và Vector nhúng | **Hoàn thành** | 1 tệp CSDL duy nhất; FTS5 đồng bộ bằng trigger, vector ghi trong cùng giao dịch |
| **3. Trình xem tài liệu tương tác** | Đọc PDF, DOCX, PPTX; nhảy trích dẫn trực quan | **Hoàn thành** | Hỗ trợ 3 định dạng; cơ chế nhảy tới trang/slide và tô vàng vị trí đã cài đặt, độ chính xác hiển thị tùy thuộc định dạng tài liệu |
| **4. Xử lý & Phân mảnh tài liệu** | Bóc tách đa định dạng, cắt lát bảo toàn tiêu đề và ngữ cảnh | **Hoàn thành, có hạn chế đã biết** | Chuẩn hóa Unicode NFC; Smart Chunker 900 ký tự; hạn chế với PDF quét ảnh (chưa có OCR) và công thức xé nhỏ |
| **5. Truy xuất thông tin (Retrieval)** | Tìm kiếm lai BM25 + Vector + RRF | **Chạy được, cần cải thiện** | Đo một lần (25/10/2026), 50 câu, retrieval thuần, rerank tắt; chi tiết ở Mục 5. BM25 cao nhất, vector cục bộ yếu; nguyên nhân chưa kiểm chứng |
| **6. Sinh phản hồi RAG & Chat** | Hỏi đáp kèm mã nguồn, phân tách câu hỏi độc lập | **Chạy được, cần cải thiện** | Pipeline trích dẫn hoạt động; độ trễ quan sát thấy ở model cục bộ có chế độ suy luận (chưa đo chính thức) và thiếu ngưỡng điểm cứng lọc nhiễu |
| **7. Tính năng học tập bổ trợ** | Gia sư gợi mở Socratic, sinh đề trắc nghiệm, cắt ảnh công thức | **Chạy được, cần cải thiện** | Sinh đề trắc nghiệm 4 lựa chọn và đối thoại Socratic đã hoạt động; tốc độ sinh đề trên mô hình cục bộ còn chậm; tính năng cắt ảnh (Snapshot) phụ thuộc vào việc mô hình trong LM Studio có hỗ trợ thị giác máy tính (ảnh) hay không |
| **8. Hoàn thiện sản phẩm & Đóng gói** | Bộ cài đặt người dùng cuối, nhận dạng quang học OCR | **Chưa thực hiện** | Chưa tích hợp bộ nhận dạng ký tự OCR cho tài liệu quét; chưa đóng gói bản cài đặt độc lập trên máy sạch |

*Bảng tóm tắt kết quả đo đạc thực nghiệm sơ bộ (chế độ retrieval thuần, 50 câu, rerank tắt):*

| Phương pháp truy xuất | Hit@5 | MRR |
|---|---|---|
| Từ khóa BM25 (FTS5) | 0.700 | 0.505 |
| Lai ghép Hybrid (RRF $k=60$) | 0.640 | 0.401 |
| Véc-tơ ngữ nghĩa (Vector 768 chiều) | 0.300 | 0.232 |

---
*Ghi chú: Toàn bộ danh mục tập tin mã nguồn và chứng cứ kiểm chứng kỹ thuật được tổng hợp chi tiết trong Phụ lục Đối chiếu mã nguồn ở cuối báo cáo.*

---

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

---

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

---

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

---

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

---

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

---

# 05 — TRUY XUẤT THÔNG TIN VÀ ĐÁNH GIÁ SƠ BỘ

## 1. Mục tiêu kỹ thuật
Để hỗ trợ việc ôn tập và hỏi đáp chính xác, hệ thống cần tìm ra đúng các phân đoạn tài liệu có chứa nội dung giải đáp cho câu hỏi của người học. Động cơ truy xuất trong ứng dụng Noesis được thiết kế với 3 mục tiêu:
- **Kết hợp đa phương pháp tìm kiếm (Hybrid Search):** Tận dụng thế mạnh của tìm kiếm từ khóa (BM25) để bắt chính xác các thuật ngữ chuyên môn và tìm kiếm véc-tơ (Vector Search) để nắm bắt ngữ nghĩa khái quát.
- **Hợp nhất thứ hạng không phụ thuộc thang điểm (RRF):** Sử dụng giải thuật Reciprocal Rank Fusion để gộp hai danh sách kết quả có bản chất thang đo khác nhau mà không cần chuẩn hóa điểm số phức tạp.
- **Đánh giá khách quan bằng bộ dữ liệu chuẩn:** Xây dựng quy trình đo lường định lượng tự động (Eval Harness) để theo dõi các chỉ số Hit@k và MRR trực tiếp trên môi trường thực tế.

## 2. Cách làm & Thiết kế Động cơ Truy xuất

### 2.1. Kiến trúc tìm kiếm lai (Hybrid Search)
Quy trình truy xuất khi nhận được một câu hỏi diễn ra như sau:
1. **Tìm kiếm từ khóa BM25:** Truy vấn bảng ảo SQLite FTS5 thông qua bộ tách từ `unicode61`. Bảng ảo này lập chỉ mục trên cả nội dung (`content`) và tiêu đề (`heading`), trả về tối đa 20 phân đoạn ứng viên hàng đầu.
2. **Tìm kiếm véc-tơ tương đồng:** Câu hỏi được tạo véc-tơ nhúng 768 chiều. Tiến trình truy vấn bảng ảo `sqlite-vec` lấy trước 100 véc-tơ gần nhất theo khoảng cách cosine, sau đó lọc theo không gian làm việc để lấy 20 phân đoạn ứng viên hàng đầu. Cần lưu ý rằng khi lập chỉ mục, thông tin tiêu đề (`heading`) đã được ghép trực tiếp vào đầu nội dung trước khi tính toán véc-tơ nhúng.
3. **Hợp nhất thứ hạng RRF:** Kết hợp hai danh sách ứng viên (tối đa 20 phần tử mỗi bên) bằng công thức điểm tích lũy:
   $$RRF\_Score(d) = \sum_{m \in \{bm25, vec\}} \frac{1}{60 + rank_m(d)}$$
   Hệ thống chọn ra 12 phân đoạn có điểm số RRF cao nhất (`fuseTopK = 12`).
4. **Tùy chọn xếp hạng lại (Rerank):** Nếu người dùng bật tính năng xếp hạng lại trong Cài đặt, danh sách 12 phân đoạn sẽ được gửi tới mô hình ngôn ngữ để xếp hạng lại độ liên quan. Mặc định tính năng này tắt để tối ưu tốc độ.
5. **Cắt danh sách nạp ngữ cảnh:** Chọn 5 phân đoạn có thứ hạng cao nhất (`finalTopK = 5`) để đưa vào lời nhắc hội thoại.

## 3. Kết quả đo đạc thực nghiệm

### 3.1. Điều kiện thử nghiệm
- **Thời điểm thực hiện:** Đo 1 lần duy nhất vào ngày 25/10/2026, chưa lặp lại trên các cấu hình khác.
- **Quy mô và Chế độ:** 50 câu hỏi trong bộ dữ liệu chuẩn, thực thi ở chế độ truy xuất thuần túy (retrieval-only, không kích hoạt sinh câu trả lời), tính năng xếp hạng lại (rerank) đang tắt.
- **Mô hình phục vụ:** Mô hình nhúng véc-tơ chạy cục bộ `text-embedding-nomic-embed-text-v1.5@f16` (768 chiều, nạp trong phần mềm LM Studio).
- **Phạm vi đánh giá:** Đo lường trên tập 12 ứng viên sau hợp nhất (`fuseTopK = 12`), xác định vị trí xuất hiện đầu tiên của phân đoạn chuẩn làm căn cứ tính Hit@k và MRR.

### 3.2. Bảng kết quả tổng hợp

| Cấu hình truy xuất | Hit@1 | Hit@3 | Hit@5 | MRR | Số câu đánh giá |
|---|---|---|---|---|---|
| **bm25 (FTS5)** | **0.360** | **0.560** | **0.700** | **0.505** | 50 |
| **hybrid (RRF $k=60$)** | 0.260 | 0.420 | 0.640 | 0.401 | 50 |
| **vector (nomic 768 chiều)** | 0.180 | 0.220 | 0.300 | 0.232 | 50 |

### 3.3. Bảng phân tích chi tiết theo loại câu hỏi

*Kết quả phân rã theo 3 nhóm câu hỏi trên 50 câu (25 câu sự thật, 15 câu suy luận, 10 câu đa bước nhảy):*

| Cấu hình | Loại câu hỏi | Hit@1 | Hit@3 | Hit@5 | MRR | Số lượng |
|---|---|---|---|---|---|---|
| **bm25** | Factual (Sự thật) | 0.240 | 0.480 | 0.680 | 0.426 | 25 |
| | Reasoning (Suy luận) | 0.533 | 0.667 | 0.667 | 0.624 | 15 |
| | Multihop (Đa bước nhảy) | 0.400 | 0.600 | 0.800 | 0.523 | 10 |
| **vector** | Factual (Sự thật) | 0.160 | 0.200 | 0.240 | 0.201 | 25 |
| | Reasoning (Suy luận) | 0.133 | 0.133 | 0.200 | 0.165 | 15 |
| | Multihop (Đa bước nhảy) | 0.300 | 0.400 | 0.600 | 0.412 | 10 |
| **hybrid** | Factual (Sự thật) | 0.240 | 0.320 | 0.600 | 0.360 | 25 |
| | Reasoning (Suy luận) | 0.200 | 0.467 | 0.600 | 0.390 | 15 |
| | Multihop (Đa bước nhảy) | 0.400 | 0.600 | 0.800 | 0.523 | 10 |

## 4. Hạn chế của Phép đo và Phân tích mẫu dữ liệu

### 4.1. Hạn chế của bộ dữ liệu chuẩn
- **Phạm vi tài liệu hẹp:** 50 câu hỏi được xây dựng dựa trên 6 tệp tài liệu thuộc hai chủ đề học tập cụ thể: Đồ án mô hình hóa động lực học robot (5 tệp PDF) và Lập trình hướng đối tượng (1 tệp bài giảng trình chiếu PPTX).
- **Phương pháp biên soạn:** [NGƯỜI LÀM ĐIỀN: golden set do ai tạo và bằng cách nào].

### 4.2. Khảo sát 5 câu hỏi mẫu trong bộ dữ liệu chuẩn
Khảo sát ngẫu nhiên 5 câu hỏi mẫu đại diện cho 3 nhóm câu hỏi cho thấy đặc điểm nội dung câu hỏi có tác động lớn đến kết quả đo:
1. *Câu factual (f013):* "Ký hiệu Christoffel Γijk có công thức như thế nào?" $\to$ Chứa cụm từ khóa chuyên môn hiếm gặp ("Christoffel", "Γijk").
2. *Câu factual (f024):* "Game trong bài tập lớn OOP có tên gì, chủ đề và bảng màu ra sao?" $\to$ Chứa tên riêng ("Bắn Gà", "Space Shooter").
3. *Câu reasoning (r001):* "Nếu muốn tay máy giữ nguyên tư thế đứng yên tại góc θ thì mô-men các khớp cần cấp là bao nhiêu?" $\to$ Chứa điều kiện toán học đặc thù ("đứng yên", "τ = N(θ)").
4. *Câu reasoning (r006):* "Tính đối xứng lệch của Ṁ − 2C có ý nghĩa gì khi chứng minh ổn định bằng Lyapunov?" $\to$ Chứa thuật ngữ toán lý thuyết đặc trưng ("đối xứng lệch", "Lyapunov").
5. *Câu multihop (m001):* "So sánh phương pháp Denavit-Hartenberg và phương pháp tích các hàm mũ PoE..." $\to$ Chứa các thuật ngữ kỹ thuật viết hoa nguyên bản ("Denavit-Hartenberg", "PoE").

*Giả thuyết từ mẫu quan sát (chưa kiểm chứng trên toàn bộ 50 câu):* Qua khảo sát 5 câu hỏi mẫu trên, các câu hỏi có xu hướng chứa các thuật ngữ kỹ thuật mang tính định danh xuất hiện nguyên văn trong tài liệu. Đây là một giả thuyết giải thích vì sao phương pháp khớp từ khóa BM25 (FTS5) đạt kết quả cao trong thử nghiệm này; tuy nhiên hiện tượng này mới chỉ quan sát sơ bộ trên 5 câu mẫu, chưa được thống kê định lượng trên toàn bộ 50 câu (cần lưu ý ở nhóm câu đa bước nhảy multihop, BM25 và Hybrid có cùng Hit@5 = 0.800).

## 5. Các Vấn đề Kỹ thuật đã Xác định và Thí nghiệm đề xuất
Từ kết quả thực nghiệm, hệ thống xác định 4 vấn đề kỹ thuật lớn kèm các giả thuyết nguyên nhân (đều đánh dấu **chưa kiểm chứng**) và kế hoạch thí nghiệm đối chứng:

1. **Hiệu năng tìm kiếm véc-tơ cục bộ còn thấp (Hit@5 = 0.300):**
   - *Giả thuyết chưa kiểm chứng:* Mô hình `nomic-embed-text-v1.5` được huấn luyện chủ yếu trên ngữ liệu tiếng Anh và tài liệu học thuật tổng quát; đồng thời ứng dụng hiện tại đang gửi văn bản thô mà thiếu tiền tố chỉ định nhiệm vụ (`search_query:` khi truy vấn và `search_document:` khi lập chỉ mục) theo khuyến nghị kỹ thuật của mô hình.
   - *Thí nghiệm kiểm chứng đề xuất:* Bổ sung tiền tố nhiệm vụ vào mã xử lý nhúng véc-tơ và chạy lại đánh giá; hoặc thử nghiệm thay thế bằng một mô hình nhúng véc-tơ đa ngữ (Multilingual Embedding).
2. **Thuật toán hợp nhất RRF làm suy giảm hiệu năng của BM25 (Hit@5 0.640 < 0.700):**
   - *Giả thuyết chưa kiểm chứng:* RRF với hệ số cố định $k=60$ đánh đồng trọng số đóng góp của cả hai nguồn danh sách, khiến danh sách véc-tơ có chất lượng thấp đẩy lùi các phân đoạn chính xác mà BM25 đã tìm thấy lên vị trí cao.
   - *Thí nghiệm kiểm chứng đề xuất:* Thử nghiệm cơ chế hợp nhất có trọng số (ví dụ gán trọng số 0.7 cho BM25 và 0.3 cho Vector) hoặc chỉ sử dụng kết quả véc-tơ khi điểm số BM25 dưới một ngưỡng tin cậy.
3. **Phân mảnh công thức toán học làm phân tán ngữ nghĩa:**
   - *Giả thuyết chưa kiểm chứng:* Ký hiệu toán học bị chia cắt khi bóc tách từ PDF khiến véc-tơ không gom cụm được ý nghĩa đại số hoàn chỉnh.
   - *Thí nghiệm kiểm chứng đề xuất:* Phân nhóm đánh giá riêng biệt giữa tập câu hỏi thuần chữ và tập câu hỏi chứa công thức toán để đo lường mức độ ảnh hưởng.
4. **Thiếu cơ chế lọc ngưỡng điểm tối thiểu (Score Threshold):**
   - *Giả thuyết chưa kiểm chứng:* Hệ thống luôn lấy đủ 5 phân đoạn bất kể điểm liên quan cao hay thấp, dẫn đến việc đưa các đoạn văn bản rác vào ngữ cảnh câu trả lời.
   - *Thí nghiệm kiểm chứng đề xuất:* Khảo sát phân bố điểm số để thiết lập ngưỡng điểm sàn trước khi chuyển giao phân đoạn cho tầng sinh phản hồi.

---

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

---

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

---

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

---

# PHỤ LỤC A: ĐỐI CHIẾU MÃ NGUỒN THỰC TẾ

> Bảng dưới đây đối chiếu toàn bộ các nhận định kỹ thuật và tính năng được trình bày trong thân báo cáo với các tệp mã nguồn và dòng lệnh thực tế trong dự án.

| Nội dung / Nhận định kỹ thuật trong báo cáo | Tệp mã nguồn liên quan | Vị trí / Dòng lệnh kiểm chứng |
|---|---|---|
| Kiến trúc phân tách 2 tiến trình & Cấu hình cô lập bảo mật | `src/preload/index.ts`<br>`src/main/window.ts` | Khởi tạo cửa sổ với `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false` (`src/main/window.ts:15-35`) |
| Danh sách trắng các kênh giao tiếp IPC hai chiều (Whitelist) | `src/shared/ipc.ts` | Mảng `INVOKE_CHANNELS` gồm 32 kênh và `EVENT_CHANNELS` gồm 3 kênh (`src/shared/ipc.ts:139-179`) |
| Đăng ký và xử lý hợp đồng giao tiếp IPC tại tiến trình chính | `src/main/ipc/register.ts` | Hàm `registerAllIpc` kết nối các trình xử lý (`src/main/ipc/register.ts:20-65`) |
| Lưu trữ và giải mã API Key an toàn qua phần cứng hệ điều hành | `src/main/ai/key-store.ts` | Lưu và nạp khóa thông qua Electron `safeStorage` (`src/main/ai/key-store.ts:10-45`) |
| Lược đồ CSDL nhúng SQLite một tệp duy nhất | `src/main/db/migrations.ts` | Định nghĩa cấu trúc bảng thực thể và khởi tạo phiên bản (`src/main/db/migrations.ts:5-116`) |
| Bảng ảo tìm kiếm toàn văn FTS5 index cả `content` và `heading` | `src/main/db/migrations.ts` | Bảng ảo `chunks_fts` khai báo hai cột kèm 2 trigger đồng bộ `chunks_ai`, `chunks_ad` (`src/main/db/migrations.ts:47-62`) |
| Bảng ảo véc-tơ `sqlite-vec` 768 chiều khoảng cách cosine | `src/main/db/migrations.ts`<br>`src/main/retrieval/vector-store.ts` | Bảng ảo `chunk_vectors` cấu trúc `vec0` 768 chiều (`src/main/db/migrations.ts:63-66`, `src/main/retrieval/vector-store.ts:8-16`) |
| Xóa véc-tơ thủ công do `vec0` không hỗ trợ cascade | `src/main/db/chunk-repo.ts` | Câu lệnh xóa `DELETE FROM chunk_vectors` trước khi cập nhật (`src/main/db/chunk-repo.ts:35-48`) |
| Trình xem tài liệu PDF với lớp phủ khung nổi bật tọa độ | `src/renderer/src/components/viewer/PDFViewer.tsx`<br>`src/renderer/src/components/viewer/BBoxOverlay.tsx` | Dựng canvas, lớp text layer và vẽ hộp bao vàng (`PDFViewer.tsx:1-200`, `BBoxOverlay.tsx:1-80`) |
| Trình xem tài liệu DOCX với chỉ số khối định danh | `src/main/parsers/docx-parser.ts`<br>`src/renderer/src/components/viewer/DocxViewer.tsx` | Chuyển đổi HTML gán `data-block` và cuộn trang (`docx-parser.ts:17-62`, `DocxViewer.tsx:1-120`) |
| Trình xem PPTX Hybrid (Canvas fix đè chữ + Text dự phòng) | `src/renderer/src/components/viewer/PptxViewer.tsx`<br>`src/main/parsers/pptx-parser.ts` | Hai đoạn mã hiệu chỉnh phông chữ/DPR và chuyển đổi chế độ text (`PptxViewer.tsx:1-250`, `pptx-parser.ts:78-180`) |
| Cơ chế nhảy trích dẫn trực quan (Citation Jump) | `src/renderer/src/stores/workspaceStore.ts`<br>`src/renderer/src/components/chat/ChatMessage.tsx` | Hàm `jumpToSource` tự mở tệp, lật trang và tô màu vàng (`workspaceStore.ts:133-176`, `ChatMessage.tsx:23-45`) |
| Bóc tách tài liệu PDF và Chuẩn hóa Unicode dựng sẵn (NFC) | `src/main/parsers/pdf-parser.ts`<br>`src/main/core/tokenize.ts` | Hàm `parsePdf` và hàm `normalizeText` gọi `normalize('NFC')` (`pdf-parser.ts:75-186`, `tokenize.ts:1-25`) |
| Thuật toán phân mảnh văn bản thông minh (Smart Chunker) | `src/shared/constants.ts`<br>`src/main/core/chunker.ts` | Hằng số `CHUNK` (900/1500/200/400) và hàm `chunkBlocks` (`src/shared/constants.ts:20-25`, `chunker.ts:78-141`) |
| Động cơ tìm kiếm lai (FTS5 + sqlite-vec + RRF $k=60$) | `src/shared/constants.ts`<br>`src/main/core/rrf.ts`<br>`src/main/retrieval/hybrid-search.ts` | Hằng số `SEARCH` (top-k 20/20/12/5, RRF $k=60$) và hàm `retrieveIds` (`constants.ts:26-33`, `rrf.ts:1-24`, `hybrid-search.ts:17-38`) |
| Ghép thông tin tiêu đề (`heading`) khi tính véc-tơ nhúng | `src/main/indexing/indexer.ts` | Ghép `heading + "\n" + content` khi tạo mảng văn bản embed (`src/main/indexing/indexer.ts:208`) |
| Tùy chọn xếp hạng lại độ liên quan (Rerank) | `src/main/ai/rerank.ts`<br>`src/main/retrieval/retrieve-rows.ts` | Hàm `llmRerank` và kiểm tra cờ cấu hình `rerank_enabled` (`rerank.ts:10-51`, `retrieve-rows.ts:27-29`) |
| Quy trình sinh RAG và trích dẫn theo mã phân đoạn `[C1]`..`[C5]` | `src/main/rag/rag-pipeline.ts`<br>`src/main/core/citations.ts` | Hàm `runRag` và hàm `normalizeCitations` kiểm soát mã nguồn (`rag-pipeline.ts:28-100`, `citations.ts:1-35`) |
| Hai chế độ chỉ dẫn hệ thống (Strict Prompt và Chat Prompt) | `src/main/ai/prompts.ts` | Hằng số `RAG_SYSTEM` và `CHAT_SYSTEM` (mặc định hiện tại) (`src/main/ai/prompts.ts:1-40`) |
| Viết lại câu hỏi độc lập ngữ cảnh (Condense) | `src/main/ai/condense.ts` | Hàm `condenseQuestion` khống chế độ dài 400 ký tự (`src/main/ai/condense.ts:5-38`) |
| Chế độ Gia sư gợi mở Socratic | `src/main/ai/prompts.ts`<br>`src/main/rag/rag-pipeline.ts` | Hằng số `SOCRATIC_SYSTEM` và cờ chuyển đổi `reveal` (`prompts.ts:23-32`, `rag-pipeline.ts:81-82`) |
| Sinh đề và chấm trắc nghiệm tự động (Quiz Generator) | `src/main/quiz/quiz-generator.ts`<br>`src/main/core/quiz-validate.ts` | Hàm `generateQuiz` và hàm kiểm định `parseQuizJson` (`quiz-generator.ts:27-210`, `quiz-validate.ts:13-53`) |
| Cắt ảnh công thức toán học và bảng biểu (Snapshot) | `src/main/ipc/snapshot.ts`<br>`src/renderer/src/components/viewer/SnippingOverlay.tsx` | Xử lý ảnh base64 gửi mô hình thị giác (`snapshot.ts:1-85`, `SnippingOverlay.tsx:1-120`) |
| Bộ công cụ đánh giá tự động (Eval Harness) | `src/main/eval/run-eval.ts`<br>`src/main/core/eval-metrics.ts` | Hàm `runEval` tính Hit@k và MRR từ `golden_set.json` (`run-eval.ts:198-347`, `eval-metrics.ts:1-40`) |
| Bộ kiểm thử đơn vị tự động 55/55 ca kiểm thử vượt qua | `src/main/core/*.test.ts`<br>`src/main/parsers/*.test.ts` | 16 tệp kiểm thử tự động độc lập không phụ thuộc môi trường đồ họa (`Project Noesis/package.json:14`) |

---

# PHỤ LỤC B: DANH MỤC VÀ VỊ TRÍ ẢNH CHỤP MINH HỌA

> Bảng dưới đây liệt kê danh mục 7 ảnh chụp màn hình thực tế cần người làm chụp từ ứng dụng đang chạy và vị trí tương ứng để chèn vào báo cáo.

| Mã ảnh | Tiêu đề hình ảnh minh họa | Mô tả chi tiết nội dung cần chụp | Vị trí chèn trong báo cáo |
|---|---|---|---|
| **Hình 1** | Giao diện tổng thể Không gian học tập Noesis | Chụp toàn cảnh ứng dụng: cây thư mục bên trái đang mở tài liệu, tài liệu PDF ở giữa và khung hội thoại bên phải | Trang bìa và Mục 01 (Kiến trúc hệ thống) |
| **Hình 2** | Định vị trích dẫn và Khung nổi bật vàng trên PDF | Chụp trang PDF đang mở kèm khung viền màu vàng nổi bật bao quanh đoạn trích khi bấm chip nguồn `[C1]` | Mục 03 (Trình xem tài liệu tương tác) |
| **Hình 3** | Trình xem bài giảng PPTX ở chế độ Hybrid | Chụp slide bài giảng trình chiếu ở chế độ canvas và hiển thị nút chuyển sang chế độ văn bản thuần trên thanh công cụ | Mục 03 (Trình xem tài liệu tương tác) |
| **Hình 4** | Trình xem tài liệu DOCX định vị khối văn bản | Chụp khối văn bản trong tài liệu Word được cuộn tới và làm nổi bật theo mã trích dẫn | Mục 03 (Trình xem tài liệu tương tác) |
| **Hình 5** | Đối thoại Gia sư gợi mở Socratic | Chụp khung trò chuyện hiển thị phản hồi gợi mở bước nhỏ của gia sư và nút bấm "Cho tôi đáp án" | Mục 07 (Tính năng học tập tích cực) |
| **Hình 6** | Giao diện Đề thi và Chấm điểm trắc nghiệm | Chụp kết quả bài làm trắc nghiệm với các phương án đúng tô xanh, câu sai tô đỏ và giải thích có gắn liên kết nguồn | Mục 07 (Tính năng học tập tích cực) |
| **Hình 7** | Thao tác Cắt ảnh công thức Snapshot | Chụp thao tác kéo chuột chọn vùng công thức toán học trên tài liệu và hộp thoại 3 nút tác vụ nhanh | Mục 07 (Tính năng học tập tích cực) |
