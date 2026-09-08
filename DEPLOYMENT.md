# Panduan Deploy NilaiKu (Frontend Vercel + Backend Railway/Render + MongoDB Atlas)

Aplikasi ini punya 3 bagian: **React (frontend)**, **FastAPI (backend)**, **MongoDB (database)**.
Vercel hanya untuk frontend. Backend & database di-host terpisah.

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
   `MONGO_URL`, `DB_NAME`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `CORS_ORIGINS`.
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
