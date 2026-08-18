T99 V8.4

QUAN TRỌNG - chạy một lần trong Supabase SQL Editor:

alter table public.device_requests
add column if not exists customer_name text;

Sau đó deploy toàn bộ ZIP Server V8.4 lên GitHub/Vercel.

Thay đổi:
- Client gửi Tên người dùng + HWID + tên máy.
- Server lưu customer_name.
- Nếu License đã tồn tại, tên mới từ Client tự đồng bộ vào License cũ.
- Web chỉ hiển thị thông tin cần thiết:
  Tên người dùng / Trạng thái / Hết hạn / Online / Thao tác.
- Thao tác chính: Kích hoạt / Đặt hạn / Thu hồi / Reset máy.
- Không hiện Key, HardwareID, tên máy ở bảng chính.
