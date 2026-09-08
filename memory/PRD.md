# PRD — NilaiKu (Sistem Penilaian Siswa)

## Problem Statement (asli)
Aplikasi penilaian siswa fleksibel: bobot komponen Tugas/UH/UAS (total 100%), Tugas dinamis, UH & UAS berbasis Romawi/Bagian (jumlah soal × bobot per soal, skor maks per bagian), nilai akhir skala 0–100, konversi huruf M/A/B/L/Z. Login dengan registrasi sendiri, manajemen super admin, database, integrasi Google Sheets & Drive.

## Arsitektur
- Frontend: React (CRA + craco), Tailwind, shadcn/ui, Recharts, sonner. Tema hijau (Outfit + IBM Plex Sans).
- Backend: FastAPI, semua route prefix `/api`. Auth JWT Bearer (localStorage).
- DB: MongoDB (MONGO_URL/DB_NAME dari env). Catatan: user minta MySQL, tapi platform hanya MongoDB (disetujui user).

## User Personas / Roles
- super_admin: kelola semua + manajemen pengguna (ubah peran, hapus).
- guru: kelola kelas, siswa, mapel, rubrik, input nilai, rekap.
- wali_kelas: sama seperti guru (assign ke kelas).

## Core Requirements (static)
- Bobot komponen per mapel (Tugas/UH/UAS = 100%).
- Tugas dinamis (skala 0–100 per tugas, dirata-rata).
- Ujian UH/UAS dengan Bagian Romawi (jumlah soal × bobot; exam di-scale ke 100).
- Nilai akhir = (Tugas_avg×Wt + UH_avg×Wuh + UAS_avg×Wuas)/100.
- Predikat: 93–100 M, 85–92 A, 78–84 B, 70–77 L, <70 Z.

## Implemented (2026-06)
- Auth: register (guru/wali_kelas), login, /me; super admin seeded (asyrofi.fathan@gmail.com).
- Kelas CRUD, siswa batch input per kelas.
- Mapel + bobot (validasi 100% client & server).
- Konfigurasi rubrik: kategori Tugas dinamis + builder Ujian Romawi (UH/UAS) dinamis.
- Grid input nilai batch dengan kalkulasi live + simpan; rekap + chart distribusi predikat.
- Manajemen pengguna (super admin).
- Diverifikasi testing agent: backend 100% (14/14), frontend happy-path 100%.

## Backlog / Belum diimplementasikan
- P0: Integrasi Google Sheets (export rekap) — butuh OAuth credentials user.
- P0: Integrasi Google Drive (backup file) — butuh OAuth credentials user.
- P1: Import daftar siswa dari Google Sheets.
- P1: Login Google (Emergent-managed) sebagai alternatif email/password.
- P2: Permission scoping ketat (guru hanya kelas miliknya), edit nama siswa/NIS inline, cetak/PDF rapor.

## Next Tasks
1. Kumpulkan Google OAuth credentials dari user, lalu integrasi Sheets export & Drive backup.
2. Login Google opsional.
3. Import siswa dari Sheets.
