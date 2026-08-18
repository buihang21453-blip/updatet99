T99 V8.4.1 WEB FIX

Sửa lỗi trang trắng:
- V8.4 dùng id="login" đồng thời gán window.login=loginFn.
- Điều này làm biến login có thể trở thành function thay vì DOM element.
- showLogin() lỗi ngay khi tải trang => cả login và dashboard đều hidden.

V8.4.1:
- Đổi thành loginPanel / appPanel.
- Truy cập DOM bằng document.getElementById rõ ràng.
- Không phụ thuộc browser global variables từ id.
- Đã chạy node --check cho JavaScript: OK.

Không cần thay Client V8.4 chỉ vì lỗi web này.
