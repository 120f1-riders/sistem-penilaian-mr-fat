import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api, { apiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Leaf, Loader2, ShieldCheck, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { AUTH_BG } from "@/lib/media";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const navigate = useNavigate();

  const missingToken = !token;

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("Password minimal 6 karakter");
      return;
    }
    if (password !== confirm) {
      toast.error("Konfirmasi password tidak sama");
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { token, password });
      setDone(true);
      toast.success("Sandi berhasil diubah");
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

          <h1 className="font-head text-3xl font-bold tracking-tight text-slate-900">Buat sandi baru</h1>
          <p className="mt-2 text-sm text-slate-500">
            Masukkan sandi baru untuk akun Anda.
          </p>

          {done ? (
            <div className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 p-6" data-testid="reset-password-success">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <p className="mt-4 font-head text-lg font-semibold text-slate-900">Sandi berhasil diubah</p>
              <p className="mt-1 text-sm text-slate-600">
                Gunakan sandi baru Anda untuk masuk ke akun.
              </p>
              <Button
                data-testid="reset-password-login-button"
                onClick={() => navigate("/login")}
                className="mt-5 w-full rounded-full bg-emerald-500 hover:bg-emerald-600"
              >
                Masuk sekarang
              </Button>
            </div>
          ) : missingToken ? (
            <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-6" data-testid="reset-password-missing-token">
              <p className="font-head text-lg font-semibold text-slate-900">Tautan tidak valid</p>
              <p className="mt-1 text-sm text-slate-600">
                Tautan reset tidak lengkap. Minta tautan baru dari halaman lupa sandi.
              </p>
              <Link
                to="/lupa-sandi"
                data-testid="goto-forgot-password-link"
                className="mt-5 flex items-center justify-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600"
              >
                <ArrowLeft className="h-4 w-4" /> Minta tautan baru
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-8 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="new-password">Password baru</Label>
                <Input
                  id="new-password"
                  type="password"
                  data-testid="reset-password-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  minLength={6}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Ulangi password baru</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  data-testid="reset-password-confirm-input"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  required
                />
              </div>
              <Button
                type="submit"
                data-testid="reset-password-submit-button"
                disabled={loading}
                className="w-full rounded-full bg-emerald-500 hover:bg-emerald-600"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Simpan sandi baru
              </Button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-slate-500">
            <Link to="/login" data-testid="back-to-login-link" className="font-semibold text-emerald-600 hover:underline">
              Kembali ke halaman masuk
            </Link>
          </p>
        </div>
      </div>

      <div className="relative hidden flex-1 lg:block">
        <img src={AUTH_BG} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-emerald-900/50" />
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <p className="font-head text-3xl font-semibold leading-tight">
            Amankan akun Anda dengan sandi baru.
          </p>
          <p className="mt-3 max-w-md text-emerald-50/80">
            Setelah sandi diubah, tautan reset otomatis tidak berlaku lagi.
          </p>
        </div>
      </div>
    </div>
  );
}
