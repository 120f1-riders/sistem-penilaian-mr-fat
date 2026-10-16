from dotenv import load_dotenv
from pathlib import Path
import os
import asyncio

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from fastapi import FastAPI, APIRouter, Request, HTTPException, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, BeforeValidator
from typing import List, Optional, Dict, Annotated, Any
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import logging
import hashlib
import secrets
import bcrypt
import jwt
import requests

# ---------------------------------------------------------------------------
# DB
# ---------------------------------------------------------------------------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_ALGORITHM = "HS256"

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("penilaian")

app = FastAPI(title="Sistem Penilaian Siswa")
api = APIRouter(prefix="/api")

# ---------------------------------------------------------------------------
# Helpers: Mongo <-> Pydantic
# ---------------------------------------------------------------------------
PyObjectId = Annotated[str, BeforeValidator(str)]


def oid(v: str) -> ObjectId:
    try:
        return ObjectId(v)
    except Exception:
        raise HTTPException(status_code=400, detail="ID tidak valid")


def clean(doc: dict) -> dict:
    if not doc:
        return doc
    doc = dict(doc)
    if "_id" in doc:
        doc["id"] = str(doc.pop("_id"))
    doc.pop("password_hash", None)
    return doc


# ---------------------------------------------------------------------------
# Auth utilities
# ---------------------------------------------------------------------------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]


def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "access",
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


# ---------------------------------------------------------------------------
# Password reset (lupa sandi)
# ---------------------------------------------------------------------------
RESET_TTL_MINUTES = 30
RESET_COOLDOWN_SECONDS = 60


def hash_reset_token(token: str) -> str:
    # Disimpan hash-nya saja, jadi token mentah tidak pernah tersimpan di DB.
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def app_base_url(request: Request) -> str:
    """Alamat frontend untuk tautan reset: env FRONTEND_URL, atau Origin/Referer browser."""
    env_url = (os.environ.get("FRONTEND_URL") or "").strip()
    if env_url:
        return env_url.rstrip("/")
    origin = request.headers.get("origin") or request.headers.get("referer") or ""
    if "://" in origin:
        return origin.split("/")[0] + "//" + origin.split("/")[2]
    return ""


def send_reset_email(to_email: str, name: str, reset_url: str) -> None:
    """Kirim email atur ulang sandi lewat Resend (REST, tanpa SDK)."""
    api_key = os.environ.get("RESEND_API_KEY")
    if not api_key:
        raise RuntimeError("RESEND_API_KEY belum di-set")
    from_addr = os.environ.get("RESEND_FROM", "NilaiKu <onboarding@resend.dev>")
    text = (
        f"Halo {name or 'Guru'},\n\n"
        "Anda meminta pengaturan ulang sandi akun NilaiKu.\n"
        f"Buka tautan berikut untuk membuat sandi baru (berlaku {RESET_TTL_MINUTES} menit):\n\n"
        f"{reset_url}\n\n"
        "Jika Anda tidak meminta ini, abaikan email ini — sandi Anda tidak berubah.\n"
    )
    resp = requests.post(
        "https://api.resend.com/emails",
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        json={
            "from": from_addr,
            "to": [to_email],
            "subject": "Atur ulang sandi NilaiKu",
            "text": text,
        },
        timeout=20,
    )
    if resp.status_code >= 400:
        raise RuntimeError(f"Resend HTTP {resp.status_code}: {resp.text[:200]}")


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Belum login")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User tidak ditemukan")
        return clean(user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Sesi berakhir, silakan login ulang")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token tidak valid")


async def require_super_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "super_admin":
        raise HTTPException(status_code=403, detail="Hanya untuk Super Admin")
    return user


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
ROLES = {"super_admin", "guru", "wali_kelas"}


