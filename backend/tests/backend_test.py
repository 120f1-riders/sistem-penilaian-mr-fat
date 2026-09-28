"""
Backend API tests for Sistem Penilaian Siswa.
Covers: auth (login/register/me), classes, students batch, subjects, weights validation,
assignments, exams (sections), grades save/get + calculation, users management, stats.
"""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") if os.environ.get("REACT_APP_BACKEND_URL") else "https://vercel-upload-guide.preview.emergentagent.com"
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "asyrofi.fathan@gmail.com"
ADMIN_PASSWORD = "admin123"


# ------------------ Fixtures ------------------
@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=30)
    assert r.status_code == 200, f"Admin login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data and data["user"]["role"] == "super_admin"
    return data["token"]


@pytest.fixture(scope="session")
def admin_client(admin_token):
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def guru_creds():
    # Create fresh test guru
    email = f"TEST_guru_{uuid.uuid4().hex[:6]}@sekolah.id"
    password = "guru12345"
    r = requests.post(f"{API}/auth/register", json={
        "name": "TEST Guru", "email": email, "password": password, "role": "guru"
    }, timeout=30)
    assert r.status_code == 200, r.text
    data = r.json()
    return {"email": email, "password": password, "token": data["token"], "id": data["user"]["id"]}


@pytest.fixture(scope="session")
def guru_client(guru_creds):
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {guru_creds['token']}", "Content-Type": "application/json"})
    return s


