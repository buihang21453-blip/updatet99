# T99 V8.3 — Name First

Lần đầu Client mở:
1. Bắt buộc nhập Tên người dùng.
2. Tên + HWID + tên máy gửi lên server.
3. Web Admin hiển thị Tên người dùng ở tab CHỜ KÍCH HOẠT.
4. Admin dựa vào tên để Kích hoạt / Đặt hạn / Thu hồi.

Nếu đã dùng database cũ, chạy trong Supabase SQL Editor:

```sql
alter table public.device_requests
add column if not exists customer_name text;
```

# T99 V8.1 — Realtime License Lock

- Client kiểm tra license định kỳ mỗi 5 giây.
- Thu hồi trên Web → Client khóa UPDATE gần như ngay lập tức.
- Khi bấm UPDATE, Client xác thực license lại trước khi tải file.
- Signed URL khuyến nghị: `T99_SIGNED_URL_TTL_SECONDS=60`.

# T99 V8

Dashboard thao tác rút gọn:
- Kích hoạt
- Đặt hạn
- Thu hồi
- Reset máy

# T99 V7 — License Management Dashboard

Web `https://updatet99.vercel.app` quản lý trực tiếp:

- Xem toàn bộ License.
- Tên khách / tên máy / HardwareID.
- Ngày kích hoạt.
- Ngày hết hạn.
- Lần online gần nhất.
- Gia hạn +30 ngày.
- Gia hạn +90 ngày.
- Đặt ngày hết hạn tùy ý.
- Thu hồi License.
- Mở lại License.
- Reset HardwareID.
- Copy Key.
- Xóa License.
- Xem máy đang chờ cấp.
- Cấp Key trực tiếp theo HardwareID.
- Đồng bộ EDIT từ Supabase.

**Thu hồi** nên dùng khi chỉ muốn khóa khách tạm thời.
**Xóa** là xóa vĩnh viễn License khỏi database.

# T99 V6 — Sync EDIT từ Supabase + Client tối giản

## Web Admin
Dashboard có thêm **ĐỒNG BỘ EDIT TỪ SUPABASE**.

Workflow:
1. Upload/Replace `EDIT00000000` trong bucket `pes-updates`.
2. Mở `https://updatet99.vercel.app`.
3. Bấm **ĐỒNG BỘ EDIT TỪ SUPABASE**.
4. Server tự:
   - tải file từ private Storage,
   - tính SHA-256,
   - lấy dung lượng,
   - sinh version,
   - ghi `pes_updates`,
   - đặt bản mới thành active.
5. Client sẽ thấy `Server có bản EDIT để cập nhật.`

Nếu file không đổi SHA-256, server không tạo bản metadata thừa.

## Client V6
Giao diện chỉ còn:
- T99 PES 2021 UPDATE
- Server chưa/có bản EDIT để cập nhật.
- UPDATE

HWID, License, PES2021.exe, Save đều chạy ngầm.

# T99 v5 — Auto License từ Web

## Flow khách hàng
1. Khách mở Tool.
2. HardwareID tự xuất hiện trên Dashboard.
3. Admin bấm **Cấp Key** trên Web.
4. Client đang mở tự kiểm tra server mỗi 5 giây.
5. Client tự nhận License Key, tự lưu vào `%APPDATA%`.
6. Client tự xác thực License và tải thông tin bản Update.
7. Khách KHÔNG cần nhập License Key.

Nếu Admin đã cấp License trước đó, lần sau mở Tool Client tự nhận lại ngay.

# T99 v4 — Sửa Unauthorized + đăng nhập web bằng 111111

## Lỗi đã sửa
Bản trước có lỗi biến môi trường bị đổi thành `T99_T99_...`.
v4 dùng đúng:
- `T99_SUPABASE_URL`
- `T99_SUPABASE_SECRET_KEY`
- `T99_SUPABASE_BUCKET`
- `T99_SIGNED_URL_TTL_SECONDS`
- `T99_ADMIN_SECRET`

## Đăng nhập Dashboard
Thêm biến Vercel:
`T99_WEB_PASSWORD=111111`

Mở `https://updatet99.vercel.app`, chỉ nhập `111111`.

Sau khi đăng nhập, server đặt **HttpOnly Secure Cookie** có thời hạn 30 ngày.
Cùng trình duyệt đó sẽ tự đăng nhập lại cho tới khi:
- hết 30 ngày,
- bấm Đăng xuất,
- xóa cookie/dữ liệu trang.

`T99_ADMIN_SECRET` vẫn phải là chuỗi mạnh và chỉ nằm trong Vercel.

# T99 v3 — Web HWID + Cấp License trực tiếp

## Flow mới

