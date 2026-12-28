# Learning Hub

Bản dựng mới theo concept đã chốt: **Ocean Workspace** cho Study, **RPG Academy** cho Quiz, sidebar layout, balanced motion, balanced priorities.

## Bắt đầu nhanh

### Xem bản preview độc lập
Mở `preview.html` bằng trình duyệt. File này không cần cài Node.js và có sẵn dữ liệu seed được nhúng trong file. Dữ liệu thao tác được lưu cục bộ trong trình duyệt.

### Chạy project React
Cần Node.js 20+ và npm, sau đó:

```bash
npm install
npm run dev
```

Build production:

```bash
npm run build
npm run preview
```

## Dữ liệu đã chuyển đổi

`public/data/seed.json` là dữ liệu Learning Hub schema v1, được chuyển từ bộ EOS/MAT1052 hiện có:

- Xác suất & Thống kê: 14 bài/tuần, 11 nhóm kiến thức. Tuần có thể được liên kết từ nhiều nhóm mà không nhân bản bài học.
- Giải tích 2: 7 chương.
- Tín hiệu & Hệ thống: 8 chương.
- Bài tập được gom theo nhóm, lời giải được giữ trong question records.

Cấu trúc học tập: **Course → Group → Lesson / Exercise Set → Question**.

## Import / Export

- Export tạo file JSON schema v1.
- Import kiểm tra schema và upsert theo ID ổn định.
- Bản ghi không có trong file import được giữ nguyên, không xóa môn học khác.
- Project React dùng IndexedDB qua Dexie. Preview độc lập dùng localStorage.

## Những phần đã hoạt động trong preview

- Dashboard, My Courses, nhóm → tuần → nội dung bài học.
- Bookmarks, Notes, tìm kiếm nhanh.
- Focus Mode có nút thoát và phím Escape.
- Quiz theo bộ bài tập của nhóm, xem lời giải, nhận XP.
- Quest Map, Achievements, Analytics cơ bản.
- Import / Export hợp nhất dữ liệu.

## Kiến trúc source

- `src/features`: chức năng theo từng domain.
- `src/components`: component dùng chung.
- `src/database`: Dexie schema, seed và merge import/export.
- `src/stores`: Zustand UI state.
- `src/types`: domain types.

## Ghi chú

Đây là foundation/MVP đầu tiên, chưa phải bản production hoàn chỉnh. Calendar, analytics nâng cao, streak theo ngày, đồng bộ cloud, quiz scoring trắc nghiệm và bộ quản lý âm thanh/VFX đầy đủ sẽ được triển khai ở các phase tiếp theo. SFX cũ chưa bị thay đổi; module âm thanh cần được nối riêng khi tích hợp vào build hoàn chỉnh.
