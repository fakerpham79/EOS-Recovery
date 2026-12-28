# 1.2.0 · Production Data Migration (Legacy EOS JSON Integration)

## Thay đổi dữ liệu & migration
- Đã áp dụng migration an toàn từ `04-Project/import-adapter/out/production-seed-staged-v1.json` vào `public/data/seed.json` (SHA256: `7e3961df35fd180c91c465fb564da10bb5b240becf9653bcd60b7bee5ccb8789`).
- **Sao lưu seed v1.0 cũ**: được lưu nguyên vẹn tại `04-Project/migration-staging/seed.v1.0.backup.json` (SHA256: `ea053d71eac62b3ab42f28cc082a5dbc9555d542c4b3d9c4e505ecfb04c0cfaf`). Hai file gốc trong `01-Original/` không bị chỉnh sửa.
- **Số lượng đã xác minh trong `public/data/seed.json`**:
  - **3 khóa học** (`probstats`, `calc2`, `signals`).
  - **27 nhóm kiến thức**: 11 nhóm XSTK gốc + 1 nhóm Sổ tay riêng (`mat-handbook`) + 7 nhóm GT2 + 8 nhóm TH&HT.
  - **30 bài học**: 14 tuần XSTK (`W1–W7`, `W9–W15`) + 1 Sổ tay riêng (`mat1052-handbook`) + 7 bài GT2 + 8 bài TH&HT.
  - **38 bộ bài tập**: giữ nguyên 11 bộ `mat1052-*-practice` cũ + 14 bộ câu hỏi bài giảng XSTK + 6 bộ GT2 + 7 bộ TH&HT.
  - **273 câu hỏi**: **248 câu có lời giải** (11 XSTK practice + 216 XSTK trích từ `<details>` + 13 GT2 + 8 TH&HT), **25 câu XSTK giữ rỗng trung thực** (không có thẻ `<details>` trong nguồn, không bịa lời giải), **0 lỗi tham chiếu**, **0 thẻ `<details>` thô còn sót trong `prompt`**.
- **Sửa lỗi ranh giới từ `seed.json` v1.0**:
  - Tách riêng Sổ tay công thức (`34,298` ký tự) khỏi cuối Tuần 1 XSTK (`mat1052-week-01`: `56,969` ký tự).
  - Tách sạch bảng công thức Nhóm 10 khỏi `mat-g01.overviewMarkdown` (`2,068` ký tự).
- **Khôi phục đầy đủ `summary` công thức** cho cả 3 môn: XSTK (`81,179` ký tự), Giải tích 2 (`15,934` ký tự), Tín hiệu & Hệ thống (`12,523` ký tự).

## Cải thiện hiển thị & kiểm thử
- **`StudyRoom.tsx`**: hiển thị **`lesson.summary`** bằng khối thu gọn *"Tóm tắt công thức & trọng tâm bài học"* (mở sẵn với các bài có `rawMarkdown < 1000` ký tự như GT2 và TH&HT).
- **`ExerciseLibrary.tsx` & `QuizArena.tsx`**: render `prompt` qua `<Markdown>` (KaTeX, bảng, code) và hiển thị thông báo rõ ràng đối với 25 câu chưa có lời giải tách riêng.
- **`SettingsPage.tsx`**: cập nhật mô tả số lượng bản ghi gốc (`3 khóa học, 27 nhóm, 30 bài học, 38 bộ bài tập, 273 câu hỏi`).
- **`tests/check_seed.py` & `tests/lms.test.ts` & `tests/import_adapter.test.ts`**: cập nhật kiểm chứng cấu trúc và số lượng mới sau migration (bao gồm ranh giới W1/Nhóm 1, 248 câu có lời giải / 25 câu rỗng trung thực, 0 lỗi tham chiếu).

## Ghi chú bảo toàn & hạn chế còn lại
- **25 câu hỏi XSTK chưa có lời giải trong nguồn**: giữ `solution: ""` trung thực, không tự tạo đáp án.
- **36 tham chiếu ảnh còn thiếu**: toàn bộ 20 đường dẫn `figures/...` (W5) và 16 đường dẫn `attachment:...` (W7, W9–W15) được bảo toàn nguyên vẹn trong `rawMarkdown` và ghi nhận chi tiết tại `03-Reports/missing-images-manifest.md` để phục vụ khôi phục sau.
- **Cập nhật cho trình duyệt đã từng mở bản cũ**: do `seedDatabase()` chỉ seed khi IndexedDB trống, người dùng đã có dữ liệu v1.0 cần nhập `04-Project/import-adapter/out/production-seed-staged-v1.json` qua **Cài đặt → Nhập / Khôi phục JSON** (chế độ *Hợp nhất an toàn*).

