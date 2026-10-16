import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api, { apiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Users,
  BookOpen,
  Settings2,
  ClipboardList,
} from "lucide-react";
import { toast } from "sonner";

export default function ClassDetail() {
  const { classId } = useParams();
  const navigate = useNavigate();
  const [cls, setCls] = useState(null);
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState("");
  const [delAllOpen, setDelAllOpen] = useState(false);
  const [subjOpen, setSubjOpen] = useState(false);
  const [subjForm, setSubjForm] = useState({ name: "", tugas: 30, uh: 30, uas: 40 });

  const loadAll = () => {
    api.get("/classes").then((res) => setCls(res.data.find((c) => c.id === classId)));
    api.get(`/classes/${classId}/students`).then((res) => setStudents(res.data));
    api.get("/subjects", { params: { class_id: classId } }).then((res) => setSubjects(res.data));
  };
  useEffect(loadAll, [classId]);

  const addBatch = async () => {
    const names = batchText.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!names.length) return;
    try {
      await api.post(`/classes/${classId}/students/batch`, {
        students: names.map((n) => ({ name: n, nis: "" })),
      });
      toast.success(`${names.length} siswa ditambahkan`);
      setBatchText("");
      setBatchOpen(false);
      loadAll();
    } catch (err) {
      toast.error(apiError(err.response?.data?.detail));
    }
  };

  const delStudent = async (id) => {
    await api.delete(`/students/${id}`);
    toast.success("Siswa dihapus");
    loadAll();
  };

  const delAllStudents = async () => {
    try {
      const { data } = await api.delete(`/classes/${classId}/students`);
      toast.success(`${data.deleted ?? students.length} siswa dihapus`);
      setDelAllOpen(false);
      loadAll();
    } catch (err) {
      toast.error(apiError(err.response?.data?.detail) || err.message);
    }
  };

  const subjWeightTotal = Number(subjForm.tugas) + Number(subjForm.uh) + Number(subjForm.uas);

  const createSubject = async () => {
    if (!subjForm.name.trim()) return;
    if (subjWeightTotal !== 100) {
      toast.error("Total bobot harus 100%");
      return;
    }
    try {
      await api.post("/subjects", {
        name: subjForm.name,
        class_id: classId,
        weights: { tugas: Number(subjForm.tugas), uh: Number(subjForm.uh), uas: Number(subjForm.uas) },
      });
      toast.success("Mata pelajaran ditambahkan");
      setSubjForm({ name: "", tugas: 30, uh: 30, uas: 40 });
      setSubjOpen(false);
      loadAll();
    } catch (err) {
      toast.error(apiError(err.response?.data?.detail));
    }
  };

  const delSubject = async (id) => {
    await api.delete(`/subjects/${id}`);
    toast.success("Mapel dihapus");
    loadAll();
  };

  return (
    <div className="animate-fade-up">
      <button
        data-testid="back-to-classes"
        onClick={() => navigate("/kelas")}
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke daftar kelas
      </button>

      <div className="mt-3 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500 text-white">
          <Users className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-head text-3xl font-bold tracking-tight text-slate-900">{cls?.name || "..."}</h1>
          <p className="text-sm text-slate-500">{students.length} siswa · {subjects.length} mata pelajaran</p>
        </div>
      </div>

      <Tabs defaultValue="siswa" className="mt-8">
        <TabsList>
          <TabsTrigger value="siswa" data-testid="tab-siswa">
            <Users className="mr-1.5 h-4 w-4" /> Siswa
          </TabsTrigger>
          <TabsTrigger value="mapel" data-testid="tab-mapel">
            <BookOpen className="mr-1.5 h-4 w-4" /> Mata Pelajaran
          </TabsTrigger>
        </TabsList>

        <TabsContent value="siswa" className="mt-6">
          <div className="mb-4 flex items-center justify-end gap-2">
            {students.length > 0 && (
              <Button
                data-testid="delete-all-students-button"
                variant="outline"
                onClick={() => setDelAllOpen(true)}
                className="rounded-full border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" /> Hapus Semua Siswa
              </Button>
            )}
            <Button
              data-testid="add-students-batch-button"
              onClick={() => setBatchOpen(true)}
              className="rounded-full bg-emerald-500 hover:bg-emerald-600"
            >
              <Plus className="h-4 w-4" /> Tambah Siswa
            </Button>
          </div>
          {students.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
              Belum ada siswa. Tambahkan daftar siswa untuk kelas ini.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Nama Siswa</TableHead>
                    <TableHead>NIS</TableHead>
                    <TableHead className="w-16 text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((s, i) => (
                    <TableRow key={s.id} data-testid={`student-row-${s.id}`}>
                      <TableCell className="text-slate-400">{i + 1}</TableCell>
                      <TableCell className="font-medium text-slate-800">{s.name}</TableCell>
                      <TableCell className="font-mono text-sm text-slate-500">{s.nis || "-"}</TableCell>
                      <TableCell className="text-right">
                        <button
                          data-testid={`delete-student-${s.id}`}
                          onClick={() => delStudent(s.id)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="mapel" className="mt-6">
          <div className="mb-4 flex justify-end">
            <Button
              data-testid="add-subject-button"
              onClick={() => setSubjOpen(true)}
              className="rounded-full bg-emerald-500 hover:bg-emerald-600"
            >
              <Plus className="h-4 w-4" /> Tambah Mapel
            </Button>
          </div>
          {subjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
              Belum ada mata pelajaran. Tambahkan mapel beserta bobot Tugas/UH/UAS.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {subjects.map((s) => (
                <div key={s.id} data-testid={`subject-card-${s.id}`} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between">
                    <h3 className="font-head text-lg font-semibold text-slate-900">{s.name}</h3>
                    <button
                      data-testid={`delete-subject-${s.id}`}
                      onClick={() => delSubject(s.id)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 flex gap-2 text-xs">
                    <span className="rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-700">Tugas {s.weights.tugas}%</span>
                    <span className="rounded-md bg-blue-50 px-2 py-1 font-medium text-blue-700">UH {s.weights.uh}%</span>
                    <span className="rounded-md bg-violet-50 px-2 py-1 font-medium text-violet-700">UAS {s.weights.uas}%</span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Link
                      to={`/mapel/${s.id}/konfigurasi`}
                      data-testid={`config-subject-${s.id}`}
                      className="flex items-center justify-center gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Settings2 className="h-4 w-4" /> Rubrik
                    </Link>
                    <Link
                      to={`/mapel/${s.id}/nilai`}
                      data-testid={`grade-subject-${s.id}`}
                      className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-600"
                    >
                      <ClipboardList className="h-4 w-4" /> Input Nilai
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Delete all students dialog */}
      <Dialog open={delAllOpen} onOpenChange={setDelAllOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus semua siswa?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600" data-testid="delete-all-students-warning">
            Seluruh <span className="font-semibold text-slate-900">{students.length} siswa</span> di kelas{" "}
            <span className="font-semibold text-slate-900">{cls?.name}</span> beserta semua nilai mereka akan
            dihapus permanen. Tindakan ini tidak bisa dibatalkan.
          </p>
          <DialogFooter>
            <Button variant="outline" data-testid="cancel-delete-all-students" onClick={() => setDelAllOpen(false)}>
              Batal
            </Button>
            <Button
              data-testid="confirm-delete-all-students"
              onClick={delAllStudents}
              className="bg-red-500 hover:bg-red-600"
            >
              <Trash2 className="h-4 w-4" /> Hapus Semua
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Batch students dialog */}
      <Dialog open={batchOpen} onOpenChange={setBatchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Siswa</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label>Daftar nama siswa (satu nama per baris)</Label>
            <Textarea
              data-testid="batch-students-textarea"
              rows={8}
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              placeholder={"Ahmad Fauzi\nSiti Nurhaliza\nBudi Santoso"}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBatchOpen(false)}>Batal</Button>
            <Button data-testid="save-batch-students" onClick={addBatch} className="bg-emerald-500 hover:bg-emerald-600">
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Subject dialog */}
      <Dialog open={subjOpen} onOpenChange={setSubjOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Mata Pelajaran</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nama Mapel</Label>
              <Input
                data-testid="subject-name-input"
                value={subjForm.name}
                onChange={(e) => setSubjForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Matematika"
              />
            </div>
            <div>
              <Label>Bobot Komponen (%)</Label>
              <div className="mt-2 grid grid-cols-3 gap-3">
                {["tugas", "uh", "uas"].map((k) => (
                  <div key={k} className="space-y-1">
                    <span className="text-xs uppercase text-slate-400">{k}</span>
                    <Input
                      type="number"
                      data-testid={`weight-${k}-input`}
                      value={subjForm[k]}
                      onChange={(e) => setSubjForm((f) => ({ ...f, [k]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
              <p className={`mt-2 text-sm ${subjWeightTotal === 100 ? "text-emerald-600" : "text-red-500"}`}>
                Total: {subjWeightTotal}% {subjWeightTotal === 100 ? "✓" : "(harus 100%)"}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubjOpen(false)}>Batal</Button>
            <Button data-testid="save-subject-button" onClick={createSubject} className="bg-emerald-500 hover:bg-emerald-600">
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
