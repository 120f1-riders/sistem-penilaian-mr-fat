import { useEffect, useState } from "react";
import api, { apiError } from "@/lib/api";
import { useAuth, ROLE_LABELS } from "@/context/AuthContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

const ROLE_STYLE = {
  super_admin: "bg-emerald-100 text-emerald-700",
  guru: "bg-blue-100 text-blue-700",
  wali_kelas: "bg-violet-100 text-violet-700",
};

export default function Users() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [toDelete, setToDelete] = useState(null);

  const load = () => api.get("/users").then((res) => setUsers(res.data)).catch(() => {});
  useEffect(load, []);

  const changeRole = async (u, role) => {
    try {
      await api.patch(`/users/${u.id}`, { role });
      toast.success(`Peran ${u.name} diubah`);
      load();
    } catch (err) {
      toast.error(apiError(err.response?.data?.detail));
    }
  };

  const remove = async () => {
    try {
      await api.delete(`/users/${toDelete.id}`);
      toast.success("Pengguna dihapus");
      setToDelete(null);
      load();
    } catch (err) {
      toast.error(apiError(err.response?.data?.detail));
      setToDelete(null);
    }
  };

  return (
    <div className="animate-fade-up">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">Super Admin</p>
      <h1 className="mt-1 font-head text-3xl font-bold tracking-tight text-slate-900">Manajemen Pengguna</h1>
      <p className="mt-2 text-slate-500">Kelola peran dan akses akun guru serta wali kelas.</p>

      <div className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead>Nama</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="w-48">Peran</TableHead>
              <TableHead className="w-16 text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id} data-testid={`user-row-${u.id}`}>
                <TableCell className="font-medium text-slate-800">
                  {u.name}
                  {u.id === user.id && <span className="ml-2 text-xs text-slate-400">(Anda)</span>}
                </TableCell>
                <TableCell className="text-slate-500">{u.email}</TableCell>
                <TableCell>
                  {u.id === user.id ? (
                    <span className={`rounded-md px-2 py-1 text-xs font-medium ${ROLE_STYLE[u.role]}`}>
                      {ROLE_LABELS[u.role]}
                    </span>
                  ) : (
                    <Select value={u.role} onValueChange={(v) => changeRole(u, v)}>
                      <SelectTrigger data-testid={`role-select-${u.id}`} className="h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="super_admin">Super Admin</SelectItem>
                        <SelectItem value="guru">Guru</SelectItem>
                        <SelectItem value="wali_kelas">Wali Kelas</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {u.id !== user.id && (
                    <button
                      data-testid={`delete-user-${u.id}`}
                      onClick={() => setToDelete(u)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus pengguna "{toDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>Akun ini tidak dapat lagi mengakses sistem.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction data-testid="confirm-delete-user" onClick={remove} className="bg-red-600 hover:bg-red-700">
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
