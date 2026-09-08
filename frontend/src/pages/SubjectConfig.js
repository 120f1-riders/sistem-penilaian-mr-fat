import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api, { apiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ArrowLeft, Plus, Trash2, Save, ClipboardList, FileText, ListChecks } from "lucide-react";
import { toast } from "sonner";

function newSection() {
  return { id: Math.random().toString(36).slice(2, 9), name: "", jumlah_soal: 0, bobot_per_soal: 0 };
}

export default function SubjectConfig() {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const [subject, setSubject] = useState(null);
  const [weights, setWeights] = useState({ tugas: 30, uh: 30, uas: 40 });
  const [assignments, setAssignments] = useState([]);
  const [exams, setExams] = useState([]);
  const [newAssignment, setNewAssignment] = useState("");

  const [examOpen, setExamOpen] = useState(false);
  const [examForm, setExamForm] = useState(null);

  const load = useCallback(() => {
    api.get(`/subjects/${subjectId}`).then((res) => {
      setSubject(res.data);
      setWeights(res.data.weights);
    });
    api.get(`/subjects/${subjectId}/assignments`).then((res) => setAssignments(res.data));
    api.get(`/subjects/${subjectId}/exams`).then((res) => setExams(res.data));
  }, [subjectId]);
  useEffect(load, [load]);

  const weightTotal = Number(weights.tugas) + Number(weights.uh) + Number(weights.uas);

  const saveWeights = async () => {
    if (weightTotal !== 100) {
      toast.error("Total bobot harus 100%");
      return;
    }
    await api.patch(`/subjects/${subjectId}`, {
      name: subject.name,
      class_id: subject.class_id,
      weights: { tugas: Number(weights.tugas), uh: Number(weights.uh), uas: Number(weights.uas) },
    });
    toast.success("Bobot disimpan");
  };

  const addAssignment = async () => {
    if (!newAssignment.trim()) return;
    await api.post(`/subjects/${subjectId}/assignments`, { name: newAssignment });
    setNewAssignment("");
    toast.success("Tugas ditambahkan");
    load();
  };
  const delAssignment = async (id) => {
    await api.delete(`/assignments/${id}`);
    load();
  };

  const openNewExam = () => {
    setExamForm({ name: "", type: "UH", sections: [newSection()] });
    setExamOpen(true);
  };
  const openEditExam = (e) => {
    setExamForm({ id: e.id, name: e.name, type: e.type, sections: e.sections.length ? e.sections : [newSection()] });
    setExamOpen(true);
  };

  const examMax = (sections) =>
    sections.reduce((sum, s) => sum + (Number(s.jumlah_soal) || 0) * (Number(s.bobot_per_soal) || 0), 0);

  const saveExam = async () => {
    if (!examForm.name.trim()) {
      toast.error("Nama ujian wajib diisi");
      return;
    }
    const payload = {
      name: examForm.name,
      type: examForm.type,
      sections: examForm.sections.map((s) => ({
        id: s.id,
        name: s.name,
        jumlah_soal: Number(s.jumlah_soal) || 0,
        bobot_per_soal: Number(s.bobot_per_soal) || 0,
      })),
    };
    if (examForm.id) {
      await api.patch(`/exams/${examForm.id}`, payload);
    } else {
      await api.post(`/subjects/${subjectId}/exams`, payload);
    }
    toast.success("Ujian disimpan");
    setExamOpen(false);
    load();
  };

  const delExam = async (id) => {
    await api.delete(`/exams/${id}`);
    load();
  };

  const setSection = (idx, key, val) =>
    setExamForm((f) => ({
      ...f,
      sections: f.sections.map((s, i) => (i === idx ? { ...s, [key]: val } : s)),
    }));

  if (!subject) return <p className="text-slate-400">Memuat...</p>;

  return (
    <div className="animate-fade-up">
      <button
        data-testid="back-to-class"
        onClick={() => navigate(`/kelas/${subject.class_id}`)}
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali
      </button>

      <div className="mt-3 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">Konfigurasi Rubrik</p>
          <h1 className="mt-1 font-head text-3xl font-bold tracking-tight text-slate-900">{subject.name}</h1>
        </div>
        <Link
          to={`/mapel/${subjectId}/nilai`}
          data-testid="go-to-grades"
          className="flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600"
        >
          <ClipboardList className="h-4 w-4" /> Input Nilai
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Weights */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-1">
          <h3 className="font-head text-lg font-semibold text-slate-900">Bobot Komponen</h3>
          <p className="mt-1 text-sm text-slate-500">Total harus 100%.</p>
          <div className="mt-4 space-y-3">
            {["tugas", "uh", "uas"].map((k) => (
              <div key={k} className="flex items-center justify-between gap-3">
                <Label className="uppercase">{k}</Label>
                <div className="flex items-center gap-1">
                  <Input
                    type="number"
                    data-testid={`config-weight-${k}`}
                    className="w-24"
                    value={weights[k]}
                    onChange={(e) => setWeights((w) => ({ ...w, [k]: e.target.value }))}
                  />
                  <span className="text-slate-400">%</span>
                </div>
              </div>
            ))}
          </div>
          <p className={`mt-3 text-sm ${weightTotal === 100 ? "text-emerald-600" : "text-red-500"}`}>
            Total: {weightTotal}%
          </p>
          <Button
            data-testid="save-weights-button"
            onClick={saveWeights}
            className="mt-4 w-full rounded-full bg-emerald-500 hover:bg-emerald-600"
          >
            <Save className="h-4 w-4" /> Simpan Bobot
          </Button>
        </div>

        {/* Assignments */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-emerald-600" />
            <h3 className="font-head text-lg font-semibold text-slate-900">Kategori Tugas</h3>
          </div>
          <p className="mt-1 text-sm text-slate-500">Tambah jenis tugas (Tugas 1, PR, Praktik, dll). Skala nilai 0-100.</p>
          <div className="mt-4 flex gap-2">
            <Input
              data-testid="new-assignment-input"
              value={newAssignment}
              onChange={(e) => setNewAssignment(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addAssignment()}
              placeholder="Nama tugas, mis. Tugas 1"
            />
            <Button data-testid="add-assignment-button" onClick={addAssignment} className="bg-emerald-500 hover:bg-emerald-600">
              <Plus className="h-4 w-4" /> Tambah
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {assignments.length === 0 && <p className="text-sm text-slate-400">Belum ada tugas.</p>}
            {assignments.map((a) => (
              <span
                key={a.id}
                data-testid={`assignment-chip-${a.id}`}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-50 py-1.5 pl-3 pr-2 text-sm font-medium text-emerald-700"
              >
                {a.name}
                <button
                  data-testid={`delete-assignment-${a.id}`}
                  onClick={() => delAssignment(a.id)}
                  className="rounded-full p-0.5 hover:bg-emerald-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Exams */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ListChecks className="h-5 w-5 text-emerald-600" />
            <h3 className="font-head text-lg font-semibold text-slate-900">Ulangan (UH & UAS) berbasis Romawi</h3>
          </div>
          <Button data-testid="add-exam-button" onClick={openNewExam} className="rounded-full bg-emerald-500 hover:bg-emerald-600">
            <Plus className="h-4 w-4" /> Buat Ujian
          </Button>
        </div>

        {exams.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">Belum ada ujian. Buat UH atau UAS dan bagi menjadi beberapa Romawi.</p>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {exams.map((e) => (
              <div key={e.id} data-testid={`exam-card-${e.id}`} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${e.type === "UAS" ? "bg-violet-100 text-violet-700" : "bg-blue-100 text-blue-700"}`}>
                      {e.type}
                    </span>
                    <span className="font-medium text-slate-800">{e.name}</span>
                  </div>
                  <div className="flex gap-1">
                    <button
                      data-testid={`edit-exam-${e.id}`}
                      onClick={() => openEditExam(e)}
                      className="rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
                    >
                      Edit
                    </button>
                    <button
                      data-testid={`delete-exam-${e.id}`}
                      onClick={() => delExam(e.id)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-3 space-y-1">
                  {e.sections.map((s) => (
                    <div key={s.id} className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">{s.name || "Bagian"}</span>
                      <span className="font-mono text-xs text-slate-400">
                        {s.jumlah_soal} × {s.bobot_per_soal} = {s.jumlah_soal * s.bobot_per_soal}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2 border-t border-slate-100 pt-2 text-right text-sm">
                  Skor maksimal: <span className={`font-bold ${e.max_score === 100 ? "text-emerald-600" : "text-slate-800"}`}>{e.max_score}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Exam dialog */}
      <Dialog open={examOpen} onOpenChange={setExamOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{examForm?.id ? "Edit Ujian" : "Buat Ujian"}</DialogTitle>
          </DialogHeader>
          {examForm && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Nama Ujian</Label>
                  <Input
                    data-testid="exam-name-input"
                    value={examForm.name}
                    onChange={(e) => setExamForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="UH 1 / UAS Ganjil"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tipe</Label>
                  <Select value={examForm.type} onValueChange={(v) => setExamForm((f) => ({ ...f, type: v }))}>
                    <SelectTrigger data-testid="exam-type-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UH">Ulangan Harian (UH)</SelectItem>
                      <SelectItem value="UAS">Ujian Akhir Semester (UAS)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <Label>Bagian / Romawi</Label>
                  <Button
                    size="sm"
                    variant="outline"
                    data-testid="add-section-button"
                    onClick={() => setExamForm((f) => ({ ...f, sections: [...f.sections, newSection()] }))}
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah Bagian
                  </Button>
                </div>
                <div className="mt-2 space-y-2">
                  <div className="grid grid-cols-[1fr_90px_90px_70px_36px] gap-2 px-1 text-xs font-medium text-slate-400">
                    <span>Nama Bagian</span>
                    <span>Jml Soal</span>
                    <span>Bobot/Soal</span>
                    <span>Maks</span>
                    <span></span>
                  </div>
                  {examForm.sections.map((s, idx) => (
                    <div key={s.id} className="grid grid-cols-[1fr_90px_90px_70px_36px] items-center gap-2">
                      <Input
                        data-testid={`section-name-${idx}`}
                        value={s.name}
                        onChange={(e) => setSection(idx, "name", e.target.value)}
                        placeholder="Romawi I (PG)"
                      />
                      <Input
                        type="number"
                        data-testid={`section-jumlah-${idx}`}
                        value={s.jumlah_soal}
                        onChange={(e) => setSection(idx, "jumlah_soal", e.target.value)}
                      />
                      <Input
                        type="number"
                        data-testid={`section-bobot-${idx}`}
                        value={s.bobot_per_soal}
                        onChange={(e) => setSection(idx, "bobot_per_soal", e.target.value)}
                      />
                      <span className="text-center font-mono text-sm text-slate-600">
                        {(Number(s.jumlah_soal) || 0) * (Number(s.bobot_per_soal) || 0)}
                      </span>
                      <button
                        data-testid={`remove-section-${idx}`}
                        onClick={() => setExamForm((f) => ({ ...f, sections: f.sections.filter((_, i) => i !== idx) }))}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <p className={`mt-3 text-sm ${examMax(examForm.sections) === 100 ? "text-emerald-600" : "text-amber-600"}`}>
                  Total skor maksimal: <span className="font-bold">{examMax(examForm.sections)}</span>
                  {examMax(examForm.sections) !== 100 && " (disarankan 100)"}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setExamOpen(false)}>Batal</Button>
            <Button data-testid="save-exam-button" onClick={saveExam} className="bg-emerald-500 hover:bg-emerald-600">
              Simpan Ujian
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
