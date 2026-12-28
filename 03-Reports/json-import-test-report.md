# Báo cáo kiểm thử nhập hai file JSON gốc (`XSTK.json` & `Calculus2_Signals.json`)

**Ngày kiểm tra:** 2026-12-29  
**Phạm vi:** Kiểm tra không phá hủy (read-only đối với `01-Original/` và `public/data/seed.json`). Toàn bộ quá trình chuyển đổi và import được chạy trên adapter tạm và cơ sở dữ liệu `fake-indexeddb` cô lập.

---

## 1. Kết luận tổng quan

| File gốc | Dung lượng | Nhập trực tiếp vào LMS hiện tại? | Nhập qua Import Adapter? |
| --- | --- | --- | --- |
| `01-Original/XSTK.json` | 89,827 bytes | **Không** (sai schema) | **Có**, nhưng **cảnh báo**: `probstats` chỉ chứa bảng công thức (`lessonIds: []`), không chứa bài giảng tuần — nếu merge thẳng vào `seed.json` sẽ ghi đè mất liên kết `group.lessonIds`! |
| `01-Original/Calculus2_Signals.json` | 1,959,242 bytes | **Không** (sai schema) | **Có** (chứa đầy đủ cả 3 môn, 30 bài, 262 câu hỏi; **nhưng** 241 câu XSTK không có trường `solution` riêng) |
| **Gộp chuẩn qua adapter** (`combined-candidate-v1.json`) | — | — | **Có — Sẵn sàng chuẩn bị tích hợp** (giữ nguyên toàn bộ nội dung cả 2 file, không dán dính Sổ tay vào Tuần 1, giữ 21 câu GT2/TH&HT có đủ lời giải) |

> **Phát hiện quan trọng về tên file:**  
> Tên hai file đang bị **đảo/gây hiểu nhầm** so với nội dung thực tế bên trong:
> - `XSTK.json` (89 KB): chứa **12 mục công thức XSTK** (`rawMarkdown = 0`, `summary = 29,960 ký tự`, `questions = 0`) + **Giải tích 2** (`13 câu có lời giải`) + **Tín hiệu & Hệ thống** (`8 câu có lời giải`).
> - `Calculus2_Signals.json` (1.96 MB): thực chất là **bản đầy đủ của cả 3 môn** — gồm **14 tuần bài giảng XSTK (`1,092,170 ký tự rawMarkdown`) + 1 Sổ tay công thức (`34,298 ký tự`) + 241 câu hỏi XSTK + 81,179 ký tự `summary` XSTK** + **Giải tích 2 & Tín hiệu & Hệ thống giống hệt 100% `XSTK.json`** (`exact_equal = True`).

---

## 2. Sai lệch schema giữa JSON gốc và LMS (`schemaVersion: 1`)

Cả hai file gốc đều dùng **schema EOS cũ**, còn LMS hiện tại dùng **Learning Hub schema v1**:

| Thành phần | Schema gốc (EOS legacy) | Schema LMS (`Learning Hub v1`) | Ảnh hưởng |
| --- | --- | --- | --- |
| Gốc JSON | `{ subjects, activeSubjectId, activeWeekIndex }` | `{ schemaVersion: 1, courses, groups, lessons, exerciseSets, questions }` | Bị `inspectBackupPayload()` / `mergeImport()` từ chối ngay từ bước kiểm tra `schemaVersion` |
| Học phần | `subjects[]` (`{ id, name, weeks }`) | `courses[]` (`{ id, name, shortName, description, groupIds, overview }`) | Thiếu `shortName`, `description`, `groupIds`, `overview` |
| Phân cấp nhóm | Không tách bảng `groups`; gộp chung trong `weeks[]` | Bảng `groups[]` riêng (`{ id, courseId, title, lessonIds, exerciseSetIds, overviewMarkdown }`) | Cần ánh xạ 11 nhóm XSTK (`mat-g01`..`mat-g10`, không ép thành tuần) và 7/8 chương GT2/TH&HT |
| Bài học | `weeks[]` (`{ title, fileName, rawMarkdown, summary, questions, noted }`) | `lessons[]` (`{ id, courseId, title, weekNumber, fileName, rawMarkdown, summary, noted, source }`) | Thiếu `id`, `courseId`, `weekNumber`; riêng `XSTK.json` có `rawMarkdown = ""` ở cả 12 mục `probstats` |
| Bộ bài tập | Không có thực thể `exerciseSets` riêng | `exerciseSets[]` (`{ id, courseId, groupId, title, questionIds }`) | Phải gom câu hỏi theo tuần/chương thành các bộ bài tập ổn định |
| Câu hỏi | `{ text, solution }` lồng trong `week.questions[]` | `{ id, prompt, solution, type, lessonId }` | Đổi khóa `text` → `prompt`, bổ sung `id`, `type: "written"`, `lessonId` |

