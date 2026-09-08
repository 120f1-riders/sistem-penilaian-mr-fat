# Auth Testing Notes

- Super admin seeded on startup: asyrofi.fathan@gmail.com / admin123 (role super_admin)
- JWT Bearer token returned in login/register response body; frontend stores in localStorage and sends `Authorization: Bearer <token>`.
- Endpoints: POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
- Register roles allowed: guru, wali_kelas (super_admin only via seed/promotion).
