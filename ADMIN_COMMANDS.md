# PES 2021 Update — lệnh quản trị nhanh

Thay:

- `https://YOUR-PROJECT.vercel.app` bằng domain Vercel.
- `YOUR_T99_ADMIN_SECRET` bằng T99_ADMIN_SECRET của bạn.

## 1. Tạo key 30 ngày

```powershell
$body = @{
  days = 30
  customer_name = "Khach A"
  note = "Goi 1 thang"
} | ConvertTo-Json

Invoke-RestMethod `
  -Method POST `
  -Uri "https://YOUR-PROJECT.vercel.app/api/admin/create-license" `
  -Headers @{"x-admin-secret"="YOUR_T99_ADMIN_SECRET"} `
  -ContentType "application/json" `
  -Body $body
```

## 2. Thu hồi key

```powershell
$body = @{
  license_key = "PES-XXXXX-XXXXX-XXXXX-XXXXX"
} | ConvertTo-Json

Invoke-RestMethod `
  -Method POST `
  -Uri "https://YOUR-PROJECT.vercel.app/api/admin/revoke-license" `
  -Headers @{"x-admin-secret"="YOUR_T99_ADMIN_SECRET"} `
  -ContentType "application/json" `
  -Body $body
```

## 3. Gia hạn thêm 30 ngày

```powershell
$body = @{
  license_key = "PES-XXXXX-XXXXX-XXXXX-XXXXX"
  days = 30
} | ConvertTo-Json

Invoke-RestMethod `
  -Method POST `
  -Uri "https://YOUR-PROJECT.vercel.app/api/admin/extend-license" `
  -Headers @{"x-admin-secret"="YOUR_T99_ADMIN_SECRET"} `
  -ContentType "application/json" `
  -Body $body
```

## 4. Reset HardwareID để khách đổi máy

```powershell
$body = @{
  license_key = "PES-XXXXX-XXXXX-XXXXX-XXXXX"
} | ConvertTo-Json

Invoke-RestMethod `
  -Method POST `
  -Uri "https://YOUR-PROJECT.vercel.app/api/admin/reset-hwid" `
  -Headers @{"x-admin-secret"="YOUR_T99_ADMIN_SECRET"} `
  -ContentType "application/json" `
  -Body $body
```

## 5. Publish EDIT mới

Tính SHA256:

```powershell
Get-FileHash .\EDIT00000000 -Algorithm SHA256
```

Sau đó upload `EDIT00000000` vào bucket private `pes-updates`, rồi:

```powershell
$body = @{
  version = "2026.08.18.01"
  storage_path = "EDIT00000000"
  sha256 = "DAN_SHA256_VAO_DAY"
  size_bytes = 12345678
  notes = "Cap nhat chuyen nhuong moi"
} | ConvertTo-Json

Invoke-RestMethod `
  -Method POST `
  -Uri "https://YOUR-PROJECT.vercel.app/api/admin/publish-update" `
  -Headers @{"x-admin-secret"="YOUR_T99_ADMIN_SECRET"} `
  -ContentType "application/json" `
  -Body $body
```
