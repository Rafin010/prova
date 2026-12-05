import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { ToastProvider } from "./components/Toast";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AuthProvider } from "./lib/auth";
import { ProfileProvider } from "./lib/profiles";
import { api } from "./lib/api";
import { Landing } from "./pages/Landing";
import { SignIn, SignUp, Forgot, Reset } from "./pages/Auth";
import { Dashboard } from "./pages/Dashboard";
import { Generate } from "./pages/Generate";
import { TaskDetail } from "./pages/TaskDetail";
import { Library } from "./pages/Library";
import { Settings } from "./pages/Settings";
import { Solvers } from "./pages/Solvers";
import { Benchmarks } from "./pages/Benchmarks";
import { RunDetail } from "./pages/RunDetail";
import { StudentDashboard } from "./pages/student/StudentDashboard";
import { BrowseTasks } from "./pages/student/BrowseTasks";
import { TaskAttempt } from "./pages/student/TaskAttempt";
import { SolverLab } from "./pages/student/SolverLab";
import { MyAttempts } from "./pages/student/MyAttempts";
import { AttemptDetail } from "./pages/student/AttemptDetail";

const COLLAPSE_KEY = "prova-sidebar-collapsed";

type Viewport = "mobile" | "tablet" | "desktop";

function getViewport(): Viewport {
  if (window.matchMedia("(max-width: 767px)").matches) return "mobile";
  if (window.matchMedia("(max-width: 1023px)").matches) return "tablet";
  return "desktop";
}

function useViewport(): Viewport {
  const [viewport, setViewport] = useState<Viewport>(getViewport);
  useEffect(() => {
    const onResize = () => setViewport(getViewport());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return viewport;
}

function Shell({ role }: { role: "TEACHER" | "STUDENT" }) {
  const [verifiedCount, setVerifiedCount] = useState<number | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(COLLAPSE_KEY) === "1"
  );
  const location = useLocation();
  const viewport = useViewport();
  // Spec: icon rail below 1024px, drawer with menu button below 768px.
  const effectiveCollapsed = viewport === "desktop" ? collapsed : true;

  const toggleCollapse = () => {
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });
  };

  useEffect(() => {
    if (role !== "TEACHER") return;
    api
      .stats()
      .then((s) => setVerifiedCount(s.total_verified))
      .catch(() => setVerifiedCount(null));
  }, [location.pathname, role]);

  // Apply persisted appearance settings (density) on boot.
  useEffect(() => {
    api
      .getSettings()
      .then((s) => {
        document.documentElement.dataset.density = s.appearance.density;
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="min-h-screen">
      <Sidebar
        verifiedCount={verifiedCount}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        collapsed={effectiveCollapsed}
        onToggleCollapse={toggleCollapse}
      />
      <div
        className={
          effectiveCollapsed
            ? "md:pl-[64px] transition-[padding] duration-200"
            : "md:pl-[248px] transition-[padding] duration-200"
        }
      >
        <Topbar onMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-content px-4 py-6 md:px-7">
          <ErrorBoundary key={location.pathname}>
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                <Routes location={location}>
                  {role === "TEACHER" ? (
                    <>
                      <Route index element={<Dashboard />} />
                      <Route path="generate" element={<Generate />} />
                      <Route path="tasks/:id" element={<TaskDetail />} />
                      <Route path="library" element={<Library />} />
                      <Route path="settings" element={<Settings />} />
                      <Route path="solvers" element={<Solvers />} />
                      <Route path="benchmarks" element={<Benchmarks />} />
                      <Route path="benchmarks/:id" element={<RunDetail />} />
                      <Route path="*" element={<Navigate to="/teacher" replace />} />
                    </>
                  ) : (
                    <>
                      <Route index element={<StudentDashboard />} />
                      <Route path="browse" element={<BrowseTasks />} />
                      <Route path="tasks/:id" element={<TaskAttempt />} />
                      <Route path="solver-lab" element={<SolverLab />} />
                      <Route path="attempts" element={<MyAttempts />} />
                      <Route path="attempts/:id" element={<AttemptDetail />} />
                      <Route path="settings" element={<Settings />} />
                      <Route path="*" element={<Navigate to="/student" replace />} />
                    </>
                  )}
                </Routes>
              </motion.div>
            </AnimatePresence>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              {/* public routes */}
              <Route path="/" element={<Landing />} />
              <Route path="/signin" element={<SignIn />} />
              <Route path="/signup" element={<SignUp />} />
              <Route path="/forgot" element={<Forgot />} />
              <Route path="/reset/:token" element={<Reset />} />
              {/* role faces (Section 2): auth and role are enforced here, so a
                  wrong-role or unauthenticated visitor never enters a shell */}
              <Route
                path="/teacher/*"
                element={
                  <ProtectedRoute role="TEACHER">
                    <Shell role="TEACHER" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/*"
                element={
                  <ProtectedRoute role="STUDENT">
                    <ProfileProvider>
                      <Shell role="STUDENT" />
                    </ProfileProvider>
                  </ProtectedRoute>
                }
              />
              {/* legacy paths: land each role on its own face */}
              <Route path="/dashboard" element={<Navigate to="/teacher" replace />} />
              <Route path="/generate" element={<Navigate to="/teacher/generate" replace />} />
              <Route path="/library" element={<Navigate to="/teacher/library" replace />} />
              <Route path="/settings" element={<Navigate to="/teacher/settings" replace />} />
              <Route path="/solvers" element={<Navigate to="/teacher/solvers" replace />} />
              <Route path="/benchmarks" element={<Navigate to="/teacher/benchmarks" replace />} />
              <Route path="/benchmarks/:id" element={<Navigate to="/teacher/benchmarks" replace />} />
              <Route path="/tasks/:id" element={<Navigate to="/teacher/library" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
