import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './lib/store';
import { PageLoader, Toaster } from './components/ui';
import Landing from './pages/Landing';
import AppLayout from './components/AppLayout';

const Auth = lazy(() => import('./pages/Auth'));
const Info = lazy(() => import('./pages/Info'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Pets = lazy(() => import('./pages/Pets'));
const Album = lazy(() => import('./pages/Album'));
const Adopt = lazy(() => import('./pages/Adopt'));
const PetPlay = lazy(() => import('./pages/PetPlay'));
const PetCare = lazy(() => import('./pages/PetCare'));
const PetExtras = lazy(() => import('./pages/PetExtras'));
const Arcade = lazy(() => import('./pages/Arcade'));
const Shop = lazy(() => import('./pages/Shop'));
const Inventory = lazy(() => import('./pages/Inventory'));
const Quests = lazy(() => import('./pages/Quests'));
const Social = lazy(() => import('./pages/Social'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Membership = lazy(() => import('./pages/Membership'));
const Settings = lazy(() => import('./pages/Settings'));
const Admin = lazy(() => import('./pages/Admin'));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return;
    }
    // Scroll after paint so a freshly mounted page has rendered its anchors.
    const raf = requestAnimationFrame(() => {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(raf);
  }, [pathname, hash]);
  return null;
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { me, loading, t } = useApp();
  const location = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <PageLoader label={t('app.loadingPets')} />
      </div>
    );
  }
  if (!me) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { me, loading } = useApp();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <PageLoader />
      </div>
    );
  }
  if (me) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><PageLoader /></div>}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/about" element={<Info kind="about" />} />
          <Route path="/help" element={<Info kind="help" />} />
          <Route path="/privacy" element={<Info kind="privacy" />} />
          <Route path="/terms" element={<Info kind="terms" />} />
          <Route path="/cookies" element={<Info kind="cookies" />} />
          <Route path="/accessibility" element={<Info kind="accessibility" />} />
          <Route path="/contact" element={<Info kind="contact" />} />

          <Route path="/login" element={<PublicOnly><Auth mode="login" /></PublicOnly>} />
          <Route path="/register" element={<PublicOnly><Auth mode="register" /></PublicOnly>} />
          <Route path="/verify-email" element={<Auth mode="verify" />} />
          <Route path="/forgot-password" element={<PublicOnly><Auth mode="forgot" /></PublicOnly>} />
          <Route path="/reset-password" element={<Auth mode="reset" />} />

          <Route
            element={
              <RequireAuth>
                <AppLayout />
              </RequireAuth>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/pets" element={<Pets />} />
            <Route path="/album" element={<Album />} />
            <Route path="/adopt" element={<Adopt />} />
            <Route path="/play/:petId" element={<PetPlay />} />
            <Route path="/play/:petId/status" element={<PetCare mode="status" />} />
            <Route path="/play/:petId/feed" element={<PetCare mode="feed" />} />
            <Route path="/play/:petId/health" element={<PetCare mode="health" />} />
            <Route path="/play/:petId/sleep" element={<PetCare mode="sleep" />} />
            <Route path="/play/:petId/habitat" element={<PetExtras mode="habitat" />} />
            <Route path="/play/:petId/chat" element={<PetExtras mode="chat" />} />
            <Route path="/play/:petId/voice" element={<PetExtras mode="voice" />} />
            <Route path="/play/:petId/diary" element={<PetExtras mode="diary" />} />
            <Route path="/play/:petId/evolution" element={<PetExtras mode="evolution" />} />
            <Route path="/evolution" element={<PetExtras mode="gallery" />} />
            <Route path="/arcade" element={<Arcade />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/shop/:tab" element={<Shop />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/quests" element={<Quests />} />
            <Route path="/friends" element={<Social />} />
            <Route path="/friends/:userId" element={<Social profileView />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/membership" element={<Membership />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/admin" element={<Admin />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Toaster />
    </>
  );
}
