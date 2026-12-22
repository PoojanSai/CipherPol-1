import { useCallback, useEffect, useState } from 'react';
import { deleteUser } from 'firebase/auth';
import { Footer } from './components/Footer';
import { InfoModal, type InfoModalTopic } from './components/InfoModal';
import { Navbar, type AppRoute } from './components/Navbar';
import { ToastViewport, type ToastMessage } from './components/Toast';
import { useFirebaseAuth } from './components/FirebaseProvider';
import { SEED_REPORTS } from './data/samples';
import {
  clearProfileSyncCache,
  deleteAllUserData,
  deleteUserReport,
  ensureUserProfile,
  loadUserReports,
  saveUserReport,
} from './lib/firestore';
import { AboutPage } from './pages/AboutPage';
import { AnalyzePage } from './pages/AnalyzePage';
import { GuidesPage } from './pages/GuidesPage';
import { HistoryPage } from './pages/HistoryPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MethodologyPage } from './pages/MethodologyPage';
import { ReportPage } from './pages/ReportPage';
import { ScenariosPage } from './pages/ScenariosPage';
import { SettingsPage } from './pages/SettingsPage';
import type { VerificationReport, VerificationScenario } from './types/verification';
import { loadReports, saveReports } from './utils/storage';

function parseRouteFromLocation(): AppRoute {
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') {
    return { page: 'analyze' };
  }
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/analyze') return { page: 'analyze' };
  if (path === '/scenarios') return { page: 'scenarios' };
  if (path === '/methodology') return { page: 'methodology' };
  if (path === '/about') return { page: 'about' };
  if (path === '/settings') return { page: 'settings' };
  if (path === '/history' || path === '/analyses' || path === '/archive') {
    return { page: 'history' };
  }
  if (path === '/login') return { page: 'login', mode: 'login' };
  if (path === '/signup' || path === '/register') return { page: 'login', mode: 'signup' };
  if (path === '/guides') return { page: 'guides' };
  if (path.startsWith('/guides/')) {
    return { page: 'guides', articleId: decodeURIComponent(path.slice('/guides/'.length)) };
  }
  if (path.startsWith('/result/')) {
    return { page: 'result', reportId: decodeURIComponent(path.slice('/result/'.length)) };
  }
  return { page: 'home' };
}

function routeToPath(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return '/';
    case 'analyze':
      return '/analyze';
    case 'scenarios':
      return '/scenarios';
    case 'methodology':
      return '/methodology';
    case 'about':
      return '/about';
    case 'settings':
      return '/settings';
    case 'history':
      return '/history';
    case 'login':
      return route.mode === 'signup' ? '/signup' : '/login';
    case 'guides':
      return route.articleId ? `/guides/${encodeURIComponent(route.articleId)}` : '/guides';
    case 'result':
      return `/result/${encodeURIComponent(route.reportId)}`;
  }
}

function mergeWithSeeds(remoteReports: VerificationReport[]): VerificationReport[] {
  const seen = new Set(remoteReports.map((r) => r.id));
  const missingSeeds = SEED_REPORTS.filter((s) => !seen.has(s.id));
  return [...remoteReports, ...missingSeeds];
}

