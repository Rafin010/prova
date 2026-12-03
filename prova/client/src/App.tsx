import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { ToastProvider } from "./components/Toast";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { api } from "./lib/api";
import { Dashboard } from "./pages/Dashboard";
import { Generate } from "./pages/Generate";
import { TaskDetail } from "./pages/TaskDetail";
import { Library } from "./pages/Library";
import { Settings } from "./pages/Settings";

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

function Shell() {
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
    api
      .stats()
      .then((s) => setVerifiedCount(s.total_verified))
      .catch(() => setVerifiedCount(null));
  }, [location.pathname]);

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
    <div className="dot-grid min-h-screen">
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
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/generate" element={<Generate />} />
                  <Route path="/tasks/:id" element={<TaskDetail />} />
                  <Route path="/library" element={<Library />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="*" element={<Dashboard />} />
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
          <Shell />
        </ToastProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
