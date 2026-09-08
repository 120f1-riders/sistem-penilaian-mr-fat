import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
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
import { Leaf, Loader2 } from "lucide-react";
import { toast } from "sonner";

const BG = "https://images.unsplash.com/photo-1711025372958-db48a4fe0ba1?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2NDN8MHwxfHNlYXJjaHwxfHxhYnN0cmFjdCUyMGdyZWVuJTIwdG9wb2dyYXBoaWMlMjBsYW5kc2NhcGV8ZW58MHx8fHwxNzg4ODM4MzY1fDA&ixlib=rb-4.1.0&q=85";

export default function Register() {
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "guru" });
  const [loading, setLoading] = useState(false);
  const { applyAuth } = useAuth();
  const navigate = useNavigate();

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/register", form);
      applyAuth(data);
      toast.success("Akun berhasil dibuat");
      navigate("/");
    } catch (err) {
      toast.error(apiError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      <div className="relative hidden flex-1 lg:block">
        <img src={BG} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-emerald-900/50" />
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <p className="font-head text-3xl font-semibold leading-tight">
            Buat rubrik soal dinamis, input nilai per kelas.
          </p>
          <p className="mt-3 max-w-md text-emerald-50/80">
            Tambah Tugas, bagian Romawi (PG, Isian, Essay) sesuai kebutuhan, lalu kalkulasi otomatis.
          </p>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-8 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-white">
              <Leaf className="h-5 w-5" strokeWidth={2} />
            </div>
            <span className="font-head text-xl font-bold text-slate-900">NilaiKu</span>
          </div>

          <h1 className="font-head text-3xl font-bold tracking-tight text-slate-900">Daftar akun</h1>
          <p className="mt-2 text-sm text-slate-500">Gratis untuk guru dan wali kelas.</p>

          <form onSubmit={submit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="name">Nama lengkap</Label>
              <Input
                id="name"
                data-testid="register-name-input"
                value={form.name}
                onChange={(e) => set("name")(e.target.value)}
                placeholder="Budi Santoso"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                data-testid="register-email-input"
                value={form.email}
                onChange={(e) => set("email")(e.target.value)}
                placeholder="nama@sekolah.id"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                data-testid="register-password-input"
                value={form.password}
                onChange={(e) => set("password")(e.target.value)}
                placeholder="Minimal 6 karakter"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Peran</Label>
              <Select value={form.role} onValueChange={set("role")}>
                <SelectTrigger data-testid="register-role-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="guru">Guru</SelectItem>
                  <SelectItem value="wali_kelas">Wali Kelas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              type="submit"
              data-testid="register-submit-button"
              disabled={loading}
              className="w-full rounded-full bg-emerald-500 hover:bg-emerald-600"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Daftar
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Sudah punya akun?{" "}
            <Link to="/login" data-testid="go-login-link" className="font-semibold text-emerald-600 hover:underline">
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
