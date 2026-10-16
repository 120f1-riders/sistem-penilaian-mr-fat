# Panduan Deploy NilaiKu

Aplikasi ini punya 3 bagian: **React (frontend)**, **FastAPI (backend)**, **MongoDB (database)**.

Ada 2 cara deploy:
- **CARA A (REKOMENDASI): Semua di Vercel** — frontend + backend jadi satu project Vercel (backend jalan sebagai Serverless Function). Hanya butuh MongoDB Atlas eksternal. Lihat bagian **"CARA A"** di bawah.
- **CARA B: Terpisah** — frontend di Vercel, backend di Railway/Render. Lihat bagian **"CARA B"** di bawah.

Database (MongoDB Atlas) dibutuhkan di kedua cara.

---

## CARA A — Deploy Semua di Vercel (Frontend + Backend)

File yang sudah disiapkan untuk cara ini:
- `vercel.json` (root) → build frontend + arahkan `/api/*` ke serverless function
- `api/index.py` → entry point serverless yang menjalankan FastAPI
- `requirements.txt` (root) → dependency Python ramping untuk serverless

### Langkah 1 — Database (MongoDB Atlas)
1. Buat cluster gratis M0 di https://www.mongodb.com/atlas
2. Database Access → buat user + password
3. Network Access → Add IP → `0.0.0.0/0`
4. Connect → Drivers → salin connection string (ini nilai `MONGO_URL`)

### Langkah 2 — Push kode ke GitHub
Klik **Save → Save to Github** di chat bar Emergent.

### Langkah 3 — Import ke Vercel
1. Buka https://vercel.com → **Add New → Project** → import repo Anda
2. **Root Directory = `/`** (root repo, JANGAN `frontend`)
3. Framework Preset: **Other** (biarkan, karena `vercel.json` sudah mengatur build)

### Langkah 4 — Environment Variables (di Vercel → Settings → Environment Variables)
| Variable | Nilai |
|---|---|
| `MONGO_URL` | connection string Atlas Anda |
| `DB_NAME` | `nilaiku` |
| `JWT_SECRET` | string acak panjang & rahasia |
| `ADMIN_EMAIL` | email super admin |
| `ADMIN_PASSWORD` | password super admin |
| `ADMIN_NAME` | `Super Admin` |
| `CORS_ORIGINS` | `*` (boleh, karena backend satu domain dengan frontend) |

> Catatan: `REACT_APP_BACKEND_URL` TIDAK perlu diisi. Frontend otomatis memanggil `/api` di domain yang sama.

> Opsional — fitur **Lupa Sandi** mengirim email reset lewat Resend: isi `RESEND_API_KEY` (buat di https://resend.com/api-keys). Variabel lain yang bisa diisi: `RESEND_FROM` (default `NilaiKu <onboarding@resend.dev>`; untuk mengirim ke alamat sekolah lain, verifikasi domain/sender di Resend) dan `FRONTEND_URL` (default: Origin browser). Tanpa `RESEND_API_KEY`, fitur lupa sandi menampilkan pesan "Fitur email belum dikonfigurasi".

### Langkah 5 — Deploy & Verifikasi
1. Klik **Deploy** → tunggu selesai → dapat URL, mis. `https://nilaiku.vercel.app`
2. Buka URL → login dengan `ADMIN_EMAIL` / `ADMIN_PASSWORD`
3. Cek API langsung: `https://nilaiku.vercel.app/api/auth/login` (POST) harus merespons.

### Catatan penting CARA A (Serverless)
- **Cold start**: request pertama setelah idle bisa lambat beberapa detik. Normal.
- **Plan gratis Vercel (Hobby)** mendukung Python Serverless Functions — cukup untuk aplikasi ini.
- Karena serverless, koneksi MongoDB dibuat per event-loop (sudah ditangani di kode). Gunakan Atlas M0 (gratis) — cukup untuk trafik kecil.

---

## CARA B — Frontend Vercel + Backend Railway/Render (terpisah)

File konfigurasi yang sudah disiapkan:
- `backend/Procfile`, `backend/runtime.txt`, `backend/railway.toml` → untuk Railway
- `render.yaml` → untuk Render
- `frontend/vercel.json` → SPA rewrites agar React Router jalan saat refresh
- `backend/.env.example`, `frontend/.env.example` → daftar env var

---

## 1) Database — MongoDB Atlas
1. Buat akun di https://www.mongodb.com/atlas → buat cluster gratis (M0).
2. Database Access → buat user + password.
3. Network Access → Add IP → `0.0.0.0/0` (allow from anywhere).
4. Connect → Drivers → salin connection string, contoh:
   `mongodb+srv://user:pass@cluster0.xxxx.mongodb.net/?retryWrites=true&w=majority`
   Ini nilai untuk `MONGO_URL`.

---

## 2) Backend — pilih Railway ATAU Render

### Opsi A: Railway (https://railway.app)
1. New Project → Deploy from GitHub repo → pilih repo Anda.
2. Settings → **Root Directory = `backend`**.
3. Variables → tambahkan (lihat `backend/.env.example`):
   `MONGO_URL`, `DB_NAME`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `CORS_ORIGINS`,
   dan opsional `RESEND_API_KEY` (+ `RESEND_FROM`, `FRONTEND_URL`) untuk fitur lupa sandi via email.
4. Railway otomatis pakai `railway.toml` (start: `uvicorn server:app --host 0.0.0.0 --port $PORT`).
5. Settings → Networking → Generate Domain. Catat URL-nya, mis. `https://nilaiku-api.up.railway.app`.

### Opsi B: Render (https://render.com)
1. New + → **Blueprint** → pilih repo (membaca `render.yaml`), ATAU New + → Web Service manual:
   - Root Directory = `backend`
   - Build: `pip install -r requirements.txt`
   - Start: `uvicorn server:app --host 0.0.0.0 --port $PORT`
2. Isi Environment Variables sama seperti di atas.
3. Deploy → catat URL, mis. `https://nilaiku-api.onrender.com`.
   (Catatan: free tier Render "tidur" saat idle, request pertama agak lambat.)

> Penting: `CORS_ORIGINS` harus = URL frontend Vercel Anda (tanpa trailing slash).

---

## 3) Frontend — Vercel (https://vercel.com)
1. Add New → Project → import repo.
2. **Root Directory = `frontend`** (Framework: Create React App terdeteksi otomatis).
3. Environment Variables → `REACT_APP_BACKEND_URL` = URL backend dari langkah 2.
4. Deploy → dapat URL, mis. `https://nilaiku.vercel.app`.
5. Kembali ke Railway/Render → pastikan `CORS_ORIGINS` = URL Vercel ini → redeploy backend bila perlu.

---

## 4) Verifikasi
- Buka URL Vercel → login dengan `ADMIN_EMAIL` / `ADMIN_PASSWORD` (super admin otomatis dibuat saat backend start).
- Jika login gagal / error CORS: cek `CORS_ORIGINS` = domain Vercel dan `REACT_APP_BACKEND_URL` benar.

## Catatan cPanel
cPanel shared hosting umumnya TIDAK mendukung FastAPI (ASGI async) + MongoDB dengan baik. Gunakan Railway/Render untuk backend. (Sebagian cPanel punya "Setup Python App"/Passenger, tapi tidak disarankan dan tetap butuh MongoDB Atlas eksternal.)