class RegisterInput(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "guru"


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordInput(BaseModel):
    email: EmailStr


class ResetPasswordInput(BaseModel):
    token: str
    password: str


class UpdateUserInput(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None


class ClassInput(BaseModel):
    name: str
    wali_kelas_id: Optional[str] = None


class StudentInput(BaseModel):
    name: str
    nis: Optional[str] = ""


class StudentsBatchInput(BaseModel):
    students: List[StudentInput]


class Weights(BaseModel):
    tugas: float = 30
    uh: float = 30
    uas: float = 40


class SubjectInput(BaseModel):
    name: str
    class_id: str
    weights: Weights = Field(default_factory=Weights)


class AssignmentInput(BaseModel):
    name: str


class ExamSection(BaseModel):
    id: str
    name: str
    jumlah_soal: int = 0
    bobot_per_soal: float = 0


class ExamInput(BaseModel):
    name: str
    type: str  # UH | UAS
    sections: List[ExamSection] = []


class GradeSaveInput(BaseModel):
    student_id: str
    tugas: Dict[str, float] = {}
    exams: Dict[str, Dict[str, float]] = {}


class GradesBatchInput(BaseModel):
    subject_id: str
    grades: List[GradeSaveInput]


# ---------------------------------------------------------------------------
# Grade calculation
# ---------------------------------------------------------------------------
def letter_grade(score: float) -> Dict[str, str]:
    if score >= 93:
        return {"letter": "M", "label": "Memuaskan / Sangat Baik"}
    if score >= 85:
        return {"letter": "A", "label": "Amat Baik"}
    if score >= 78:
        return {"letter": "B", "label": "Baik"}
    if score >= 70:
        return {"letter": "L", "label": "Lulus / Cukup"}
    return {"letter": "Z", "label": "Kurang / Perlu Perbaikan"}


def exam_max(exam: dict) -> float:
    return sum((s.get("jumlah_soal", 0) or 0) * (s.get("bobot_per_soal", 0) or 0) for s in exam.get("sections", []))


def exam_scaled_score(exam: dict, scores: Dict[str, float]) -> float:
    """Scores per section are JUMLAH JAWABAN BENAR (correct answers).
    Poin = jawaban benar x bobot per soal, lalu diskalakan ke 0-100.
    Contoh: I=10 benar x 3 = 30 poin, II=4 x 5 = 20 poin, III=5 x 10 = 50 poin => 100.
    """
    total_max = exam_max(exam)
    if total_max <= 0:
        return 0.0
    achieved = 0.0
    for s in exam.get("sections", []):
        correct = min(float(scores.get(s["id"], 0) or 0), s.get("jumlah_soal", 0) or 0)
        correct = max(correct, 0)
        achieved += correct * (s.get("bobot_per_soal", 0) or 0)
    return round(min(achieved, total_max) / total_max * 100, 2)


def compute_student(subject: dict, assignments: List[dict], exams: List[dict], grade: dict) -> dict:
    tugas_scores = (grade or {}).get("tugas", {})
    exam_scores = (grade or {}).get("exams", {})

    # Tugas average (each 0-100)
    if assignments:
        vals = [float(tugas_scores.get(str(a["_id"]), 0) or 0) for a in assignments]
        tugas_avg = round(sum(vals) / len(vals), 2)
    else:
        tugas_avg = 0.0

    uh_exams = [e for e in exams if e.get("type") == "UH"]
    uas_exams = [e for e in exams if e.get("type") == "UAS"]

    def comp(ex_list):
        if not ex_list:
            return 0.0
        vals = [exam_scaled_score(e, exam_scores.get(str(e["_id"]), {})) for e in ex_list]
        return round(sum(vals) / len(vals), 2)

    uh_avg = comp(uh_exams)
    uas_avg = comp(uas_exams)

    # Skor skala 0-100 tiap ujian, tampil terpisah (UH 1, UH 2, ... di rekap),
    # lalu digabung lewat uh_avg untuk nilai akhir.
    scaled_by_exam = {
        str(e["_id"]): exam_scaled_score(e, exam_scores.get(str(e["_id"]), {}))
        for e in exams
    }

    w = subject.get("weights", {})
    wt = float(w.get("tugas", 0)) / 100
    wuh = float(w.get("uh", 0)) / 100
    wuas = float(w.get("uas", 0)) / 100

    final = round(tugas_avg * wt + uh_avg * wuh + uas_avg * wuas, 2)
    lg = letter_grade(final)
    return {
        "tugas_avg": tugas_avg,
        "uh_avg": uh_avg,
        "uas_avg": uas_avg,
        "exam_scores": scaled_by_exam,
        "final": final,
        "letter": lg["letter"],
        "label": lg["label"],
    }


# ---------------------------------------------------------------------------
# Auth routes
# ---------------------------------------------------------------------------
@api.post("/auth/register")
async def register(inp: RegisterInput):
    email = inp.email.lower()
    role = inp.role if inp.role in {"guru", "wali_kelas"} else "guru"
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email sudah terdaftar")
    doc = {
        "name": inp.name,
        "email": email,
        "password_hash": hash_password(inp.password),
        "role": role,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    res = await db.users.insert_one(doc)
    uid = str(res.inserted_id)
    token = create_access_token(uid, email, role)
    return {"token": token, "user": clean({**doc, "_id": res.inserted_id})}


@api.post("/auth/login")
async def login(inp: LoginInput):
    email = inp.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(inp.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email atau password salah")
    token = create_access_token(str(user["_id"]), email, user["role"])
    return {"token": token, "user": clean(user)}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


@api.post("/auth/forgot-password")
async def forgot_password(inp: ForgotPasswordInput, request: Request):
    if not os.environ.get("RESEND_API_KEY"):
        raise HTTPException(
            status_code=503,
            detail="Fitur email belum dikonfigurasi. Hubungi admin sekolah.",
        )
    generic = (
        "Jika email terdaftar, tautan atur ulang sandi akan dikirim "
        "dalam beberapa menit. Periksa juga folder spam."
    )
    email = inp.email.lower()
    user = await db.users.find_one({"email": email})
    if user:
        uid = str(user["_id"])
        recent = (
            await db.password_resets.find({"user_id": uid})
            .sort("created_at", -1)
            .limit(1)
            .to_list(1)
        )
        if recent:
            age = datetime.now(timezone.utc) - datetime.fromisoformat(recent[0]["created_at"])
            if age.total_seconds() < RESET_COOLDOWN_SECONDS:
                # Mencegah spam email reset; tautan sebelumnya tetap berlaku.
                return {"ok": True, "message": generic}
        base = app_base_url(request)
        if not base:
            raise HTTPException(
                status_code=503,
                detail="Gagal menentukan alamat aplikasi untuk tautan reset. Hubungi admin sekolah.",
            )
        token = secrets.token_urlsafe(32)
        await db.password_resets.delete_many({"user_id": uid})
        await db.password_resets.insert_one(
            {
                "user_id": uid,
                "token_hash": hash_reset_token(token),
                "expires_at": (
                    datetime.now(timezone.utc) + timedelta(minutes=RESET_TTL_MINUTES)
                ).isoformat(),
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        reset_url = f"{base}/reset-password?token={token}"
        try:
            await asyncio.to_thread(send_reset_email, email, user.get("name") or "", reset_url)
        except Exception:
            logger.exception("Gagal mengirim email reset ke %s", email)
            await db.password_resets.delete_many({"user_id": uid})
            raise HTTPException(
                status_code=503,
                detail="Gagal mengirim email reset. Coba lagi beberapa saat lagi.",
            )
    # Respons sama untuk email terdaftar maupun tidak (anti-enumerasi).
    return {"ok": True, "message": generic}


@api.post("/auth/reset-password")
async def reset_password(inp: ResetPasswordInput):
    if len(inp.password) < 6:
        raise HTTPException(status_code=400, detail="Password minimal 6 karakter")
    token_hash = hash_reset_token(inp.token.strip())
    doc = await db.password_resets.find_one({"token_hash": token_hash})
    if not doc:
        raise HTTPException(
            status_code=400,
            detail="Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru.",
        )
    if datetime.fromisoformat(doc["expires_at"]) < datetime.now(timezone.utc):
        await db.password_resets.delete_many({"_id": doc["_id"]})
        raise HTTPException(
            status_code=400,
            detail="Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru.",
        )
    await db.users.update_one(
        {"_id": oid(doc["user_id"])},
        {"$set": {"password_hash": hash_password(inp.password)}},
    )
    # Satu tautan hanya bisa dipakai sekali.
    await db.password_resets.delete_many({"user_id": doc["user_id"]})
    return {"ok": True}


# ---------------------------------------------------------------------------
# Users (super admin)
# ---------------------------------------------------------------------------
@api.get("/users")
async def list_users(_: dict = Depends(require_super_admin)):
    users = await db.users.find().sort("created_at", -1).to_list(1000)
    return [clean(u) for u in users]


@api.patch("/users/{user_id}")
async def update_user(user_id: str, inp: UpdateUserInput, admin: dict = Depends(require_super_admin)):
    if user_id == admin["id"] and inp.role and inp.role != "super_admin":
        raise HTTPException(status_code=400, detail="Tidak bisa mengubah peran akun sendiri")
    upd = {}
    if inp.name is not None:
        upd["name"] = inp.name
    if inp.role is not None and inp.role in ROLES:
        upd["role"] = inp.role
    if upd:
        await db.users.update_one({"_id": oid(user_id)}, {"$set": upd})
    u = await db.users.find_one({"_id": oid(user_id)})
    return clean(u)


@api.delete("/users/{user_id}")
async def delete_user(user_id: str, admin: dict = Depends(require_super_admin)):
    if user_id == admin["id"]:
        raise HTTPException(status_code=400, detail="Tidak bisa menghapus akun sendiri")
    await db.users.delete_one({"_id": oid(user_id)})
    return {"ok": True}


# ---------------------------------------------------------------------------
# Classes
# ---------------------------------------------------------------------------
@api.get("/classes")
async def list_classes(user: dict = Depends(get_current_user)):
    classes = await db.classes.find().sort("name", 1).to_list(1000)
    out = []
    for c in classes:
        count = await db.students.count_documents({"class_id": str(c["_id"])})
        wali = None
        if c.get("wali_kelas_id"):
            w = await db.users.find_one({"_id": ObjectId(c["wali_kelas_id"])})
            wali = w["name"] if w else None
        item = clean(c)
        item["student_count"] = count
        item["wali_name"] = wali
        out.append(item)
    return out


@api.post("/classes")
async def create_class(inp: ClassInput, user: dict = Depends(get_current_user)):
    doc = {
        "name": inp.name,
        "wali_kelas_id": inp.wali_kelas_id,
        "created_by": user["id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    res = await db.classes.insert_one(doc)
    return clean({**doc, "_id": res.inserted_id})


@api.patch("/classes/{class_id}")
async def update_class(class_id: str, inp: ClassInput, user: dict = Depends(get_current_user)):
    await db.classes.update_one(
        {"_id": oid(class_id)},
        {"$set": {"name": inp.name, "wali_kelas_id": inp.wali_kelas_id}},
    )
    c = await db.classes.find_one({"_id": oid(class_id)})
    return clean(c)


@api.delete("/classes/{class_id}")
async def delete_class(class_id: str, user: dict = Depends(get_current_user)):
    await db.classes.delete_one({"_id": oid(class_id)})
    await db.students.delete_many({"class_id": class_id})
    subs = await db.subjects.find({"class_id": class_id}).to_list(1000)
    for s in subs:
        sid = str(s["_id"])
        await db.assignments.delete_many({"subject_id": sid})
        await db.exams.delete_many({"subject_id": sid})
        await db.grades.delete_many({"subject_id": sid})
    await db.subjects.delete_many({"class_id": class_id})
    return {"ok": True}


# ---------------------------------------------------------------------------
# Students
# ---------------------------------------------------------------------------
@api.get("/classes/{class_id}/students")
async def list_students(class_id: str, user: dict = Depends(get_current_user)):
    students = await db.students.find({"class_id": class_id}).sort("name", 1).to_list(2000)
    return [clean(s) for s in students]


@api.post("/classes/{class_id}/students")
async def add_student(class_id: str, inp: StudentInput, user: dict = Depends(get_current_user)):
    doc = {"name": inp.name, "nis": inp.nis or "", "class_id": class_id,
           "created_at": datetime.now(timezone.utc).isoformat()}
    res = await db.students.insert_one(doc)
    return clean({**doc, "_id": res.inserted_id})


@api.post("/classes/{class_id}/students/batch")
async def add_students_batch(class_id: str, inp: StudentsBatchInput, user: dict = Depends(get_current_user)):
    docs = [{"name": s.name, "nis": s.nis or "", "class_id": class_id,
             "created_at": datetime.now(timezone.utc).isoformat()} for s in inp.students if s.name.strip()]
    if docs:
        await db.students.insert_many(docs)
    return {"inserted": len(docs)}


@api.patch("/students/{student_id}")
async def update_student(student_id: str, inp: StudentInput, user: dict = Depends(get_current_user)):
    await db.students.update_one({"_id": oid(student_id)}, {"$set": {"name": inp.name, "nis": inp.nis or ""}})
    s = await db.students.find_one({"_id": oid(student_id)})
    return clean(s)


@api.delete("/students/{student_id}")
async def delete_student(student_id: str, user: dict = Depends(get_current_user)):
    await db.students.delete_one({"_id": oid(student_id)})
    await db.grades.delete_many({"student_id": student_id})
    return {"ok": True}


@api.delete("/classes/{class_id}/students")
async def delete_all_students(class_id: str, user: dict = Depends(get_current_user)):
    docs = await db.students.find({"class_id": class_id}, {"_id": 1}).to_list(5000)
    ids = [str(d["_id"]) for d in docs]
    if ids:
        await db.students.delete_many({"class_id": class_id})
        await db.grades.delete_many({"student_id": {"$in": ids}})
    return {"ok": True, "deleted": len(ids)}


# ---------------------------------------------------------------------------
# Subjects (mata pelajaran) + weights
# ---------------------------------------------------------------------------
@api.get("/subjects")
async def list_subjects(class_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    q = {"class_id": class_id} if class_id else {}
    subs = await db.subjects.find(q).sort("name", 1).to_list(1000)
    out = []
    for s in subs:
        c = await db.classes.find_one({"_id": ObjectId(s["class_id"])})
        item = clean(s)
        item["class_name"] = c["name"] if c else None
        out.append(item)
    return out


def _check_weights(w: Weights):
    total = round(w.tugas + w.uh + w.uas, 2)
    if total != 100:
        raise HTTPException(status_code=400, detail="Total bobot Tugas + UH + UAS harus 100%")


@api.post("/subjects")
async def create_subject(inp: SubjectInput, user: dict = Depends(get_current_user)):
    _check_weights(inp.weights)
    doc = {
        "name": inp.name,
        "class_id": inp.class_id,
        "weights": inp.weights.model_dump(),
        "created_by": user["id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    res = await db.subjects.insert_one(doc)
    return clean({**doc, "_id": res.inserted_id})


@api.get("/subjects/{subject_id}")
async def get_subject(subject_id: str, user: dict = Depends(get_current_user)):
    s = await db.subjects.find_one({"_id": oid(subject_id)})
    if not s:
        raise HTTPException(status_code=404, detail="Mapel tidak ditemukan")
    return clean(s)


@api.patch("/subjects/{subject_id}")
async def update_subject(subject_id: str, inp: SubjectInput, user: dict = Depends(get_current_user)):
    _check_weights(inp.weights)
    await db.subjects.update_one(
        {"_id": oid(subject_id)},
        {"$set": {"name": inp.name, "weights": inp.weights.model_dump()}},
    )
    s = await db.subjects.find_one({"_id": oid(subject_id)})
    return clean(s)


@api.delete("/subjects/{subject_id}")
async def delete_subject(subject_id: str, user: dict = Depends(get_current_user)):
    await db.subjects.delete_one({"_id": oid(subject_id)})
    await db.assignments.delete_many({"subject_id": subject_id})
    await db.exams.delete_many({"subject_id": subject_id})
    await db.grades.delete_many({"subject_id": subject_id})
    return {"ok": True}


# ---------------------------------------------------------------------------
# Assignments (Tugas)
# ---------------------------------------------------------------------------
@api.get("/subjects/{subject_id}/assignments")
async def list_assignments(subject_id: str, user: dict = Depends(get_current_user)):
    items = await db.assignments.find({"subject_id": subject_id}).sort("created_at", 1).to_list(1000)
    return [clean(a) for a in items]


@api.post("/subjects/{subject_id}/assignments")
async def add_assignment(subject_id: str, inp: AssignmentInput, user: dict = Depends(get_current_user)):
    doc = {"subject_id": subject_id, "name": inp.name,
           "created_at": datetime.now(timezone.utc).isoformat()}
    res = await db.assignments.insert_one(doc)
    return clean({**doc, "_id": res.inserted_id})


@api.delete("/assignments/{assignment_id}")
async def delete_assignment(assignment_id: str, user: dict = Depends(get_current_user)):
    await db.assignments.delete_one({"_id": oid(assignment_id)})
    return {"ok": True}


# ---------------------------------------------------------------------------
# Exams (UH / UAS) with romawi sections
# ---------------------------------------------------------------------------
@api.get("/subjects/{subject_id}/exams")
async def list_exams(subject_id: str, user: dict = Depends(get_current_user)):
    items = await db.exams.find({"subject_id": subject_id}).sort("created_at", 1).to_list(1000)
    out = []
    for e in items:
        item = clean(e)
        item["max_score"] = exam_max(e)
        out.append(item)
    return out


@api.post("/subjects/{subject_id}/exams")
async def add_exam(subject_id: str, inp: ExamInput, user: dict = Depends(get_current_user)):
    doc = {
        "subject_id": subject_id,
        "name": inp.name,
        "type": inp.type if inp.type in {"UH", "UAS"} else "UH",
        "sections": [s.model_dump() for s in inp.sections],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    res = await db.exams.insert_one(doc)
    item = clean({**doc, "_id": res.inserted_id})
    item["max_score"] = exam_max(doc)
    return item


@api.patch("/exams/{exam_id}")
async def update_exam(exam_id: str, inp: ExamInput, user: dict = Depends(get_current_user)):
    upd = {"name": inp.name, "type": inp.type, "sections": [s.model_dump() for s in inp.sections]}
    await db.exams.update_one({"_id": oid(exam_id)}, {"$set": upd})
    e = await db.exams.find_one({"_id": oid(exam_id)})
    item = clean(e)
    item["max_score"] = exam_max(e)
    return item


@api.delete("/exams/{exam_id}")
async def delete_exam(exam_id: str, user: dict = Depends(get_current_user)):
    await db.exams.delete_one({"_id": oid(exam_id)})
    return {"ok": True}


# ---------------------------------------------------------------------------
# Grades: get computed grid + save batch
# ---------------------------------------------------------------------------
@api.get("/subjects/{subject_id}/grades")
async def get_grades(subject_id: str, user: dict = Depends(get_current_user)):
    subject = await db.subjects.find_one({"_id": oid(subject_id)})
    if not subject:
        raise HTTPException(status_code=404, detail="Mapel tidak ditemukan")
    class_id = subject["class_id"]
    students = await db.students.find({"class_id": class_id}).sort("name", 1).to_list(2000)
    assignments = await db.assignments.find({"subject_id": subject_id}).sort("created_at", 1).to_list(1000)
    exams = await db.exams.find({"subject_id": subject_id}).sort("created_at", 1).to_list(1000)
    grades = await db.grades.find({"subject_id": subject_id}).to_list(5000)
    gmap = {g["student_id"]: g for g in grades}

    rows = []
    for st in students:
        sid = str(st["_id"])
        g = gmap.get(sid, {})
        computed = compute_student(subject, assignments, exams, g)
        rows.append({
            "student_id": sid,
            "name": st["name"],
            "nis": st.get("nis", ""),
            "tugas": g.get("tugas", {}),
            "exams": g.get("exams", {}),
            **computed,
        })

    return {
        "subject": clean(subject),
        "assignments": [clean(a) for a in assignments],
        "exams": [{**clean(e), "max_score": exam_max(e)} for e in exams],
        "rows": rows,
    }


@api.post("/grades/save")
async def save_grades(inp: GradesBatchInput, user: dict = Depends(get_current_user)):
    for g in inp.grades:
        await db.grades.update_one(
            {"subject_id": inp.subject_id, "student_id": g.student_id},
            {"$set": {
                "subject_id": inp.subject_id,
                "student_id": g.student_id,
                "tugas": g.tugas,
                "exams": g.exams,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }},
            upsert=True,
        )
    return {"ok": True, "saved": len(inp.grades)}


# ---------------------------------------------------------------------------
# Dashboard stats
# ---------------------------------------------------------------------------
@api.get("/stats")
async def stats(user: dict = Depends(get_current_user)):
    classes = await db.classes.count_documents({})
    students = await db.students.count_documents({})
    subjects = await db.subjects.count_documents({})
    users = await db.users.count_documents({})
    return {"classes": classes, "students": students, "subjects": subjects, "users": users}


# ---------------------------------------------------------------------------
# Bootstrap
# ---------------------------------------------------------------------------
_bootstrap_done = False


async def ensure_bootstrap():
    """Idempotent DB bootstrap (index + super admin). Safe to call many times."""
    global _bootstrap_done
    if _bootstrap_done:
        return
    await db.users.create_index("email", unique=True)
    admin_email = os.environ["ADMIN_EMAIL"].lower()
    admin_password = os.environ["ADMIN_PASSWORD"]
    admin_name = os.environ.get("ADMIN_NAME", "Super Admin")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        await db.users.insert_one({
            "name": admin_name,
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "role": "super_admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Seeded super admin %s", admin_email)
    else:
        upd = {"role": "super_admin"}
        if not verify_password(admin_password, existing["password_hash"]):
            upd["password_hash"] = hash_password(admin_password)
        await db.users.update_one({"email": admin_email}, {"$set": upd})
    _bootstrap_done = True


@app.on_event("startup")
async def startup():
    await ensure_bootstrap()


@app.middleware("http")
async def _serverless_guard(request: Request, call_next):
    """Keep the Motor client bound to the currently running event loop and make
    sure bootstrap has run. This makes the app reliable on serverless platforms
    (e.g. Vercel) where the process is reused across event loops and lifespan
    startup events may not fire. No-op on normal long-running servers."""
    global client, db, _bootstrap_done
    loop = asyncio.get_event_loop()
    if getattr(app.state, "_bound_loop", None) is not loop:
        client = AsyncIOMotorClient(mongo_url)
        db = client[os.environ["DB_NAME"]]
        app.state._bound_loop = loop
        _bootstrap_done = False
    if not _bootstrap_done:
        try:
            await ensure_bootstrap()
        except Exception as exc:  # pragma: no cover
            logger.warning("bootstrap skipped: %s", exc)
    return await call_next(request)


@app.on_event("shutdown")
async def shutdown():
    client.close()


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
