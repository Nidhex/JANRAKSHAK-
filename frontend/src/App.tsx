import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { LandingPage } from './features/auth/pages/LandingPage';
import { LoginPage } from './features/auth/pages/LoginPage';
import { RegistrationPage } from './features/auth/pages/RegistrationPage';
import { VerifyEmailPage } from './features/auth/pages/VerifyEmailPage';
import { DashboardPage } from './features/dashboard/pages/DashboardPage';
import { EvidenceViewerPage } from './features/evidence/pages/EvidenceViewerPage';
import { SaveEvidencePage } from './features/evidence/pages/SaveEvidencePage';
import { CreateIncidentPage } from './features/incidents/pages/CreateIncidentPage';
import { IncidentDetailPage } from './features/incidents/pages/IncidentDetailPage';
import { IncidentsPage } from './features/incidents/pages/IncidentsPage';
import { AnonymousComplaintPage } from './features/reports/pages/AnonymousComplaintPage';
import { ComplaintTrackingPage } from './features/reports/pages/ComplaintTrackingPage';
import { DetailedComplaintPage } from './features/reports/pages/DetailedComplaintPage';
import { ReportingMethodSelectionPage } from './features/reports/pages/ReportingMethodSelectionPage';
import { ReportsPage } from './features/reports/pages/ReportsPage';
import { SearchPage } from './features/search/pages/SearchPage';
import { SettingsPage } from './features/settings/pages/SettingsPage';
import { AwarenessCentrePage } from './features/support/pages/AwarenessCentrePage';
import { EmergencySafetyPage } from './features/support/pages/EmergencySafetyPage';
import { GuidedChatbotPage } from './features/support/pages/GuidedChatbotPage';
import { SupportPage } from './features/support/pages/SupportPage';
import { TimelinePage } from './features/timeline/pages/TimelinePage';
import { AppProvider } from './lib/AppContext';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegistrationPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />

      {/* Public support & anonymous reporting remain accessible without logging in */}
      <Route element={<AppLayout />}>
        <Route path="/support" element={<SupportPage />} />
        <Route path="/support/emergency" element={<EmergencySafetyPage />} />
        <Route path="/support/awareness" element={<AwarenessCentrePage />} />
        <Route path="/support/awareness/:articleId" element={<AwarenessCentrePage />} />
        <Route path="/support/chatbot" element={<GuidedChatbotPage />} />
        <Route path="/report" element={<ReportingMethodSelectionPage />} />
        <Route path="/report/anonymous" element={<AnonymousComplaintPage />} />
      </Route>

      {/* Protected workspace routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route path="/incidents/new" element={<CreateIncidentPage />} />
          <Route path="/incidents/:incidentId" element={<IncidentDetailPage />} />
          <Route path="/evidence/upload" element={<SaveEvidencePage />} />
          <Route path="/evidence/:evidenceId" element={<EvidenceViewerPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/timeline" element={<TimelinePage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/report/detailed" element={<DetailedComplaintPage />} />
          <Route path="/complaints/track" element={<ComplaintTrackingPage />} />
          <Route path="/complaints/:complaintId" element={<ComplaintTrackingPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}
