import { useQuery } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { AppShell } from "@/components/shell";
import { AppShellSkeleton } from "@/components/skeletons";
import { TooltipProvider } from "@/components/ui/tooltip";
import { api } from "@/lib/api";
import { EmployeesPage } from "@/pages/employees-page";
import { FollowUpsPage } from "@/pages/follow-ups-page";
import { LoginPage } from "@/pages/login-page";
import { NotFoundPage } from "@/pages/not-found-page";
import { Skeleton } from "@/components/ui/skeleton";

const ProfilePage = lazy(() => import("@/pages/profile-page").then((module) => ({ default: module.ProfilePage })));
const SettingsPage = lazy(() => import("@/pages/settings-page").then((module) => ({ default: module.SettingsPage })));
const AboutPage = lazy(() => import("@/pages/about-page").then((module) => ({ default: module.AboutPage })));

function RouteLoading() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading page…">
      <Skeleton className="h-8 w-44" />
      <Skeleton className="h-4 w-72 max-w-full" />
      <Skeleton className="mt-4 h-44 w-full rounded-lg" />
      <span className="sr-only">Loading page…</span>
    </div>
  );
}

function Protected() {
  const location = useLocation();
  const status = useQuery({ queryKey: ["auth"], queryFn: api.status });
  if (status.isLoading) {
    return <AppShellSkeleton />;
  }
  if (!status.data?.authenticated) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <AppShell username={status.data.username ?? "admin"} />;
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={150}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<Protected />}>
            <Route path="/employees" element={<EmployeesPage />} />
            <Route path="/follow-ups" element={<FollowUpsPage />} />
            <Route
              path="/employees/:id"
              element={
                <Suspense fallback={<RouteLoading />}>
                  <ProfilePage />
                </Suspense>
              }
            />
            <Route
              path="/settings"
              element={
                <Suspense fallback={<RouteLoading />}>
                  <SettingsPage />
                </Suspense>
              }
            />
            <Route
              path="/about"
              element={
                <Suspense fallback={<RouteLoading />}>
                  <AboutPage />
                </Suspense>
              }
            />
          </Route>
          <Route path="/" element={<Navigate to="/employees" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <Toaster theme="light" position="bottom-right" toastOptions={{ className: "font-sans" }} />
      </TooltipProvider>
    </MotionConfig>
  );
}
