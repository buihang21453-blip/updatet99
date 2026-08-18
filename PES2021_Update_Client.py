import configparser
import ctypes
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
import winreg
from datetime import datetime
from pathlib import Path
import tkinter as tk
from tkinter import filedialog, messagebox, ttk

# SAU KHI DEPLOY VERCEL:
SERVER_URL = "https://updatet99.vercel.app"

APP_TITLE = "T99 PES 2021 Update"
PES_EXE = "PES2021.exe"
EDIT_NAME = "EDIT00000000"
APP_ID = "1259970"

SAVE_BASE = Path.home() / "Documents" / "KONAMI" / "eFootball PES 2021 SEASON UPDATE"
APPDATA_DIR = Path(os.environ.get("APPDATA", str(Path.home()))) / "PES2021_Update_Tool"
SETTINGS_FILE = APPDATA_DIR / "client.json"


def app_dir():
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent


def load_settings():
    try:
        return json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def save_settings(data):
    APPDATA_DIR.mkdir(parents=True, exist_ok=True)
    SETTINGS_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def run_hidden(args):
    try:
        creationflags = 0x08000000 if os.name == "nt" else 0
        return subprocess.check_output(
            args,
            text=True,
            stderr=subprocess.DEVNULL,
            creationflags=creationflags,
            timeout=6
        ).strip()
    except Exception:
        return ""


def get_machine_guid():
    try:
        access = winreg.KEY_READ
        try:
            access |= winreg.KEY_WOW64_64KEY
        except Exception:
            pass
        with winreg.OpenKey(
            winreg.HKEY_LOCAL_MACHINE,
            r"SOFTWARE\Microsoft\Cryptography",
            0,
            access
        ) as key:
            value, _ = winreg.QueryValueEx(key, "MachineGuid")
            return str(value)
    except Exception:
        return ""


def get_cim_value(class_name, property_name):
    ps = (
        f"$x=Get-CimInstance {class_name} -ErrorAction SilentlyContinue | "
        f"Select-Object -First 1 -ExpandProperty {property_name}; "
        f"if($x){{$x}}"
    )
    out = run_hidden([
        "powershell",
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy", "Bypass",
        "-Command", ps
    ])
    return out.strip()


def get_hardware_id():
    # Kết hợp nhiều giá trị để hạn chế trùng HWID.
    parts = [
        get_cim_value("Win32_ComputerSystemProduct", "UUID"),
        get_cim_value("Win32_BaseBoard", "SerialNumber"),
        get_cim_value("Win32_BIOS", "SerialNumber"),
        get_machine_guid(),
    ]

    clean = []
    ignored = {
        "", "none", "null", "default string", "to be filled by o.e.m.",
        "system serial number", "ffffffff-ffff-ffff-ffff-ffffffffffff"
    }

    for p in parts:
        p = str(p or "").strip()
        if p.lower() not in ignored:
            clean.append(p.upper())

    if not clean:
        clean = [platform.node(), platform.machine()]

    raw = "|".join(clean).encode("utf-8", errors="ignore")
    return hashlib.sha256(raw).hexdigest().upper()


def machine_name():
    return platform.node()[:100]


def api_post(path, payload, timeout=15):
    url = SERVER_URL.rstrip("/") + path
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "Content-Type": "application/json",
            "User-Agent": "PES2021-Update-Client/1.0"
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.getcode(), json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            body = json.loads(e.read().decode("utf-8"))
        except Exception:
            body = {"ok": False, "message": f"HTTP {e.code}"}
        return e.code, body


def read_steam_id_from_cpy(cpy_path):
    parser = configparser.ConfigParser(interpolation=None)
    parser.optionxform = str
    with open(cpy_path, "r", encoding="utf-8-sig", errors="ignore") as f:
        parser.read_file(f)

    if not parser.has_section("Settings"):
        return None

    for key, value in parser.items("Settings"):
        if key.strip().lower() == "steamid":
            return value.strip() or None
    return None


