import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Classes from "@/pages/Classes";
import ClassDetail from "@/pages/ClassDetail";
import SubjectConfig from "@/pages/SubjectConfig";
import Grades from "@/pages/Grades";
import Reports from "@/pages/Reports";
import Users from "@/pages/Users";

function Protected({ children, adminOnly }) {
  const { user, ready } = useAuth();
  if (!ready)
    return (
      <div className="flex h-screen items-center justify-center text-slate-400">
        Memuat...
      </div>
    );
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== "super_admin") return <Navigate to="/" replace />;
  return children;
}

function Public({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (user) return <Navigate to="/" replace />;
  return children;
}

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Public><Login /></Public>} />
            <Route path="/register" element={<Public><Register /></Public>} />
            <Route path="/lupa-sandi" element={<Public><ForgotPassword /></Public>} />
            <Route path="/reset-password" element={<Public><ResetPassword /></Public>} />
            <Route
              path="/"
              element={
                <Protected>
                  <Layout />
                </Protected>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="kelas" element={<Classes />} />
              <Route path="kelas/:classId" element={<ClassDetail />} />
              <Route path="mapel/:subjectId/konfigurasi" element={<SubjectConfig />} />
              <Route path="mapel/:subjectId/nilai" element={<Grades />} />
              <Route path="rekap" element={<Reports />} />
              <Route
                path="pengguna"
                element={
                  <Protected adminOnly>
                    <Users />
                  </Protected>
                }
              />
            </Route>
          </Routes>
        </BrowserRouter>
        <Toaster position="top-right" richColors />
      </AuthProvider>
    </div>
  );
}

export default App;