---

# 1.1.0 · Complete Local-First LMS

## Tính năng đã hoàn thành
- **Kiến trúc & Công nghệ**: React 18, TypeScript, Vite 6, Tailwind CSS v4, Dexie (IndexedDB schema v2 nâng cấp tương thích từ v1), Zustand, Recharts, React Markdown + GFM + KaTeX.
- **Bảo toàn dữ liệu nguồn gốc (`public/data/seed.json`)**:
  - 3 khóa học (`probstats`, `calc2`, `signals`).
  - 26 nhóm kiến thức (11 nhóm XSTK, 7 chương Giải tích 2, 8 chương Tín hiệu & Hệ thống).
  - 29 bài học (14 bài XSTK, 7 bài GT2, 8 bài TH&HT) — các bài học XSTK dùng chung giữa nhiều nhóm được tham chiếu qua `lessonIds`, không nhân bản và không ép các nhóm XSTK thành tuần.
  - 11 bộ bài tập và 11 câu hỏi tự luận kèm lời giải gốc.
- **Thiết kế & Trải nghiệm**:
  - Giao diện **Ocean Workspace** (navy đậm, ocean blue, cyan) cho không gian học tập.
  - Giao diện **Quiz Arena** phong cách RPG tím/xanh dương với hiệu ứng tiết chế.
  - Bố cục responsive (sidebar cố định desktop, menu trượt mobile) và 100% tiếng Việt.
  - Tùy chọn giảm chuyển động (Reduced Motion) lưu trong IndexedDB.
- **Đầy đủ 12 module + Quest Map gốc**:
  1. **Tổng quan (Dashboard)**: thống kê thực tế, học tiếp bài gần nhất, mục tiêu bài/ngày, biểu đồ XP 7 ngày (Recharts), tiến độ theo môn, lịch sắp tới.
  2. **Khóa học (Courses & CourseDetail)**: giữ nguyên phân cấp `Course › Group › Lessons`, hiển thị nhãn bài học dùng chung giữa các nhóm XSTK, cây quyết định tổng quan khóa học, tóm tắt công thức từng nhóm, bookmark khóa học & bài học.
  3. **Phòng học (Study Room & LessonPage)**: trang điều hướng `/study` kèm đồng hồ Pomodoro toàn cục + trình đọc bài `/courses/:courseId/lessons/:lessonId` hỗ trợ KaTeX, bảng GFM, 630 khối `<details><summary>` đáp án thu gọn tương tác, mục lục theo tiêu đề, khung ghi chú cá nhân lưu trực tiếp, đánh dấu hoàn thành (+10 XP + streak), điều hướng bài trước/sau, Focus Mode.
  4. **Kho bài tập (Exercise Library)**: duyệt toàn bộ 11 bộ bài tập & 11 câu hỏi, lọc theo môn/trạng thái/từ khóa không dấu, mở lời giải gợi ý, bookmark câu hỏi/bộ bài tập, tự cập nhật trạng thái thành thạo.
  5. **Đã lưu (Bookmarks)**: quản lý bookmark cho khóa học, bài học, bộ bài tập và câu hỏi, có tab lọc và tìm kiếm.
  6. **Ghi chú (Notes)**: đầy đủ CRUD (tạo, sửa, xóa có xác nhận), gắn môn học, tìm kiếm, chế độ xem trước Markdown/KaTeX trực tiếp.
  7. **Lịch học (Calendar)**: lịch tháng tương tác (bắt đầu từ Thứ 2), lưu cục bộ trong `studyEvents`, thêm/xóa/đánh dấu hoàn thành (+5 XP), phân loại sự kiện (Học bài, Luyện quiz, Ôn tập, Hạn chót), danh sách sắp tới.
  8. **Thống kê (Analytics)**: biểu đồ XP theo 7/14/30 ngày, biểu đồ tròn phân bố độ thành thạo câu hỏi (Recharts), tiến độ từng khóa học, thời lượng ước tính và chuỗi ngày thực tế.
  9. **Đấu trường Quiz (Quiz Arena)** & **Bản đồ nhiệm vụ (Quest Map `/quests`)**: 3 chế độ (theo bộ bài tập, tổng hợp ngẫu nhiên, ôn câu chưa vững), khung làm nháp, mở lời giải gốc, tự đánh giá trung thực (`Chưa đúng` / `Cần ôn lại` / `Trả lời đúng`), lưu kết quả và độ thành thạo từng câu vào IndexedDB.
  10. **Kết quả (Results)**: lịch sử các phiên luyện tập đã lưu, thống kê điểm trung bình/cao nhất, lọc theo chế độ, xem lại chi tiết bài làm nháp từng câu, làm lại hoặc xóa bản ghi.
  11. **Thành tựu (Achievements)**: 18 huy hiệu RPG động được tính trực tiếp từ dữ liệu học tập thực tế (bài học, quiz, chuỗi ngày, ghi chú, bookmark, lịch học, phiên tập trung, mốc XP).
  12. **Cài đặt & Sao lưu (Settings)**: mục tiêu học tập, thời lượng Pomodoro mặc định, module SFX độc lập, xem số lượng bản ghi IndexedDB, xuất sao lưu đầy đủ JSON (`full`), xuất dữ liệu nguồn schema v1 (`source`), nhập/khôi phục có kiểm tra schema + toàn vẹn tham chiếu + hộp thoại xem trước số lượng bản ghi và tùy chọn **Hợp nhất an toàn** hoặc **Thay thế dữ liệu cá nhân**, nút đặt lại tiến độ có xác nhận (không bao giờ xóa dữ liệu 3 khóa học gốc).