export default function App() {
  const { firebaseUser, account, authReady, signOutUser } = useFirebaseAuth();
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromLocation());
  const [reports, setReports] = useState<VerificationReport[]>(() => loadReports());
  const [infoModal, setInfoModal] = useState<InfoModalTopic | null>(null);
  const [prefillScenario, setPrefillScenario] = useState<VerificationScenario | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const uid = firebaseUser?.uid ?? null;

  const notify = useCallback((tone: 'success' | 'error' | 'info', text: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // Keep guest reports persisted in localStorage
  useEffect(() => {
    if (!uid) {
      saveReports(reports);
    }
  }, [reports, uid]);

  // Load user's saved reports from Firestore when signed in
  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setReports(loadReports());
      return;
    }

    let cancelled = false;
    void loadUserReports(uid)
      .then((remote) => {
        if (!cancelled) {
          setReports(mergeWithSeeds(remote));
        }
      })
      .catch((err) => {
        console.error('Failed to load saved reports from Firestore:', err);
        if (!cancelled) {
          notify('error', 'Could not load cloud archive reports. Check permissions and try refreshing.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, notify]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    const nextPath = routeToPath(next);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToSection = (sectionId: string) => {
    if (route.page !== 'home') {
      navigate({ page: 'home' });
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleReportCreated = (report: VerificationReport) => {
    setReports((prev) => [report, ...prev]);
    if (uid && firebaseUser?.emailVerified) {
      void ensureUserProfile(firebaseUser)
        .then(() => saveUserReport(uid, report))
        .then(() => {
          notify('success', `Report ${report.id} saved to your private cloud archive.`);
        })
        .catch((err) => {
          console.error('Failed to save report to Firestore:', err);
          notify('error', 'Report generated, but saving to cloud archive failed.');
        });
    } else {
      notify('success', `Verification report ${report.id} ready.`);
    }
    navigate({ page: 'result', reportId: report.id });
  };

  const handleDeleteReport = (reportId: string) => {
    setReports((prev) => prev.filter((r) => r.id !== reportId));
    const isSeed = SEED_REPORTS.some((s) => s.id === reportId);
    if (uid && firebaseUser?.emailVerified && !isSeed) {
      void deleteUserReport(uid, reportId)
        .then(() => notify('success', `Deleted report ${reportId}.`))
        .catch((err) => {
          console.error('Failed to delete report from Firestore:', err);
          notify('error', 'Could not delete report from cloud storage.');
        });
    } else {
      notify('info', `Removed report ${reportId} from your local archive.`);
    }
  };

  const handleStartScenario = (scenario: VerificationScenario) => {
    setPrefillScenario(scenario);
    navigate({
      page: 'analyze',
      initialTab: scenario.modality === 'image' ? 'media' : scenario.modality,
    });
  };

  const handleAuthSuccess = () => {
    notify('success', 'Signed in successfully.');
    navigate({ page: 'analyze' });
  };

  const handleSignOut = () => {
    void signOutUser()
      .then(() => notify('info', 'Signed out.'))
      .catch((err) => {
        console.error('Sign out error:', err);
        notify('error', 'Sign out failed. Please try again.');
      })
      .finally(() => {
        navigate({ page: 'home' });
      });
  };

  const handleDeleteAccount = async () => {
    if (!firebaseUser) return;
    try {
      await deleteAllUserData(firebaseUser.uid);
      clearProfileSyncCache(firebaseUser.uid);
      await deleteUser(firebaseUser);
      setReports(loadReports());
      notify('success', 'Your account and private cloud archive have been deleted.');
      navigate({ page: 'home' });
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/requires-recent-login') {
        notify(
          'error',
          'For security, please sign out, sign back in, and try deleting your account again.'
        );
      } else {
        console.error('Account deletion error:', err);
        notify('error', 'Account deletion could not be completed. Please try again.');
      }
      throw err;
    }
  };

  const sampleReport =
    reports.find((r) => r.id === 'sample-bridge-01') ?? reports[0] ?? SEED_REPORTS[0];
  const activeReport =
    route.page === 'result'
      ? reports.find((r) => r.id === route.reportId) ??
        SEED_REPORTS.find((r) => r.id === route.reportId) ??
        sampleReport
      : sampleReport;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Navbar
        route={route}
        user={account}
        reportCount={reports.length}
        onNavigate={navigate}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {route.page === 'home' && (
          <LandingPage
            sampleReport={sampleReport}
            onNavigate={navigate}
            onOpenInfoModal={setInfoModal}
          />
        )}

        {route.page === 'analyze' && (
          <AnalyzePage
            initialTab={route.initialTab}
            prefillScenario={prefillScenario}
            user={account}
            onReportCreated={handleReportCreated}
            onOpenSampleReport={(id) => navigate({ page: 'result', reportId: id })}
            onOpenMethodology={() => navigate({ page: 'methodology' })}
            onClearScenario={() => setPrefillScenario(null)}
          />
        )}

        {route.page === 'scenarios' && (
          <ScenariosPage
            onStartScenario={handleStartScenario}
            onStartBlankAnalysis={() => navigate({ page: 'analyze' })}
          />
        )}

        {route.page === 'methodology' && (
          <MethodologyPage
            onStartAnalysis={() => navigate({ page: 'analyze' })}
            onOpenScenarios={() => navigate({ page: 'scenarios' })}
          />
        )}

        {route.page === 'about' && (
          <AboutPage
            onStartAnalysis={() => navigate({ page: 'analyze' })}
            onOpenMethodology={() => navigate({ page: 'methodology' })}
          />
        )}

        {route.page === 'settings' && (
          <SettingsPage
            user={account}
            savedReportsCount={reports.length}
            onGoToLogin={() => navigate({ page: 'login', mode: 'login' })}
            onGoToArchive={() => navigate({ page: 'history' })}
            onSignOut={handleSignOut}
            onDeleteAccount={handleDeleteAccount}
            onNotify={notify}
          />
        )}

        {route.page === 'result' && (
          <ReportPage
            report={activeReport}
            onBackToHistory={() => navigate({ page: 'history' })}
            onStartNewAnalysis={() => navigate({ page: 'analyze' })}
            onNotify={notify}
          />
        )}

        {route.page === 'history' && (
          <HistoryPage
            reports={reports}
            user={account}
            onOpenReport={(reportId) => navigate({ page: 'result', reportId })}
            onDeleteReport={handleDeleteReport}
            onStartNewAnalysis={() => navigate({ page: 'analyze' })}
            onGoToLogin={() => navigate({ page: 'login', mode: 'login' })}
            onNotify={notify}
          />
        )}

        {route.page === 'guides' && (
          <GuidesPage
            selectedArticleId={route.articleId}
            onSelectArticle={(articleId) => navigate({ page: 'guides', articleId })}
            onStartAnalysis={() => navigate({ page: 'analyze' })}
          />
        )}

        {route.page === 'login' && (
          <LoginPage
            initialMode={route.mode}
            onAuthSuccess={handleAuthSuccess}
            onContinueAsGuest={() => navigate({ page: 'analyze' })}
          />
        )}
      </main>

      <Footer
        onNavigate={navigate}
        onScrollToSection={scrollToSection}
        onOpenInfoModal={setInfoModal}
        sampleReportId={sampleReport.id}
      />

      <InfoModal
        topic={infoModal}
        onClose={() => setInfoModal(null)}
        onGoToAnalyze={() => navigate({ page: 'analyze' })}
      />

      <ToastViewport
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
