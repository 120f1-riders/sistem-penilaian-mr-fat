import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { GRADE_SCALE, GRADE_COLORS } from "@/lib/grades";
import { GraduationCap, Users, BookOpen, UserCog, ArrowRight } from "lucide-react";

function StatCard({ icon: Icon, label, value, testid }) {
  return (
    <div data-testid={testid} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
          <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
        </div>
      </div>
      <div className="mt-3 font-head text-3xl font-bold text-slate-900">{value}</div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ classes: 0, students: 0, subjects: 0, users: 0 });

  useEffect(() => {
    api.get("/stats").then((res) => setStats(res.data)).catch(() => {});
  }, []);

  return (
    <div className="animate-fade-up">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">Dashboard</p>
      <h1 className="mt-1 font-head text-3xl font-bold tracking-tight text-slate-900">
        Halo, {user?.name?.split(" ")[0]} 👋
      </h1>
      <p className="mt-2 text-slate-500">Ringkasan sistem penilaian Anda.</p>

      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={GraduationCap} label="Total Kelas" value={stats.classes} testid="stat-classes" />
        <StatCard icon={Users} label="Total Siswa" value={stats.students} testid="stat-students" />
        <StatCard icon={BookOpen} label="Mata Pelajaran" value={stats.subjects} testid="stat-subjects" />
        {user?.role === "super_admin" && (
          <StatCard icon={UserCog} label="Pengguna" value={stats.users} testid="stat-users" />
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Link
          to="/kelas"
          data-testid="quick-kelas"
          className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition-transform hover:-translate-y-0.5 lg:col-span-2"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-head text-lg font-semibold text-slate-900">Mulai menilai</h3>
              <p className="mt-1 text-sm text-slate-500">
                Pilih kelas, atur bobot & rubrik soal, lalu input nilai siswa secara batch.
              </p>
            </div>
            <ArrowRight className="h-5 w-5 text-emerald-500 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="font-head text-base font-semibold text-slate-900">Skala Predikat</h3>
          <div className="mt-4 space-y-2.5">
            {GRADE_SCALE.map((g) => {
              const c = GRADE_COLORS[g.letter];
              return (
                <div key={g.letter} className="flex items-center gap-3">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold ${c.bg} ${c.text}`}>
                    {g.letter}
                  </span>
                  <span className="font-mono text-xs text-slate-400">{g.range}</span>
                  <span className="text-xs text-slate-600">{g.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
