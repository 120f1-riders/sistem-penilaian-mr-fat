import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth, ROLE_LABELS } from "@/context/AuthContext";
import { LayoutDashboard, GraduationCap, Users, BarChart3, LogOut, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";

const nav = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true, testid: "nav-dashboard" },
  { to: "/kelas", label: "Kelas & Siswa", icon: GraduationCap, testid: "nav-kelas" },
  { to: "/rekap", label: "Rekap Nilai", icon: BarChart3, testid: "nav-rekap" },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const initials = (user?.name || "?")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-slate-200 bg-white">
        <div className="flex items-center gap-2.5 px-6 py-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-white">
            <Leaf className="h-5 w-5" strokeWidth={2} />
          </div>
          <div>
            <div className="font-head text-lg font-bold leading-none text-slate-900">NilaiKu</div>
            <div className="text-xs text-slate-400">Sistem Penilaian</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              data-testid={item.testid}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`
              }
            >
              <item.icon className="h-[18px] w-[18px]" strokeWidth={2} />
              {item.label}
            </NavLink>
          ))}
          {user?.role === "super_admin" && (
            <NavLink
              to="/pengguna"
              data-testid="nav-pengguna"
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`
              }
            >
              <Users className="h-[18px] w-[18px]" strokeWidth={2} />
              Manajemen Pengguna
            </NavLink>
          )}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-700">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-slate-800" data-testid="current-user-name">
                {user?.name}
              </div>
              <div className="truncate text-xs text-slate-400">{ROLE_LABELS[user?.role]}</div>
            </div>
          </div>
          <Button
            variant="ghost"
            data-testid="logout-button"
            onClick={handleLogout}
            className="mt-1 w-full justify-start gap-3 text-slate-600 hover:text-red-600"
          >
            <LogOut className="h-[18px] w-[18px]" strokeWidth={2} />
            Keluar
          </Button>
        </div>
      </aside>

      <main className="ml-64 flex-1 p-8">
        <Outlet />
      </main>
    </div>
  );
}