- **Tìm kiếm toàn cục (`Ctrl+K`)**: tìm không phân biệt dấu tiếng Việt trên khóa học, nhóm, bài học và câu hỏi.
- **Kiểm thử**: bổ sung bộ test `tests/lms.test.ts` (12 bài kiểm thử Vitest + `fake-indexeddb`) song song với `tests/check_seed.py`.

## Giới hạn hiện tại (Trung thực theo dữ liệu khôi phục)
- **Nội dung Giải tích 2 & Tín hiệu & Hệ thống**: trong gói dữ liệu nguồn `seed.json` khôi phục, 7 bài GT2 và 8 bài TH&HT chỉ chứa bản tóm tắt tham chiếu slide PDF gốc (không có toàn văn PDF). Ứng dụng giữ nguyên dữ liệu gốc, hiển thị thông báo rõ ràng trong Phòng học và không tự bịa thêm nội dung học tập.
- **Hình ảnh minh họa `figures/...`**: 36 đường dẫn ảnh tương đối trong markdown XSTK không có file ảnh đi kèm trong bản khôi phục (`public/figures/` trống). Trình đọc hiển thị thẻ thay thế gọn gàng kèm tên tài nguyên tham chiếu thay vì biểu tượng ảnh lỗi.
- **Âm thanh SFX cũ**: bản khôi phục (`Learning_Hub_Foundation_v1`) không chứa file `.mp3/.wav/.ogg` hoặc mã nguồn SFX gốc (thư mục `src/services` ban đầu trống). Module `src/services/sfx.ts` cung cấp cơ chế `registerLegacySfx(event, url)` để bảo toàn khả năng cắm lại file SFX gốc và dùng Web Audio API tổng hợp nhẹ làm fallback có thể bật/tắt/chỉnh âm lượng.
- **Dạng câu hỏi Quiz**: toàn bộ 11 câu hỏi gốc là tự luận (`type: "written"`), do đó Đấu trường Quiz áp dụng cơ chế viết nháp → đối chiếu lời giải gợi ý → tự đánh giá trung thực thay vì tự bịa đáp án trắc nghiệm.
- **Đồng bộ & Backend**: hoạt động 100% local-first trên trình duyệt hiện tại; muốn chuyển sang thiết bị khác cần dùng chức năng Sao lưu / Khôi phục JSON.
- **Tệp `preview.html` độc lập cũ**: vẫn được giữ nguyên từ bản khôi phục v1 để không mất bản gốc, chưa tự động cập nhật theo bản React v1.1.0.
- **Kích thước bundle**: chunk JS chính khoảng ~1.34 MB (do đóng gói Recharts, KaTeX, Framer Motion, React Markdown) — có thể tối ưu code-splitting ở bản sau nếu cần.

---

# 1.0.0 · Foundation MVP

- Khởi tạo kiến trúc React + TypeScript + Vite.
- Thiết lập Ocean Workspace và RPG Academy design tokens.
- Chuyển dữ liệu EOS sang schema Learning Hub v1.
- XSTK tổ chức thành 11 nhóm; 14 lesson records được giữ nguyên, lesson có thể được tham chiếu từ nhiều nhóm.
- Giữ 7 chương Giải tích 2 và 8 chương Tín hiệu & Hệ thống.
- Thêm standalone preview HTML để mở trực tiếp không cần cài dependencies.
- Thêm import upsert theo ID, export JSON, bookmark, notes, Focus Mode và quiz practice.
