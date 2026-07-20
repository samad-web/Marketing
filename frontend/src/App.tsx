import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider } from './lib/appContext';
import { ThemeProvider } from './theme/ThemeProvider';
import { Layout } from './components/Shell';
import { ProtectedRoute } from './components/ProtectedRoute';
import Login from './views/Login';
import AiStudioView from './views/AiStudio';
import InspirationsView from './views/Inspirations';
import GenerateView from './views/Generate';
import OverviewView from './views/Overview';
import MarketingWorkspaceView from './views/MarketingWorkspace';
import { CampaignsView } from './views/Campaigns';
import ClientDashboardView from './views/ClientDashboard';
import PostersView from './views/Posters';
import TemplatesView from './views/Templates';
import ScheduleView from './views/Schedule';
import { SheetView, SettingsView, LogsView } from './views/Ops';
import { AdminView, HealthView } from './views/Admin';

export default function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
      <ThemeProvider defaultTheme="light" persistTheme>
      <AppProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/posters" replace />} />
            <Route path="overview" element={<OverviewView />} />
            <Route path="workspace" element={<MarketingWorkspaceView />} />
            <Route path="campaigns" element={<CampaignsView />} />
            <Route path="campaigns/:campaignId" element={<CampaignsView />} />
            <Route path="ai" element={<AiStudioView />} />
            <Route path="inspirations" element={<InspirationsView />} />
            <Route path="generate" element={<GenerateView />} />
            <Route path="dashboard" element={<ClientDashboardView />} />
            <Route path="posters" element={<PostersView />} />
            <Route path="templates" element={<TemplatesView />} />
            <Route path="sheet" element={<SheetView />} />
            <Route path="schedule" element={<ScheduleView />} />
            <Route path="settings" element={<SettingsView />} />
            <Route path="logs" element={<LogsView />} />
            <Route path="admin" element={<AdminView />} />
            <Route path="health" element={<HealthView />} />
          </Route>
          <Route path="*" element={<Navigate to="/posters" replace />} />
        </Routes>
      </AppProvider>
      </ThemeProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
