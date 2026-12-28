# Final Pre-Integration Audit Report

**Ngày kiểm tra:** 2026-12-29  
**Trạng thái:** **ĐẠT (READY FOR MIGRATION)** — Đã sao lưu seed production và chuẩn bị migration ở chế độ DRY RUN. **Chưa** ghi đè `public/data/seed.json` và **chưa** thay đổi IndexedDB production.

---

## 1. Kiểm tra phân cấp 3 khóa học (`Course › Group › Lessons`)

| Khóa học | `id` | Số nhóm (`groups`) | Số bài (`lessons`) | Số bộ bài tập (`exerciseSets`) | Tổng câu hỏi (`questions`) | Trạng thái |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| **Xác suất & Thống kê** | `probstats` | **12** (11 nhóm kiến thức + 1 nhóm `mat-handbook`) | **15** (14 bài W1–W15 + 1 Sổ tay riêng) | **14** (combined) / **25** (sau merge với 11 bộ cũ) | **241** (combined) / **252** (sau merge) | PASS |
| **Giải tích 2** | `calc2` | **7** (Chương 1–6 + Tổng hợp) | **7** | **6** | **13** (13/13 có lời giải) | PASS |
| **Tín hiệu & Hệ thống** | `signals` | **8** (Chương 1–7 + Tổng hợp) | **8** | **7** | **8** (8/8 có lời giải) | PASS |
| **TỔNG (`combined-candidate-v1.json`)** | — | **27** | **30** | **27** | **262** | **0 lỗi tham chiếu** |
| **TỔNG (`production-seed-staged-v1.json`)** | — | **27** | **30** | **38** | **273** | **0 lỗi tham chiếu** |

- 11 nhóm XSTK gốc (`mat-g01`..`mat-g10`, gồm `4a` và `4b`) được giữ nguyên; các bài học dùng chung (`W6`, `W7`, `W11`) chỉ tham chiếu qua `lessonIds`, không nhân bản và không ép thành tuần.

---

## 2. Xác minh ranh giới nội dung (Sổ tay & Nhóm 10)

- **Tuần 1 XSTK (`mat1052-week-01`)**: `56,969` ký tự. **Không** còn bị dán dính Sổ tay công thức (`Sổ tay Tổng hợp Công thức, Ý nghĩa & Trường hợp Áp dụng` = `false`).
- **Sổ tay công thức (`mat1052-handbook`)**: tách riêng ở nhóm `mat-handbook`, `rawMarkdown = 34,298` ký tự, `summary = 8,399` ký tự.
- **Nhóm 1 (`mat-g01`)**: `overviewMarkdown = 2,068` ký tự. **Không** còn bị ghép dính `### Nhóm 10` hoặc `Gradient Descent (MSE)` (`false`).
- **Nhóm 10 (`mat-g10`)**: `overviewMarkdown = 2,136` ký tự, tách bạch đầy đủ.

---

## 3. Trích xuất đáp án gốc từ `<details>` trong Markdown XSTK

Phát hiện **205/241** câu hỏi XSTK trong file nguồn có khối `<details><summary>...</summary>...</details>` nhúng trực tiếp trong trường `prompt` (bao gồm 3 câu bị cắt thiếu thẻ đóng `</details>` được mở rộng lại chính xác từ `rawMarkdown`), và **11/241** câu có khối `<details>` nằm ngay sau `prompt` (trước câu hỏi tiếp theo và không vượt qua tiêu đề `## `).

Đã cập nhật `04-Project/import-adapter/adapt_legacy_json.mjs` để tách **nguyên văn** (không tự bịa, không suy diễn):

| Nguồn đáp án | Số lượng câu |
| --- | ---: |
| Tách từ `<details>` ngay trong `prompt` (gồm 3 câu khôi phục thẻ đóng từ `rawMarkdown`) | **205** |
| Tách từ `<details>` ngay sau `prompt` trong `rawMarkdown` | **11** |
| Giữ rỗng trung thực (không có khối `<details>` trong vùng câu hỏi gốc) | **25** |
| Câu GT2 gốc có lời giải (`source-json`) | **13 / 13** |
| Câu TH&HT gốc có lời giải (`source-json`) | **8 / 8** |
| Câu thực hành cũ từ `seed.json` (`mat1052-*-practice`) sau merge | **11 / 11** |
| **Tổng câu đã có lời giải (`production-seed-staged-v1.json`)** | **248 / 273** |
| **Tổng câu còn thẻ `<details>` thô trong `prompt`** | **0** |

> 3 câu bị cắt thẻ đóng `</details>` đã được xử lý sạch từ `rawMarkdown`: `eos-xstk-w02-q24`, `eos-xstk-w05-q04`, `eos-xstk-w07-q25`.

---

