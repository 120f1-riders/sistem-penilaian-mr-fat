import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { apiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Users, ChevronRight, Trash2, Pencil, GraduationCap } from "lucide-react";
import { toast } from "sonner";

export default function Classes() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    api.get("/classes").then((res) => setClasses(res.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const openNew = () => {
    setEditing(null);
    setName("");
    setOpen(true);
  };
  const openEdit = (c) => {
    setEditing(c);
    setName(c.name);
    setOpen(true);
  };

  const save = async () => {
    if (!name.trim()) return;
    try {
      if (editing) {
        await api.patch(`/classes/${editing.id}`, { name });
        toast.success("Kelas diperbarui");
      } else {
        await api.post("/classes", { name });
        toast.success("Kelas ditambahkan");
      }
      setOpen(false);
      load();
    } catch (err) {
      toast.error(apiError(err.response?.data?.detail));
    }
  };

  const remove = async () => {
    try {
      await api.delete(`/classes/${toDelete.id}`);
      toast.success("Kelas dihapus");
      setToDelete(null);
      load();
    } catch (err) {
      toast.error(apiError(err.response?.data?.detail));
    }
  };

  return (
    <div className="animate-fade-up">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">Manajemen</p>
          <h1 className="mt-1 font-head text-3xl font-bold tracking-tight text-slate-900">Kelas & Siswa</h1>
        </div>
        <Button data-testid="add-class-button" onClick={openNew} className="rounded-full bg-emerald-500 hover:bg-emerald-600">
          <Plus className="h-4 w-4" /> Tambah Kelas
        </Button>
      </div>

      {loading ? (
        <p className="mt-10 text-slate-400">Memuat...</p>
      ) : classes.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <GraduationCap className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-4 font-head text-lg font-semibold text-slate-800">Belum ada kelas</h3>
          <p className="mt-1 text-sm text-slate-500">Buat kelas pertama Anda untuk mulai menambahkan siswa.</p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((c) => (
            <div
              key={c.id}
              data-testid={`class-card-${c.id}`}
              className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition-transform hover:-translate-y-0.5"
            >
              <div className="flex items-start justify-between">
                <div
                  className="cursor-pointer"
                  data-testid={`open-class-${c.id}`}
                  onClick={() => navigate(`/kelas/${c.id}`)}
                >
                  <h3 className="font-head text-xl font-semibold text-slate-900">{c.name}</h3>
                  <div className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
                    <Users className="h-4 w-4" />
                    {c.student_count} siswa
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    data-testid={`edit-class-${c.id}`}
                    onClick={() => openEdit(c)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    data-testid={`delete-class-${c.id}`}
                    onClick={() => setToDelete(c)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <button
                data-testid={`enter-class-${c.id}`}
                onClick={() => navigate(`/kelas/${c.id}`)}
                className="mt-4 flex w-full items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-700"
              >
                Kelola kelas
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Kelas" : "Tambah Kelas"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="class-name">Nama Kelas</Label>
            <Input
              id="class-name"
              data-testid="class-name-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Kelas 10-A"
              onKeyDown={(e) => e.key === "Enter" && save()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button data-testid="save-class-button" onClick={save} className="bg-emerald-500 hover:bg-emerald-600">
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus kelas "{toDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Semua siswa, mata pelajaran, dan nilai di kelas ini akan ikut terhapus. Tindakan ini tidak bisa dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction data-testid="confirm-delete-class" onClick={remove} className="bg-red-600 hover:bg-red-700">
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
