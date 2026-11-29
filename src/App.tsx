import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { X } from 'lucide-react';
import { AppProvider, useApp } from './lib/authContext';
import { AppShell } from './components/layout/AppShell';
import { SkeletonCard } from './components/ui/DuskPaper';
import { LandingPage } from './features/landing/LandingPage';
import { AuthPage } from './features/auth/AuthPage';
import { OnboardingPage } from './features/onboarding/OnboardingPage';
import { TargetLabPage } from './features/target-lab/TargetLabPage';
import { DiscoverPage } from './features/discover/DiscoverPage';
import { RoadmapPage } from './features/roadmap/RoadmapPage';
import { AssessmentPage } from './features/assessment/AssessmentPage';
import { ProjectsPage } from './features/projects/ProjectsPage';
import { PortfolioPage } from './features/portfolio/PortfolioPage';
import { InterviewPage } from './features/interview/InterviewPage';
import { OpportunitiesPage } from './features/opportunities/OpportunitiesPage';
import { ChatPage } from './features/chat/ChatPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { SettingsPage } from './features/settings/SettingsPage';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { token, loading, workspace } = useApp();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] p-8 max-w-4xl mx-auto space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }
  if (!token || !workspace) {
    return <Navigate to="/auth" replace />;
  }
  return <AppShell>{children}</AppShell>;
}

function ToastViewport() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;
  return (
    <div aria-live="polite" className="fixed bottom-20 md:bottom-6 right-4 z-50 space-y-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`rounded-2xl border px-4 py-3 text-xs font-medium shadow-lg flex items-center justify-between gap-3 ${
            t.kind === 'error'
              ? 'bg-[#FDECEC] border-[#F8BABA] text-[#B91C1C]'
              : t.kind === 'warning'
                ? 'bg-[#FEF4E2] border-[#F7D79A] text-[#9A4707]'
                : t.kind === 'success'
                  ? 'bg-[#E6F6F4] border-[#99DBD4] text-[#0F766E]'
                  : 'bg-white border-[#DDD3C3] text-[#1A1D2E]'
          }`}
        >
          <span>{t.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(t.id)}
            className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/target-lab" element={<ProtectedRoute><TargetLabPage /></ProtectedRoute>} />
            <Route path="/discover" element={<ProtectedRoute><DiscoverPage /></ProtectedRoute>} />
            <Route path="/roadmap" element={<ProtectedRoute><RoadmapPage /></ProtectedRoute>} />
            <Route path="/assessment" element={<ProtectedRoute><AssessmentPage /></ProtectedRoute>} />
            <Route path="/projects" element={<ProtectedRoute><ProjectsPage /></ProtectedRoute>} />
            <Route path="/portfolio" element={<ProtectedRoute><PortfolioPage /></ProtectedRoute>} />
            <Route path="/interview" element={<ProtectedRoute><InterviewPage /></ProtectedRoute>} />
            <Route path="/opportunities" element={<ProtectedRoute><OpportunitiesPage /></ProtectedRoute>} />
            <Route path="/chat" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastViewport />
        </BrowserRouter>
      </AppProvider>
    </MotionConfig>
  );
}
export default App;