---

## 3. So sánh số lượng bản ghi (Sau khi chuyển đổi & gộp thử)

| Bộ dữ liệu | Courses | Groups | Lessons | Exercise Sets | Questions | Câu rỗng `prompt` | Câu rỗng `solution` | Lỗi tham chiếu |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `seed.json` hiện tại (baseline) | 3 | 26 | 29 | 11 | 11 | 0 | 0 | 0 |
| `xstk-converted-v1.json` (từ `XSTK.json`) | 3 | 26 | 15 | 13 | 21 | 0 | 0 | 0 |
| `calc2-signals-converted-v1.json` (từ `Calculus2_Signals.json`) | 3 | 27 | 30 | 27 | 262 | 0 | 241 | 0 |
| `combined-candidate-v1.json` (adapter gộp cả 2 file) | 3 | 27 | 30 | 27 | 262 | 0 | 241 | 0 |
| `seed.json` + `mergeImport(combined-candidate-v1.json)` | 3 | 27 | 30 | **38** | **273** | 0 | 241 | 0 |

### Phân bổ câu hỏi trong `combined-candidate-v1.json`
- **Xác suất & Thống kê (`probstats`)**: **241 câu** từ W1–W7, W9–W15 (14 bộ `eos-xstk-wXX-set`). Toàn bộ **241/241 câu có `solution: ""`**.
- **Giải tích 2 (`calc2`)**: **13 câu** từ Chương 1–6 (6 bộ `calc2-set-01..06`). **13/13 câu có đầy đủ lời giải**.
- **Tín hiệu & Hệ thống (`signals`)**: **8 câu** từ Chương 1–7 (7 bộ `signals-set-01..07`). **8/8 câu có đầy đủ lời giải**.
- **11 câu thực hành cũ trong `seed.json`** (`mat1052-1-practice`..`mat1052-11-practice`): không có trong 2 file gốc, nhưng khi dùng `mergeImport()` vẫn được bảo toàn đầy đủ → tổng **38 bộ / 273 câu**.

---

## 4. Nội dung bị mất/bị gộp lỗi ở `seed.json` cũ & các hạn chế còn lại

### A. Những gì `seed.json` cũ trước đây đã bỏ sót hoặc ghép sai
1. **Thiếu 21 câu hỏi có lời giải của GT2 (13 câu) & TH&HT (8 câu)**: có đầy đủ trong cả `XSTK.json` và `Calculus2_Signals.json`, nhưng `seed.json` hiện tại có `0` bộ bài tập cho 2 môn này.
2. **Thiếu toàn bộ `summary` công thức**:
   - Giải tích 2: **15,934 ký tự** công thức/trọng tâm chương bị bỏ khỏi `seed.json`.
   - Tín hiệu & Hệ thống: **12,523 ký tự** công thức/trọng tâm chương bị bỏ khỏi `seed.json`.
   - XSTK (tóm tắt theo tuần W1–W15 + Sổ tay): **81,179 ký tự** `summary` bị bỏ khỏi `seed.json`.