def parse_steam_libraryfolders(vdf_path):
    result = []
    try:
        text = Path(vdf_path).read_text(encoding="utf-8", errors="ignore")
        for m in re.finditer(r'"path"\s*"([^"]+)"', text, re.I):
            result.append(Path(m.group(1).replace("\\\\", "\\")))
    except Exception:
        pass
    return result


def steam_roots():
    roots = []
    candidates = [
        Path(os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)")) / "Steam",
        Path(os.environ.get("PROGRAMFILES", r"C:\Program Files")) / "Steam",
    ]
    for p in candidates:
        if p.is_dir():
            roots.append(p)

    for hive, subkey, name in [
        (winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam", "SteamPath"),
        (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Valve\Steam", "InstallPath"),
        (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Valve\Steam", "InstallPath"),
    ]:
        try:
            with winreg.OpenKey(hive, subkey) as k:
                value, _ = winreg.QueryValueEx(k, name)
                p = Path(value)
                if p.is_dir():
                    roots.append(p)
        except Exception:
            pass

    unique = []
    seen = set()
    for p in roots:
        key = str(p).lower()
        if key not in seen:
            seen.add(key)
            unique.append(p)
    return unique


def find_pes_from_steam():
    for steam in steam_roots():
        libs = [steam]
        vdf = steam / "steamapps" / "libraryfolders.vdf"
        if vdf.is_file():
            libs += parse_steam_libraryfolders(vdf)

        for lib in libs:
            manifest = lib / "steamapps" / f"appmanifest_{APP_ID}.acf"
            if not manifest.is_file():
                continue
            try:
                text = manifest.read_text(encoding="utf-8", errors="ignore")
                m = re.search(r'"installdir"\s*"([^"]+)"', text, re.I)
                if m:
                    exe = lib / "steamapps" / "common" / m.group(1) / PES_EXE
                    if exe.is_file():
                        return exe
            except Exception:
                pass
    return None


def find_pes_exe():
    local = app_dir() / PES_EXE
    if local.is_file():
        return local

    settings = load_settings()
    last = settings.get("pes_exe")
    if last and Path(last).is_file():
        return Path(last)

    steam = find_pes_from_steam()
    if steam:
        return steam

    for drive in "CDEFGHIJ":
        for base in [
            Path(f"{drive}:/eFootball PES 2021"),
            Path(f"{drive}:/PES 2021"),
            Path(f"{drive}:/Games/eFootball PES 2021"),
            Path(f"{drive}:/Games/PES 2021"),
        ]:
            exe = base / PES_EXE
            if exe.is_file():
                return exe
    return None


def save_profiles():
    out = []
    if not SAVE_BASE.is_dir():
        return out

    for folder in SAVE_BASE.iterdir():
        if not folder.is_dir():
            continue
        save = folder / "save"
        if not save.is_dir():
            continue

        edit = save / EDIT_NAME
        try:
            mtime = edit.stat().st_mtime if edit.is_file() else save.stat().st_mtime
        except Exception:
            mtime = 0

        out.append((folder.name, save, mtime))

    out.sort(key=lambda x: x[2], reverse=True)
    return out


def resolve_save(game_dir):
    cpy = game_dir / "CPY.ini"
    if cpy.is_file():
        sid = read_steam_id_from_cpy(cpy)
        if sid:
            save = SAVE_BASE / sid / "save"
            if save.is_dir():
                return sid, save, "CPY"

    profiles = save_profiles()
    if not profiles:
        return None

    settings = load_settings()
    last_id = settings.get("save_id")

    if last_id:
        for p in profiles:
            if p[0] == last_id:
                return p[0], p[1], "AUTO"

    return profiles[0][0], profiles[0][1], "AUTO"


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(1024 * 1024)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest().lower()


def download_file(url, dest, progress_callback=None):
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "PES2021-Update-Client/1.0"}
    )

    with urllib.request.urlopen(req, timeout=60) as r:
        total = int(r.headers.get("Content-Length") or 0)
        downloaded = 0

        with open(dest, "wb") as f:
            while True:
                chunk = r.read(1024 * 256)
                if not chunk:
                    break
                f.write(chunk)
                downloaded += len(chunk)

                if progress_callback and total:
                    progress_callback(downloaded, total)


class App(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title(APP_TITLE)
        self.geometry("650x500")
        self.resizable(False, False)

        self.hwid = get_hardware_id()
        self.settings = load_settings()
        self.license_key = self.settings.get("license_key", "")

        self.game_exe = None
        self.save_id = None
        self.save_dir = None
        self.update_info = None

        self.license_var = tk.StringVar(value=self.license_key)
        self.status_var = tk.StringVar(value="Đang khởi động...")
        self.game_var = tk.StringVar(value="Đang tìm...")
        self.save_var = tk.StringVar(value="Đang tìm...")
        self.license_status_var = tk.StringVar(value="Chưa kiểm tra")
        self.update_var = tk.StringVar(value="-")

        self.build_ui()
        self.after(200, self.startup)

    def build_ui(self):
        try:
            ttk.Style(self).theme_use("vista")
        except Exception:
            pass

        root = ttk.Frame(self, padding=24)
        root.pack(fill="both", expand=True)

        ttk.Label(
            root,
            text="T99 PES 2021 UPDATE",
            font=("Segoe UI", 21, "bold")
        ).pack(anchor="w")

        ttk.Label(
            root,
            text="Mở Tool → Admin cấp quyền trên Web → Tool tự nhận License → Update",
            font=("Segoe UI", 10)
        ).pack(anchor="w", pady=(3, 18))

        license_box = ttk.LabelFrame(root, text="Bản quyền", padding=12)
        license_box.pack(fill="x")

        ttk.Label(
            license_box,
            text=f"HardwareID: {self.hwid[:18]}…",
            font=("Consolas", 10)
        ).pack(anchor="w")

        ttk.Label(
            license_box,
            textvariable=self.license_status_var,
            font=("Segoe UI", 10, "bold")
        ).pack(anchor="w", pady=(6, 0))

        ttk.Label(
            license_box,
            text="Không cần nhập License Key. Admin cấp quyền trực tiếp trên Web.",
            font=("Segoe UI", 9)
        ).pack(anchor="w", pady=(4, 0))

        info = ttk.LabelFrame(root, text="Tự động nhận diện", padding=12)
        info.pack(fill="x", pady=(12, 0))

        self.info_line(info, "Game", self.game_var, 0)
        self.info_line(info, "Save", self.save_var, 1)
        self.info_line(info, "Update", self.update_var, 2)

        self.progress = ttk.Progressbar(root, mode="determinate", maximum=100)
        self.progress.pack(fill="x", pady=(16, 8))

        ttk.Label(
            root,
            textvariable=self.status_var,
            font=("Segoe UI", 11, "bold"),
            anchor="center"
        ).pack(fill="x", pady=(4, 10))

        self.update_btn = ttk.Button(
            root,
            text="UPDATE",
            command=self.on_update,
            state="disabled"
        )
        self.update_btn.pack(ipadx=90, ipady=12)

    def info_line(self, parent, title, var, row):
        ttk.Label(parent, text=title, width=8).grid(row=row, column=0, sticky="w", pady=4)
        ttk.Label(parent, textvariable=var).grid(row=row, column=1, sticky="w", pady=4)

    def report_device_to_server(self):
        """Báo HWID lên Web ngay khi mở Tool và tự nhận Key nếu đã được cấp."""
        try:
            code, data = api_post("/api/register-device", {
                "hardware_id": self.hwid,
                "machine_name": machine_name()
            }, timeout=8)

            if isinstance(data, dict) and data.get("ok"):
                server_key = data.get("license_key")
                if server_key:
                    self.apply_server_license(server_key)
                elif not self.license_key:
                    self.license_status_var.set("⏳ Đang chờ Admin cấp quyền trên Web")
        except Exception:
            if not self.license_key:
                self.license_status_var.set("⚠ Chưa kết nối được Server")

    def apply_server_license(self, server_key):
        """Nhận License do Admin cấp từ Web và lưu tự động."""
        key = str(server_key or "").strip().upper()
        if not key:
            return False

        changed = key != self.license_key
        self.license_key = key
        self.license_var.set(key)
        self.settings["license_key"] = key
        save_settings(self.settings)

        if changed:
            self.license_status_var.set("✓ Đã nhận License từ Admin")
            self.status_var.set("Đang xác thực License...")
            self.update_idletasks()

        return True

    def poll_web_license(self):
        """Trong lúc Tool mở, cứ vài giây hỏi server xem Admin đã cấp Key chưa."""
        try:
            code, data = api_post("/api/register-device", {
                "hardware_id": self.hwid,
                "machine_name": machine_name()
            }, timeout=8)

            if isinstance(data, dict) and data.get("ok"):
                server_key = data.get("license_key")

                if server_key:
                    had_update = self.update_info is not None
                    self.apply_server_license(server_key)

                    # Sau khi nhận Key, tự kiểm tra License + phiên bản UPDATE.
                    if self.game_exe and self.save_dir and not had_update:
                        self.check_license_and_update()
                else:
                    if not self.license_key:
                        self.license_status_var.set("⏳ Đang chờ Admin cấp quyền trên Web")
                        self.status_var.set("Đang chờ cấp License...")

        except Exception:
            if not self.license_key:
                self.license_status_var.set("⚠ Chưa kết nối được Server")

        # Poll mỗi 5 giây để Admin cấp xong thì Tool nhận gần như ngay lập tức.
        self.after(5000, self.poll_web_license)

    def startup(self):
        self.report_device_to_server()
        self.detect_game_and_save()
        self.after(5000, self.poll_web_license)

        if not self.game_exe:
            self.ask_game()
            if not self.game_exe:
                return

        if not self.save_dir:
            self.status_var.set("Không tìm thấy thư mục Save PES 2021")
            messagebox.showerror(
                APP_TITLE,
                f"Không tìm thấy Save trong:\n{SAVE_BASE}"
            )
            return

        if self.license_key:
            self.check_license_and_update()
        else:
            self.status_var.set("Đang chờ Admin cấp License trên Web...")
            self.license_status_var.set("⏳ Chưa được cấp quyền")
            self.update_btn.config(state="disabled")

    def detect_game_and_save(self):
        self.game_exe = find_pes_exe()
        if not self.game_exe:
            self.game_var.set("Chưa tìm thấy")
            return

        self.game_var.set(f"✓ {self.game_exe.parent}")

        result = resolve_save(self.game_exe.parent)
        if not result:
            self.save_var.set("Chưa tìm thấy")
            return

        self.save_id, self.save_dir, mode = result
        self.save_var.set(f"✓ {self.save_id} ({mode})")

        self.settings["pes_exe"] = str(self.game_exe)
        self.settings["save_id"] = self.save_id
        save_settings(self.settings)

    def ask_game(self):
        messagebox.showinfo(
            APP_TITLE,
            "Tool chưa tự tìm thấy PES2021.exe.\n\nHãy chọn PES2021.exe một lần."
        )
        path = filedialog.askopenfilename(
            title="Chọn PES2021.exe",
            filetypes=[("PES2021.exe", "PES2021.exe"), ("EXE", "*.exe")]
        )
        if not path:
            self.status_var.set("Chưa xác định PES2021.exe")
            return

        p = Path(path)
        if p.name.lower() != PES_EXE.lower():
            messagebox.showerror(APP_TITLE, f"Hãy chọn đúng {PES_EXE}.")
            return self.ask_game()

        self.settings["pes_exe"] = str(p)
        save_settings(self.settings)
        self.detect_game_and_save()

    def activate_if_needed(self):
        key = self.license_var.get().strip().upper()
        if not key:
            messagebox.showwarning(APP_TITLE, "Hãy nhập License Key.")
            return False

        self.status_var.set("Đang xác thực License...")
        self.update_idletasks()

        code, data = api_post("/api/activate", {
            "license_key": key,
            "hardware_id": self.hwid,
            "machine_name": machine_name()
        })

        if not data.get("ok"):
            self.license_status_var.set("✗ " + data.get("message", "License không hợp lệ"))
            self.status_var.set("Không thể kích hoạt")
            messagebox.showerror(APP_TITLE, data.get("message", "Không thể kích hoạt License."))
            return False

        self.license_key = key
        self.settings["license_key"] = key
        save_settings(self.settings)

        exp = data.get("license", {}).get("expires_at")
        self.license_status_var.set(f"✓ Đã kích hoạt • Hết hạn: {exp or 'Không giới hạn'}")
        return True

    def check_license_and_update(self):
        if not self.license_key:
            return False

        self.status_var.set("Đang kiểm tra server...")
        self.update_idletasks()

        code, data = api_post("/api/check-update", {
            "license_key": self.license_key,
            "hardware_id": self.hwid,
            "machine_name": machine_name()
        })

        if not data.get("ok"):
            self.license_status_var.set("✗ " + data.get("message", "License không hợp lệ"))
            self.update_var.set("-")
            self.status_var.set(data.get("message", "Không thể sử dụng Tool"))
            self.update_btn.config(state="normal")
            return False

        exp = data.get("license", {}).get("expires_at")
        self.license_status_var.set(f"✓ License hợp lệ • Hết hạn: {exp or 'Không giới hạn'}")

        self.update_info = data["update"]
        self.update_var.set(f"✓ Phiên bản {self.update_info['version']}")
        self.status_var.set("Sẵn sàng — bấm UPDATE")
        self.update_btn.config(state="normal")
        return True

    def on_update(self):
        if not self.game_exe or not self.save_dir:
            return

        if not self.license_key:
            messagebox.showwarning(
                APP_TITLE,
                "Máy này chưa được cấp License.\n\n"
                "Hãy để Tool mở và nhờ Admin cấp quyền trên Web."
            )
            return

        if not self.update_info:
            if not self.check_license_and_update():
                return

        info = self.update_info

        if not messagebox.askyesno(
            APP_TITLE,
            f"Xác nhận cập nhật PES 2021?\n\n"
            f"Phiên bản: {info['version']}\n"
            f"Save: {self.save_id}\n\n"
            f"{info.get('notes','')}"
        ):
            return

        self.download_and_install()

    def download_and_install(self):
        info = self.update_info
        self.update_btn.config(state="disabled")
        self.status_var.set("Đang tải EDIT00000000...")
        self.progress["value"] = 0
        self.update_idletasks()

        temp_dir = Path(tempfile.mkdtemp(prefix="pes2021_update_"))
        temp_edit = temp_dir / EDIT_NAME

        try:
            def progress(done, total):
                pct = int(done * 100 / total)
                self.progress["value"] = pct
                self.status_var.set(f"Đang tải... {pct}%")
                self.update_idletasks()

            download_file(info["download_url"], temp_edit, progress)

            self.status_var.set("Đang kiểm tra SHA-256...")
            self.update_idletasks()

            actual = sha256_file(temp_edit)
            expected = str(info["sha256"]).lower().strip()

            if actual != expected:
                raise RuntimeError(
                    "SHA-256 không khớp.\n"
                    "File tải về có thể bị lỗi hoặc không đúng phiên bản."
                )

            target = self.save_dir / EDIT_NAME
            backup = None

            if target.exists():
                backup_dir = self.save_dir / "EDIT_BACKUP"
                backup_dir.mkdir(exist_ok=True)
                stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                backup = backup_dir / f"{EDIT_NAME}_{stamp}.bak"
                shutil.copy2(target, backup)

            shutil.copy2(temp_edit, target)

            if sha256_file(target) != expected:
                raise RuntimeError("Kiểm tra file sau khi Update thất bại.")

            self.progress["value"] = 100
            self.status_var.set("✓ UPDATE THÀNH CÔNG")

            msg = f"Update thành công!\n\nPhiên bản: {info['version']}\n\n{target}"
            if backup:
                msg += f"\n\nBackup:\n{backup}"

            messagebox.showinfo(APP_TITLE, msg)

        except Exception as e:
            self.status_var.set("Update thất bại")
            messagebox.showerror(APP_TITLE, str(e))
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)
            self.update_btn.config(state="normal")


if __name__ == "__main__":
    App().mainloop()