## 4. Cập nhật hiển thị trong ứng dụng (không thay đổi thiết kế UI)

1. **`src/features/StudyRoom.tsx`**: Đã bổ sung hiển thị **`lesson.summary`** bằng khối thu gọn *"Tóm tắt công thức & trọng tâm bài học"* (tự động mở sẵn với các bài có `rawMarkdown < 1000` ký tự như GT2 và TH&HT để người học thấy ngay toàn bộ công thức).
2. **`src/features/ExerciseLibrary.tsx` & `src/features/QuizArena.tsx`**:
   - Render `prompt` bằng `<Markdown>` để hiển thị đúng công thức KaTeX, bảng GFM và mã lệnh trong 241 câu XSTK, 13 câu GT2, 8 câu TH&HT.
   - Hiển thị thông báo trung thực khi `solution` rỗng (*"Câu hỏi này chưa có lời giải tách riêng trong dữ liệu nguồn..."*) thay vì khung trống.

---

## 5. Kết quả kiểm thử & build

Chạy trên `02-Recovered/learning-hub`:

- `npm run typecheck` (`tsc -b`): **PASS** (0 lỗi)
- `npm test` (Vitest + `fake-indexeddb`): **2 test files passed · 18/18 tests passed**
  - `tests/lms.test.ts`: **12/12 passed**
  - `tests/import_adapter.test.ts`: **6/6 passed** (bao gồm kiểm chứng 14 tuần + Sổ tay tách riêng, ranh giới W1/Nhóm 1, 216/241 XSTK + 13/13 GT2 + 8/8 TH&HT có lời giải, 0 thẻ `<details>` còn sót trong `prompt`, merge bảo toàn 38 bộ / 273 câu / mọi ID cũ, và tái hiện cảnh báo ghi đè nếu import lẻ `xstk-converted-v1.json`)
- `npm run test:seed` (`python tests/check_seed.py`): **OK** (trên `seed.json` hiện tại)
- `npm run build` (`tsc -b && vite build`): **PASS** (3.18s)

---

## 6. Chuẩn bị Migration an toàn (CHƯA THỰC THI)

- **Bản sao lưu seed production hiện tại**: `04-Project/migration-staging/seed.v1.0.backup.json`
  - SHA256 `public/data/seed.json`: `ea053d71eac62b3ab42f28cc082a5dbc9555d542c4b3d9c4e505ecfb04c0cfaf`
  - SHA256 backup: `ea053d71eac62b3ab42f28cc082a5dbc9555d542c4b3d9c4e505ecfb04c0cfaf` (**MATCH = True**)
- **Bản ứng viên đã gộp sẵn (stage)**: `04-Project/import-adapter/out/production-seed-staged-v1.json`
  - SHA256: `7e3961df35fd180c91c465fb564da10bb5b240becf9653bcd60b7bee5ccb8789`
  - Đã bảo toàn **100% ID cũ** (gồm 11 bộ `mat1052-*-practice` & 11 câu cũ), gộp `group.exerciseSetIds` theo phép hợp để toàn bộ **38 bộ bài tập / 273 câu hỏi** đều có liên kết hợp lệ.
- **Script migration**: `04-Project/migration-staging/apply_migration.mjs`
  - Đã chạy thử ở chế độ **DRY RUN** thành công. Chỉ ghi vào `public/data/seed.json` khi chạy kèm cờ `--apply`.

---

## 7. Blocker & lưu ý còn lại (không chặn tích hợp)

1. **25 câu hỏi XSTK chưa có lời giải trong JSON nguồn** (do không có thẻ `<details>` đi kèm trong vùng câu hỏi gốc; đã hiển thị thông báo rõ ràng trong UI, không bịa lời giải).
2. **36 ảnh `figures/...`** trong markdown XSTK vẫn chưa có file ảnh đi kèm trong bản khôi phục.
3. **Không dùng `xstk-converted-v1.json` lẻ** để import vào production vì `lessonIds: []` sẽ ghi đè liên kết nhóm XSTK cũ (đã xác minh bằng unit test).
4. **Cập nhật script `tests/check_seed.py` khi áp dụng migration**: sau khi migration sang `30 lessons / 12 probstats groups (11 nhóm + Sổ tay) / 38 sets / 273 questions`, các assert cứng cũ (`==14`, `==11`) trong `check_seed.py` cần được cập nhật tương ứng.
5. **Tác động tới trình duyệt đang có dữ liệu cũ**: vì `seedDatabase()` chỉ seed khi `db.courses.count() === 0`, người dùng đã mở app trước đó cần nhập `production-seed-staged-v1.json` qua nút **Cài đặt → Nhập / Khôi phục JSON** (chế độ *Hợp nhất an toàn*) để nhận 273 câu hỏi mới mà không mất ghi chú/tiến độ cá nhân.
