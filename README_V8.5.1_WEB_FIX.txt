T99 V8.5.1 WEB FIX

Lỗi V8.5:
- Thiếu CSS .hidden { display:none }
- Vì vậy Login và Dashboard cùng hiện một lúc.

V8.5.1:
- Thêm .hidden { display:none!important }
- Đồng bộ trạng thái aria-hidden.
- Đã kiểm tra JavaScript bằng node --check.
- Không cần thay Client V8.5.
