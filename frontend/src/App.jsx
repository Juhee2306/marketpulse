import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/useAuth.js';
import RequireAuth from './auth/RequireAuth.jsx';
import AppLayout from './layouts/AppLayout.jsx';

const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const PlaceholderPage = lazy(() => import('./pages/PlaceholderPage.jsx'));

function LoginRoute() {
  const { user } = useAuth();
  return user ? <Navigate to="/dashboard" replace /> : <LoginPage />;
}

export default function App() {
  return (
    <Suspense fallback={<div className="session-loading" role="status"><span className="loading-mark" />Loading workspace...</div>}>
      <Routes>
        <Route path="/login" element={<LoginRoute />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/companies" element={<PlaceholderPage pageId="companies" />} />
            <Route path="/contacts" element={<PlaceholderPage pageId="contacts" />} />
            <Route path="/leads" element={<PlaceholderPage pageId="leads" />} />
            <Route path="/intent" element={<PlaceholderPage pageId="intent" />} />
            <Route path="/campaigns" element={<PlaceholderPage pageId="campaigns" />} />
            <Route path="/analytics" element={<PlaceholderPage pageId="analytics" />} />
            <Route path="/tasks" element={<PlaceholderPage pageId="tasks" />} />
            <Route path="/notifications" element={<PlaceholderPage pageId="notifications" />} />
            <Route path="/profile" element={<PlaceholderPage pageId="profile" />} />
            <Route path="*" element={<PlaceholderPage pageId="notFound" />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