3. **Thiếu 241 câu hỏi bài giảng XSTK** có trong `Calculus2_Signals.json`.
4. **Ghép nhầm nội dung trong `seed.json` cũ**:
   - `mat1052-week-01` bị ghép dính **34,298 ký tự** Sổ tay công thức vào cuối Tuần 1 (`56,969` → `91,274` ký tự).
   - `mat-g01` bị ghép dính bảng công thức **Nhóm 10** (`2,136` ký tự) vào cuối `overviewMarkdown` của Nhóm 1 (`2,068` → `4,206` ký tự).
   - *Lưu ý:* 12 tuần XSTK còn lại (W2–W7, W9–W15) trong `Calculus2_Signals.json` **khớp chính xác 100%** với `seed.json`.

### B. Nội dung chưa được hỗ trợ đầy đủ hoặc còn thiếu trong file nguồn
1. **241 câu hỏi XSTK không có lời giải ghép cặp trong trường `solution`**:
   - Trong `Calculus2_Signals.json`, cả 241 câu hỏi XSTK đều có `solution: ""`.
   - Các đáp án tương ứng vẫn nằm rải rác bên trong các khối `<details><summary>` trong `rawMarkdown` bài giảng (riêng W1–W5 có 106 câu khớp mã `W01..W05` gần thẻ `<details>`; W6–W15 dùng tiêu đề `### Ví dụ N` không gắn mã `WXX-QYY`).
   - Adapter **không tự bịa lời giải** và giữ nguyên `solution: ""`.
2. **Hiển thị `lesson.summary` trong giao diện `StudyRoom.tsx` hiện tại**:
   - `Lesson.summary` được lưu đầy đủ trong IndexedDB nhưng trình đọc `StudyRoom.tsx` mới chỉ render `lesson.rawMarkdown`.
   - Trong adapter tạm, `summary` của GT2 & TH&HT đã được đặt đồng thời vào `group.overviewMarkdown` (hiển thị được ngay trong trang `CourseDetail` ở mục *"Tóm tắt công thức & trọng tâm nhóm"*), còn `summary` theo tuần của XSTK được giữ nguyên ở `lesson.summary` (cần bổ sung hiển thị khi tích hợp).
3. **36 đường dẫn ảnh `figures/...`** trong `rawMarkdown` XSTK vẫn không có file ảnh đi kèm trong workspace.
4. **Rủi ro khi import lẻ `xstk-converted-v1.json` lên `seed.json` cũ**:
   - Do `XSTK.json` chỉ có bảng công thức XSTK (`lessonIds: []`), hàm `mergeImport()` dùng `bulkPut()` sẽ ghi đè `mat-g01.lessonIds`..`mat-g10.lessonIds` thành `[]` (dù 14 bản ghi bài học vẫn còn nguyên). Đã chứng minh bằng unit test tự động.
   - **Biện pháp khi tích hợp:** Chỉ dùng `combined-candidate-v1.json` (hoặc nâng cấp `mergeImport()` hợp nhất `lessonIds`/`exerciseSetIds` thay vì ghi đè bằng mảng rỗng).
5. **Toàn văn PDF GT2 & TH&HT**: cả hai file JSON gốc chỉ có `rawMarkdown` tóm tắt ngắn (1,626 và 1,698 ký tự) tham chiếu slide PDF, nhưng lại có **`summary` công thức rất đầy đủ** (15,934 và 12,523 ký tự) mà trước đây `seed.json` bị thiếu.

---

## 5. Kết quả kiểm thử cô lập

### 5.1 Chạy adapter chuyển đổi
- Script: `04-Project/import-adapter/adapt_legacy_json.mjs`
- Dữ liệu đã xuất (tách biệt hoàn toàn khỏi `public/data/seed.json`):
  - `04-Project/import-adapter/out/xstk-converted-v1.json`
  - `04-Project/import-adapter/out/calc2-signals-converted-v1.json`
  - `04-Project/import-adapter/out/combined-candidate-v1.json`
