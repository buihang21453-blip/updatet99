import json
import urllib.request
import urllib.error
import tkinter as tk
from tkinter import ttk, messagebox

SERVER_URL = "https://updatet99.vercel.app"
APP_TITLE = "T99 License Admin"

def api_post(path, payload, admin_secret):
    url = SERVER_URL.rstrip("/") + path
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "x-admin-secret": admin_secret.strip(),
            "User-Agent": "T99-License-Admin/1.0"
        },
        method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            data = json.loads(e.read().decode("utf-8"))
        except Exception:
            data = {"ok": False, "message": f"HTTP {e.code}"}
        return e.code, data
    except Exception as e:
        return 0, {"ok": False, "message": str(e)}

class App(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title(APP_TITLE)
        self.geometry("720x575")
        self.resizable(False, False)

        self.secret_var = tk.StringVar()
        self.customer_var = tk.StringVar()
        self.days_var = tk.StringVar(value="30")
        self.note_var = tk.StringVar()
        self.key_var = tk.StringVar()
        self.status_var = tk.StringVar(value="Sẵn sàng")

        self.build()

    def build(self):
        try:
            ttk.Style(self).theme_use("vista")
        except Exception:
            pass

        root = ttk.Frame(self, padding=22)
        root.pack(fill="both", expand=True)

        ttk.Label(root, text="T99 LICENSE ADMIN", font=("Segoe UI", 20, "bold")).pack(anchor="w")
        ttk.Label(
            root,
            text="Tạo • Gia hạn • Thu hồi • Reset HardwareID",
            font=("Segoe UI", 10)
        ).pack(anchor="w", pady=(3, 16))

        sec = ttk.LabelFrame(root, text="Quyền Admin", padding=12)
        sec.pack(fill="x")
        ttk.Label(sec, text="T99_ADMIN_SECRET", width=18).grid(row=0, column=0, sticky="w")
        ttk.Entry(sec, textvariable=self.secret_var, show="●").grid(row=0, column=1, sticky="ew")
        sec.grid_columnconfigure(1, weight=1)

        create = ttk.LabelFrame(root, text="Tạo License mới", padding=12)
        create.pack(fill="x", pady=(12, 0))

        ttk.Label(create, text="Tên khách", width=13).grid(row=0, column=0, sticky="w", pady=5)
        ttk.Entry(create, textvariable=self.customer_var).grid(row=0, column=1, sticky="ew", pady=5)

        ttk.Label(create, text="Số ngày", width=13).grid(row=1, column=0, sticky="w", pady=5)
        ttk.Entry(create, textvariable=self.days_var).grid(row=1, column=1, sticky="ew", pady=5)

        ttk.Label(create, text="Ghi chú", width=13).grid(row=2, column=0, sticky="w", pady=5)
        ttk.Entry(create, textvariable=self.note_var).grid(row=2, column=1, sticky="ew", pady=5)

        create.grid_columnconfigure(1, weight=1)
        ttk.Button(create, text="TẠO LICENSE", command=self.create_license).grid(
            row=3, column=0, columnspan=2, pady=(10, 0), ipadx=35, ipady=5
        )

        manage = ttk.LabelFrame(root, text="Quản lý License", padding=12)
        manage.pack(fill="x", pady=(12, 0))

        ttk.Label(manage, text="License Key", width=13).grid(row=0, column=0, sticky="w", pady=5)
        ttk.Entry(manage, textvariable=self.key_var).grid(row=0, column=1, columnspan=3, sticky="ew", pady=5)

        ttk.Label(manage, text="Gia hạn", width=13).grid(row=1, column=0, sticky="w", pady=5)
        ttk.Entry(manage, textvariable=self.days_var, width=10).grid(row=1, column=1, sticky="w", pady=5)
        ttk.Label(manage, text="ngày").grid(row=1, column=2, sticky="w")

        ttk.Button(manage, text="Gia hạn", command=self.extend_license).grid(row=2, column=0, pady=(10,0), padx=4, sticky="ew")
        ttk.Button(manage, text="Thu hồi", command=self.revoke_license).grid(row=2, column=1, pady=(10,0), padx=4, sticky="ew")
        ttk.Button(manage, text="Reset HWID", command=self.reset_hwid).grid(row=2, column=2, pady=(10,0), padx=4, sticky="ew")

        manage.grid_columnconfigure(1, weight=1)

        out = ttk.LabelFrame(root, text="Kết quả", padding=12)
        out.pack(fill="both", expand=True, pady=(12, 0))

        self.output = tk.Text(out, height=8, font=("Consolas", 10), wrap="word")
        self.output.pack(fill="both", expand=True)

        ttk.Label(root, textvariable=self.status_var, anchor="center", font=("Segoe UI", 10, "bold")).pack(
            fill="x", pady=(10, 0)
        )

    def require_secret(self):
        if not self.secret_var.get().strip():
            messagebox.showwarning(APP_TITLE, "Hãy nhập T99_ADMIN_SECRET.")
            return False
        return True

    def log(self, data):
        self.output.delete("1.0", "end")
        if isinstance(data, dict):
            text = json.dumps(data, ensure_ascii=False, indent=2)
        else:
            text = str(data)
        self.output.insert("1.0", text)

    def create_license(self):
        if not self.require_secret():
            return
        try:
            days = int(self.days_var.get().strip() or "30")
        except Exception:
            messagebox.showerror(APP_TITLE, "Số ngày không hợp lệ.")
            return

        self.status_var.set("Đang tạo License...")
        self.update_idletasks()

        _, data = api_post(
            "/api/admin/create-license",
            {
                "days": days,
                "customer_name": self.customer_var.get().strip(),
                "note": self.note_var.get().strip()
            },
            self.secret_var.get()
        )
        self.log(data)

        if data.get("ok"):
            key = data.get("license_key", "")
            self.key_var.set(key)
            self.clipboard_clear()
            self.clipboard_append(key)
            self.status_var.set("✓ Đã tạo License và copy Key vào Clipboard")
            messagebox.showinfo(
                APP_TITLE,
                f"Đã tạo License!\n\n{key}\n\nKey đã được copy."
            )
        else:
            self.status_var.set("Tạo License thất bại")
            messagebox.showerror(APP_TITLE, data.get("message", "Lỗi server"))

    def extend_license(self):
        self.simple_action(
            "/api/admin/extend-license",
            {"license_key": self.key_var.get().strip(), "days": int(self.days_var.get() or 30)},
            "Đã gia hạn License"
        )

    def revoke_license(self):
        if not self.key_var.get().strip():
            messagebox.showwarning(APP_TITLE, "Nhập License Key cần thu hồi.")
            return
        if not messagebox.askyesno(APP_TITLE, "Thu hồi License này ngay?"):
            return
        self.simple_action(
            "/api/admin/revoke-license",
            {"license_key": self.key_var.get().strip()},
            "Đã thu hồi License"
        )

    def reset_hwid(self):
        if not self.key_var.get().strip():
            messagebox.showwarning(APP_TITLE, "Nhập License Key cần reset HWID.")
            return
        if not messagebox.askyesno(APP_TITLE, "Reset HardwareID để Key có thể kích hoạt trên máy khác?"):
            return
        self.simple_action(
            "/api/admin/reset-hwid",
            {"license_key": self.key_var.get().strip()},
            "Đã reset HardwareID"
        )

    def simple_action(self, path, payload, success):
        if not self.require_secret():
            return
        self.status_var.set("Đang xử lý...")
        self.update_idletasks()

        _, data = api_post(path, payload, self.secret_var.get())
        self.log(data)

        if data.get("ok"):
            self.status_var.set("✓ " + success)
            messagebox.showinfo(APP_TITLE, success)
        else:
            self.status_var.set("Thao tác thất bại")
            messagebox.showerror(APP_TITLE, data.get("message", "Lỗi server"))

if __name__ == "__main__":
    App().mainloop()