# ------------------ Auth ------------------
class TestAuth:
    def test_login_admin(self, admin_token):
        assert isinstance(admin_token, str) and len(admin_token) > 20

    def test_login_wrong_password(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me(self, admin_client):
        r = admin_client.get(f"{API}/auth/me")
        assert r.status_code == 200
        assert r.json()["email"] == ADMIN_EMAIL

    def test_me_no_token(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_register_duplicate(self, guru_creds):
        r = requests.post(f"{API}/auth/register", json={
            "name": "dup", "email": guru_creds["email"], "password": "x12345", "role": "guru"
        })
        assert r.status_code == 400


# ------------------ Stats ------------------
class TestStats:
    def test_stats_shape(self, admin_client):
        r = admin_client.get(f"{API}/stats")
        assert r.status_code == 200
        d = r.json()
        for k in ("classes", "students", "subjects", "users"):
            assert k in d and isinstance(d[k], int)


# ------------------ Full flow: class -> students -> subject -> assignment -> exam -> grades ------------------
@pytest.fixture(scope="session")
def flow(admin_client):
    """Create class, students, subject, assignment, exam and save grades. Return ids."""
    # Class
    r = admin_client.post(f"{API}/classes", json={"name": f"TEST Kelas {uuid.uuid4().hex[:4]}"})
    assert r.status_code == 200, r.text
    cls = r.json()
    class_id = cls["id"]

    # Batch students
    r = admin_client.post(f"{API}/classes/{class_id}/students/batch", json={
        "students": [{"name": "TEST Ali"}, {"name": "TEST Budi"}, {"name": "TEST Citra"}]
    })
    assert r.status_code == 200 and r.json()["inserted"] == 3

    r = admin_client.get(f"{API}/classes/{class_id}/students")
    students = r.json()
    assert len(students) == 3

    # Subject with weights 30/30/40
    r = admin_client.post(f"{API}/subjects", json={
        "name": "TEST Matematika", "class_id": class_id,
        "weights": {"tugas": 30, "uh": 30, "uas": 40}
    })
    assert r.status_code == 200
    subject = r.json()
    subject_id = subject["id"]

    # Assignment
    r = admin_client.post(f"{API}/subjects/{subject_id}/assignments", json={"name": "Tugas 1"})
    assert r.status_code == 200
    a1 = r.json()

    # Exams: UH with sections [10 soal x 5, 5 soal x 10] => max = 50+50=100
    r = admin_client.post(f"{API}/subjects/{subject_id}/exams", json={
        "name": "UH1", "type": "UH",
        "sections": [
            {"id": "I", "name": "I", "jumlah_soal": 10, "bobot_per_soal": 5},
            {"id": "II", "name": "II", "jumlah_soal": 5, "bobot_per_soal": 10},
        ]
    })
    assert r.status_code == 200
    uh = r.json()
    assert uh["max_score"] == 100

    # UAS with 2 sections total max 100
    r = admin_client.post(f"{API}/subjects/{subject_id}/exams", json={
        "name": "UAS", "type": "UAS",
        "sections": [
            {"id": "I", "name": "I", "jumlah_soal": 20, "bobot_per_soal": 2},
            {"id": "II", "name": "II", "jumlah_soal": 6, "bobot_per_soal": 10},
        ]
    })
    assert r.status_code == 200
    uas = r.json()
    # 20*2=40 + 6*10=60 => 100
    assert uas["max_score"] == 100

    # Save grades for first student:
    # Tugas: 80. Input ujian = jumlah jawaban benar per Romawi.
    # UH -> 90 poin: I: 8 benar x5 = 40, II: 5 benar x10 = 50 (maks 100)
    # UAS -> 80 poin: I: 20 benar x2 = 40, II: 4 benar x10 = 40 (maks 100)
    payload = {
        "subject_id": subject_id,
        "grades": [
            {
                "student_id": students[0]["id"],
                "tugas": {a1["id"]: 80},
                "exams": {
                    uh["id"]: {"I": 8, "II": 5},
                    uas["id"]: {"I": 20, "II": 4},
                },
            }
        ]
    }
    r = admin_client.post(f"{API}/grades/save", json=payload)
    assert r.status_code == 200 and r.json()["saved"] == 1

    return {
        "class_id": class_id, "subject_id": subject_id,
        "assignment_id": a1["id"], "uh_id": uh["id"], "uas_id": uas["id"],
        "students": students,
    }


class TestGrades:
    def test_grid_and_calculation(self, admin_client, flow):
        r = admin_client.get(f"{API}/subjects/{flow['subject_id']}/grades")
        assert r.status_code == 200
        data = r.json()
        assert len(data["rows"]) == 3
        # Row for first student: tugas 80x30 + uh 90x30 + uas 80x40 = 83.0 B
        row = next(r for r in data["rows"] if r["student_id"] == flow["students"][0]["id"])
        assert row["tugas_avg"] == 80.0
        assert row["uh_avg"] == 90.0
        assert row["uas_avg"] == 80.0
        assert row["final"] == 83.0
        assert row["letter"] == "B"

    def test_persistence_after_reload(self, admin_client, flow):
        r = admin_client.get(f"{API}/subjects/{flow['subject_id']}/grades")
        row = next(r for r in r.json()["rows"] if r["student_id"] == flow["students"][0]["id"])
        assert row["tugas"][flow["assignment_id"]] == 80
        assert row["exams"][flow["uh_id"]]["I"] == 8

    def test_exam_scaled_clamped(self, admin_client, flow):
        # Jawaban benar melebihi jumlah soal harus di-clamp ke jumlah soal per bagian
        payload = {
            "subject_id": flow["subject_id"],
            "grades": [
                {"student_id": flow["students"][1]["id"],
                 "tugas": {flow["assignment_id"]: 100},
                 "exams": {
                     flow["uh_id"]: {"I": 999, "II": 999},
                     flow["uas_id"]: {"I": 999, "II": 999},
                 }}
            ]
        }
        r = admin_client.post(f"{API}/grades/save", json=payload)
        assert r.status_code == 200
        r = admin_client.get(f"{API}/subjects/{flow['subject_id']}/grades")
        row = next(x for x in r.json()["rows"] if x["student_id"] == flow["students"][1]["id"])
        assert row["uh_avg"] == 100.0 and row["uas_avg"] == 100.0
        assert row["final"] == 100.0
        assert row["letter"] == "M"


# ------------------ Users management ------------------
class TestUsers:
    def test_guru_cannot_list_users(self, guru_client):
        r = guru_client.get(f"{API}/users")
        assert r.status_code == 403

    def test_admin_list_users(self, admin_client):
        r = admin_client.get(f"{API}/users")
        assert r.status_code == 200 and isinstance(r.json(), list)

    def test_admin_cannot_delete_self(self, admin_client):
        me = admin_client.get(f"{API}/auth/me").json()
        r = admin_client.delete(f"{API}/users/{me['id']}")
        assert r.status_code == 400

    def test_update_role(self, admin_client, guru_creds):
        r = admin_client.patch(f"{API}/users/{guru_creds['id']}", json={"role": "wali_kelas"})
        assert r.status_code == 200 and r.json()["role"] == "wali_kelas"
        # revert
        admin_client.patch(f"{API}/users/{guru_creds['id']}", json={"role": "guru"})


# ------------------ Subject weight validation (backend does not enforce; frontend does) ------------------
class TestWeights:
    def test_backend_accepts_any_weights(self, admin_client, flow):
        # Backend doesn't reject weights != 100 (validation is frontend-side per spec)
        r = admin_client.post(f"{API}/subjects", json={
            "name": "TEST BadW", "class_id": flow["class_id"],
            "weights": {"tugas": 50, "uh": 30, "uas": 40}
        })
        # This documents behavior; expect 200 (frontend enforces sum==100).
        assert r.status_code == 200


# ------------------ Cleanup ------------------
@pytest.fixture(scope="session", autouse=True)
def cleanup(admin_client, guru_creds, flow):
    yield
    try:
        admin_client.delete(f"{API}/classes/{flow['class_id']}")
    except Exception:
        pass
    try:
        admin_client.delete(f"{API}/users/{guru_creds['id']}")
    except Exception:
        pass
