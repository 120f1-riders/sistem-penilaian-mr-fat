import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Leaf, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AUTH_BG as BG } from "@/lib/media";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { applyAuth } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", { email, password });
      applyAuth(data);
      toast.success(`Selamat datang, ${data.user.name}`);
      navigate("/");
    } catch (err) {
      toast.error(apiError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-8 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-white">
              <Leaf className="h-5 w-5" strokeWidth={2} />
            </div>
            <span className="font-head text-xl font-bold text-slate-900">NilaiKu</span>
          </div>

          <h1 className="font-head text-3xl font-bold tracking-tight text-slate-900">Masuk akun</h1>
          <p className="mt-2 text-sm text-slate-500">
            Kelola nilai siswa dengan mudah dan otomatis.
          </p>

          <form onSubmit={submit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                data-testid="login-email-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@sekolah.id"
                required
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  to="/lupa-sandi"
                  data-testid="forgot-password-link"
                  className="text-xs font-medium text-emerald-600 hover:underline"
                >
                  Lupa sandi?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                data-testid="login-password-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <Button
              type="submit"
              data-testid="login-submit-button"
              disabled={loading}
              className="w-full rounded-full bg-emerald-500 hover:bg-emerald-600"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Masuk
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Belum punya akun?{" "}
            <Link to="/register" data-testid="go-register-link" className="font-semibold text-emerald-600 hover:underline">
              Daftar sekarang
            </Link>
          </p>
        </div>
      </div>

      <div className="relative hidden flex-1 lg:block">
        <img src={BG} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-emerald-900/50" />
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <p className="font-head text-3xl font-semibold leading-tight">
            Penilaian berbasis Romawi, konversi huruf otomatis.
          </p>
          <p className="mt-3 max-w-md text-emerald-50/80">
            Atur bobot Tugas, UH, dan UAS. Sistem menghitung nilai akhir skala 100 dan menentukan predikat M, A, B, L, Z.
          </p>
        </div>
      </div>
    </div>
  );
}
