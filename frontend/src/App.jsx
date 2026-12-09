import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/useAuth.js';
import RequireAuth from './auth/RequireAuth.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import './pages/companies.css';
import './pages/campaigns.css';
import './pages/tasks-notifications.css';

const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const PlaceholderPage = lazy(() => import('./pages/PlaceholderPage.jsx'));
const CompaniesPage = lazy(() => import('./pages/CompaniesPage.jsx'));
const CompanyFormPage = lazy(() => import('./pages/CompanyFormPage.jsx'));
const CompanyDetailPage = lazy(() => import('./pages/CompanyDetailPage.jsx'));
const ContactsPage = lazy(() => import('./pages/ContactsPage.jsx'));
const ContactFormPage = lazy(() => import('./pages/ContactFormPage.jsx'));
const ContactDetailPage = lazy(() => import('./pages/ContactDetailPage.jsx'));
const LeadsPage = lazy(() => import('./pages/LeadsPage.jsx'));
const LeadFormPage = lazy(() => import('./pages/LeadFormPage.jsx'));
const LeadDetailPage = lazy(() => import('./pages/LeadDetailPage.jsx'));
const IntentPage = lazy(() => import('./pages/IntentPage.jsx'));
const DemoErpPage = lazy(() => import('./pages/DemoErpPage.jsx'));
const CampaignsPage = lazy(() => import('./pages/CampaignsPage.jsx'));
const CampaignFormPage = lazy(() => import('./pages/CampaignFormPage.jsx'));
const CampaignDetailPage = lazy(() => import('./pages/CampaignDetailPage.jsx'));
const TasksPage = lazy(() => import('./pages/TasksPage.jsx'));
const TaskFormPage = lazy(() => import('./pages/TaskFormPage.jsx'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage.jsx'));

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
            <Route path="/companies" element={<CompaniesPage />} />
            <Route path="/companies/new" element={<CompanyFormPage />} />
            <Route path="/companies/:companyId/edit" element={<CompanyFormPage />} />
            <Route path="/companies/:companyId" element={<CompanyDetailPage />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/contacts/new" element={<ContactFormPage />} />
            <Route path="/contacts/:contactId/edit" element={<ContactFormPage />} />
            <Route path="/contacts/:contactId" element={<ContactDetailPage />} />
            <Route path="/leads" element={<LeadsPage />} />
            <Route path="/leads/new" element={<LeadFormPage />} />
            <Route path="/leads/:leadId/edit" element={<LeadFormPage />} />
            <Route path="/leads/:leadId" element={<LeadDetailPage />} />
            <Route path="/intent" element={<IntentPage />} />
            <Route path="/demo-erp" element={<DemoErpPage />} />
            <Route path="/campaigns" element={<CampaignsPage />} />
            <Route path="/campaigns/new" element={<CampaignFormPage />} />
            <Route path="/campaigns/:campaignId/edit" element={<CampaignFormPage />} />
            <Route path="/campaigns/:campaignId" element={<CampaignDetailPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/tasks/new" element={<TaskFormPage />} />
            <Route path="/tasks/:taskId/edit" element={<TaskFormPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profile" element={<PlaceholderPage pageId="profile" />} />
            <Route path="*" element={<PlaceholderPage pageId="notFound" />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
