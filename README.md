# Các việc cần làm cùng PLoan

Trang web To-Do List đơn giản gồm trang đăng nhập và trang bảng công việc, có thể kết nối trực tiếp tới Google Sheet cá nhân thông qua Google Apps Script.

## 1. Cấu trúc file
- `index.html`: Trang chủ + form đăng nhập ("Các việc cần làm cùng PLoan").
- `todos.html`: Trang bảng công việc (chỉ vào được sau khi đăng nhập).
- `style.css`: Giao diện cơ bản, gọn gàng.
- `config.js`: Nơi lưu 2 tài khoản đăng nhập tạm thời trên FE và URL Google Apps Script.
- `auth.js`: Kiểm tra đăng nhập và chuyển hướng.
- `todos.js`: Thêm, tích hoàn thành, xóa công việc và đồng bộ Google Sheet.
- `google-apps-script.gs`: Mã dán vào Google Apps Script để đọc/ghi Google Sheet của bạn.

## 2. Tài khoản đăng nhập mặc định (trong `config.js`)
- Tài khoản 1: `ploan` / `ploan@2026`
- Tài khoản 2: `ban` / `ban@2026`

Bạn có thể mở `config.js` để đổi lại tài khoản, mật khẩu và tên hiển thị.

## 3. Cách liên kết với Google Sheet của bạn
1. Tạo hoặc mở một **Google Sheet** trên tài khoản Google của bạn.
2. Trên thanh menu, chọn **Tiện ích mở rộng (Extensions)** -> **Apps Script**.
3. Xóa code mẫu, copy toàn bộ nội dung file `google-apps-script.gs` dán vào và nhấn **Lưu**.
4. Nhấn **Triển khai (Deploy)** -> **Tùy chọn triển khai mới (New deployment)**:
   - Chọn loại: **Ứng dụng web (Web app)**
   - **Thực thi với tư cách (Execute as)**: `Tôi (Me)`
   - **Ai có quyền truy cập (Who has access)**: `Bất kỳ ai (Anyone)`
5. Cấp quyền truy cập Google Sheet khi được hỏi, sau đó copy **URL ứng dụng web** (`https://script.google.com/macros/s/.../exec`).
6. Mở file `config.js`, dán URL đó vào `GOOGLE_SCRIPT_URL`.