1. Khách mở Client v3.
2. Client gửi **HardwareID SHA-256** và tên máy tới `/api/register-device`.
3. Admin mở `https://updatet99.vercel.app`.
4. Nhập `T99_ADMIN_SECRET`.
5. Danh sách máy khách xuất hiện tự động.
6. Bấm **Cấp Key** ngay trên dòng của khách.
7. Chọn số ngày và tạo License.
8. License được bind trực tiếp với HardwareID đã chọn.
9. Client v3 khi mở lại sẽ tự nhận Key từ server nếu admin đã cấp key cho HardwareID đó.

## Bắt buộc khi nâng từ v2

Chạy lại `supabase.sql` trong Supabase SQL Editor để tạo bảng `device_requests`.

# T99 v2 — Cách cấp License nhanh

1. Deploy ZIP này lên GitHub/Vercel.
2. Điền 5 Environment Variables `T99_...`.
3. Chạy `T99_License_Admin.py` trên máy của bạn.
4. Nhập `T99_ADMIN_SECRET`.
5. Nhập tên khách + số ngày → bấm **TẠO LICENSE**.
6. Gửi Key vừa tạo cho khách.
7. Khách nhập Key vào `T99_PES2021_Update_Client_v2.py` ở lần đầu.
8. Key tự bind vào HardwareID của máy khách.

Quản lý:
- **Gia hạn**: nhập Key + số ngày.
- **Thu hồi**: Key bị khóa ngay lần kiểm tra tiếp theo.
- **Reset HWID**: dùng khi khách đổi máy.

# QUAN TRỌNG

File ZIP này đã được đóng gói **không có thư mục bọc ngoài**.
Khi giải nén hoặc upload lên GitHub, các file như `package.json`, `vercel.json`, `api/`, `lib/`, `T99.evn` phải nằm ngay ở root repository.

> `T99.evn` chỉ là file mẫu để bạn copy biến vào Vercel. Không commit secret thật lên GitHub.

# PES 2021 Update + License + HardwareID

## Kiến trúc

Máy khách chỉ cần Tool.

Tool:
1. tự tìm PES2021.exe;
2. tự tìm Save;
3. tạo HardwareID SHA-256 từ UUID/BIOS/Mainboard/MachineGuid;
4. kích hoạt License Key ở lần đầu;
5. License được bind với HardwareID;
6. server kiểm tra active + expiry + HWID;
7. nếu hợp lệ server mới cấp Signed URL tạm thời;
8. Tool tải EDIT00000000;
9. kiểm tra SHA-256;
10. backup EDIT cũ;
11. update file mới.

## Bước 1 — Supabase

### Database
Mở SQL Editor và chạy `supabase.sql`.

### Storage
Tạo bucket:

`pes-updates`

Để **Private**.

Upload:

`EDIT00000000`

## Bước 2 — Vercel Environment Variables

Trong Project > Settings > Environment Variables:

```text
T99_SUPABASE_URL=https://xxxxx.supabase.co
T99_SUPABASE_SECRET_KEY=sb_secret_xxxxxxxxx
T99_SUPABASE_BUCKET=pes-updates
T99_SIGNED_URL_TTL_SECONDS=300
T99_ADMIN_SECRET=TU_TAO_MOT_CHUOI_BI_MAT_RAT_DAI
```

Sau khi đổi Environment Variables phải redeploy.

## Bước 3 — GitHub / Vercel

Upload toàn bộ nội dung ZIP này vào root repository, KHÔNG bọc thêm thư mục ngoài.

Import repo đó vào Vercel và Deploy.

## Bước 4 — Client

Mở `PES2021_Update_Client.py`.

Sửa:

```python
SERVER_URL = "https://YOUR-PROJECT.vercel.app"
```

thành domain Vercel thật.

Sau đó chạy file `.py` để test.

## Cơ chế License

### Key mới
Admin tạo key với thời hạn, ví dụ 30 ngày.

### Lần đầu khách dùng
Khách nhập Key.
Server bind Key với HardwareID của máy đó.

### Lần sau
Tool nhớ Key trong `%APPDATA%\PES2021_Update_Tool\client.json`.

### Khách copy Key sang máy khác
Server trả `HWID_MISMATCH`.

### Hết hạn
Server trả `EXPIRED`.

### Thu hồi
`is_active=false`, Tool không tải được EDIT nữa.

### Đổi máy
Admin dùng reset-hwid, sau đó khách kích hoạt lại trên máy mới.

## Lưu ý bảo mật

- Không đưa `T99_SUPABASE_SECRET_KEY` vào Client.
- Không đưa `T99_ADMIN_SECRET` vào Client.
- Bucket để Private.
- Signed URL chỉ được server cấp sau khi License hợp lệ.
- Client kiểm tra SHA-256 trước và sau khi chép.
- Đây là cơ chế licensing thực dụng; không có DRM client-side nào tuyệt đối không thể bị reverse-engineer.
