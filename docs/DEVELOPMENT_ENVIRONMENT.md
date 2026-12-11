# Development Environment Guide — JANRAKSHAK

## 1. Python Interpreter
JANRAKSHAK uses the trusted system Anaconda Python 3.13 interpreter:
- **Executable**: `C:\Users\ASUS\anaconda3\python.exe`
- **Why not `backend/.venv`?** Local Windows Application Control (WDAC / Smart App Control) blocks newly downloaded `.pyd` native extension binaries inside new virtual environments. All required backend dependencies (`fastapi`, `sqlalchemy`, `alembic`, `pydantic`, `pydantic-settings`, `argon2-cffi`, `pyjwt`, `httpx`, `pytest`, `uvicorn`, `email-validator`) are installed and trusted in `C:\Users\ASUS\anaconda3\python.exe`.
- `.vscode/settings.json` pins `python.defaultInterpreterPath` to `C:\Users\ASUS\anaconda3\python.exe` so the IDE does not attempt to load an invalid `.venv`.

## 2. Integrated Terminal (`conpty.node`) Issue & Safe Workaround

## 3. Phase 03 Email Verification Feature Flag
For local hackathon development, `EMAIL_VERIFICATION_REQUIRED` defaults to `false` so users can register and log in without SMTP credentials. Set `EMAIL_VERIFICATION_REQUIRED=true` in `.env` (alongside SMTP settings) to restore strict email verification.

## 4. Tesseract OCR Setup on Windows (Phase 04)
Local image OCR requires the **Tesseract OCR** executable (`tesseract.exe`), which is not bundled with Python:
1. Install Tesseract OCR for Windows (e.g., via UB Mannheim installer or `winget install UB-Mannheim.TesseractOCR`).
2. During installation, optionally select the **Hindi (`hin`)** language data if Hindi OCR is needed.
3. Verify installation in external PowerShell:
   ```powershell
   tesseract --version
   tesseract --list-langs
   ```
4. Configure `.env` if `tesseract.exe` is not on `PATH`:
   ```env
   TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe
   OCR_LANGUAGES=eng
   OCR_TIMEOUT_SECONDS=30
   OCR_MAX_IMAGE_PIXELS=25000000
   ```
   *(If `tesseract.exe` is not installed, image OCR returns `503 Service Unavailable` honestly while TXT extraction and metadata extraction continue to work.)*
- **Root Cause**: Windows Application Control blocks Antigravity's `node-pty/build/Release/conpty.node` native binary, preventing the IDE integrated terminal from spawning.
- **Security Rule**: Do **not** disable Windows Security, Smart App Control, or Application Control.
- **Supported Workaround**: Use an external **Windows PowerShell** (or **Windows Terminal**) window outside the IDE:

### Backend (External PowerShell)
```powershell
cd C:\Users\ASUS\OneDrive\Desktop\JANRAKSHAK\backend
python -m alembic upgrade head
python -m pytest -v
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### Frontend (External PowerShell)
```powershell
cd C:\Users\ASUS\OneDrive\Desktop\JANRAKSHAK\frontend
npm run typecheck
npm run test
npm run build
npm run dev -- --host localhost --port 5173
```


## 5. Phase 08 Support & Localization Notes
- **Helpline Verification Sources**: `112` / `1930` / `https://cybercrime.gov.in/` verified against `https://cybercrime.gov.in/Webform/crmcondi.aspx`; `1098` Child Helpline (integrated with ERSS-112) verified against `https://www.wcd.gov.in/child/child-helpline` (last reviewed `2026-12-11`).
- **Localization**: `frontend/src/i18n/en.json` and `frontend/src/i18n/hi.json` provide English and everyday Hindi translations with automatic English fallback.
