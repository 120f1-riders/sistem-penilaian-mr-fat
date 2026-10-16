import { useState } from "react";
import { Link } from "react-router-dom";
import api, { apiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Leaf, Loader2, MailCheck, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { AUTH_BG } from "@/lib/media";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/forgot-password", { email });
      setSent(true);
      toast.success(data.message || "Tautan reset dikirim");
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

          <h1 className="font-head text-3xl font-bold tracking-tight text-slate-900">Lupa sandi?</h1>
          <p className="mt-2 text-sm text-slate-500">
            Masukkan email akun Anda. Kami akan mengirimkan tautan untuk membuat sandi baru.
          </p>

          {sent ? (
            <div className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 p-6" data-testid="forgot-password-sent">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white">
                <MailCheck className="h-5 w-5" />
              </div>
              <p className="mt-4 font-head text-lg font-semibold text-slate-900">Tautan telah dikirim</p>
              <p className="mt-1 text-sm text-slate-600">
                Jika email <span className="font-medium text-slate-800">{email}</span> terdaftar, tautan atur ulang
                sandi akan tiba dalam beberapa menit. Berlaku 30 menit — periksa juga folder spam.
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <Button
                  data-testid="forgot-password-resend-button"
                  variant="outline"
                  onClick={submit}
                  disabled={loading}
                  className="rounded-full"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Kirim ulang email
                </Button>
                <Link
                  to="/login"
                  data-testid="back-to-login-link"
                  className="flex items-center justify-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600"
                >
                  <ArrowLeft className="h-4 w-4" /> Kembali ke halaman masuk
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-8 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  data-testid="forgot-password-email-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@sekolah.id"
                  required
                />
              </div>
              <Button
                type="submit"
                data-testid="forgot-password-submit-button"
                disabled={loading}
                className="w-full rounded-full bg-emerald-500 hover:bg-emerald-600"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Kirim tautan reset
              </Button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-slate-500">
            Ingat sandi Anda?{" "}
            <Link to="/login" data-testid="go-login-link" className="font-semibold text-emerald-600 hover:underline">
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>

      <div className="relative hidden flex-1 lg:block">
        <img src={AUTH_BG} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-emerald-900/50" />
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <p className="font-head text-3xl font-semibold leading-tight">
            Sandi baru, kembali mengelola nilai siswa.
          </p>
          <p className="mt-3 max-w-md text-emerald-50/80">
            Tautan reset hanya berlaku 30 menit dan hanya bisa dipakai satu kali untuk keamanan akun Anda.
          </p>
        </div>
      </div>
    </div>
  );
}