- Kết quả validate khóa ngoại & ID duy nhất: **0 lỗi tham chiếu** trên cả 3 file xuất.

### 5.2 Kiểm thử trên `fake-indexeddb` cô lập
- File test: `02-Recovered/learning-hub/tests/import_adapter.test.ts`
- Lệnh: `npx vitest run tests/import_adapter.test.ts`
- Kết quả: **5/5 tests passed (112ms)**:
  1. Xác nhận 2 file gốc bị `inspectBackupPayload()` từ chối đúng như lỗi người dùng gặp.
  2. Import `xstk-converted-v1.json` vào DB cô lập: 3 môn, 26 nhóm, 15 bài, 13 bộ, 21 câu (0 câu rỗng lời giải).
  3. Import `calc2-signals-converted-v1.json` vào DB cô lập: 3 môn, 27 nhóm, 30 bài, 27 bộ, 262 câu; tách sạch Sổ tay (`34,298` ký tự) khỏi Tuần 1 (`56,969` ký tự); giữ đầy đủ `summary` GT2/TH&HT; cả 3 môn đều có nhóm và bài học hợp lệ; giữ trung thực 241 câu XSTK rỗng `solution`.
  4. `mergeImport(combined-candidate-v1.json)` lên bản sao `seed.json`: bảo toàn 11 bộ / 11 câu cũ + thêm 27 bộ / 262 câu mới = **38 bộ / 273 câu**, không xóa bản ghi cũ.
  5. Tái hiện và xác nhận rủi ro ghi đè `group.lessonIds = []` nếu import riêng `xstk-converted-v1.json` lên `seed.json`.

### 5.3 Kiểm tra an toàn dữ liệu gốc
- `01-Original/XSTK.json`: không thay đổi (`89,827` bytes, `LastWriteTime` giữ nguyên `12/29/2026 2:23:27 AM`).
- `01-Original/Calculus2_Signals.json`: không thay đổi (`1,959,242` bytes, `LastWriteTime` giữ nguyên `12/29/2026 4:22:18 AM`).
- `02-Recovered/learning-hub/public/data/seed.json`: không thay đổi (`2,761,215` bytes, `LastWriteTime` giữ nguyên `12/29/2026 3:41:50 AM`).
- Database production trên trình duyệt: không bị đụng tới.

---

## 6. Trạng thái sẵn sàng & khuyến nghị bước tiếp theo

Dữ liệu đã được chuyển đổi và kiểm chứng **an toàn** trong `04-Project/import-adapter/out/combined-candidate-v1.json` (giữ nguyên toàn bộ **11 nhóm công thức XSTK**, **14 bài giảng W1–W15**, **1 Sổ tay riêng**, **13 câu GT2 có lời giải**, **8 câu TH&HT có lời giải**, và **241 câu XSTK từ bài giảng**).

**Khuyến nghị trước khi tích hợp vào production `seed.json`:**
1. Bổ sung hiển thị `lesson.summary` trong `StudyRoom.tsx` để hiện toàn bộ **81,179 ký tự** tóm tắt công thức tuần XSTK và **28,457 ký tự** tóm tắt GT2/TH&HT ngay trong bài học.
2. Cập nhật `ExerciseLibrary` / `QuizArena` hiển thị rõ trạng thái *"Chưa có lời giải tách riêng (xem trong bài học)"* cho các câu có `solution: ""` thay vì khung lời giải trống.
3. Quyết định giữ hay bỏ **11 câu thực hành cũ** (`mat1052-1-practice..11-practice`) khi tích hợp `combined-candidate-v1.json` (hiện `mergeImport` giữ lại cả hai).
4. **Không** import trực tiếp `xstk-converted-v1.json` lẻ vào `seed.json`; nên sửa `mergeImport()` hợp nhất `lessonIds`/`exerciseSetIds` thay vì ghi đè bằng mảng rỗng.
5. Không tự động tái tạo nội dung XSTK từ PDF ở bước này vì dữ liệu JSON gốc đã chứa đầy đủ bài giảng Markdown.
