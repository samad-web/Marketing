import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider } from './lib/appContext';
import { ThemeProvider } from './theme/ThemeProvider';
import { Layout } from './components/Shell';
import { ProtectedRoute } from './components/ProtectedRoute';
import Login from './views/Login';
import AiStudioView from './views/AiStudio';
import GenerateView from './views/Generate';
import ClientDashboardView from './views/ClientDashboard';
import PostersView from './views/Posters';
import TemplatesView from './views/Templates';
import ScheduleView from './views/Schedule';
import { SheetView, SettingsView } from './views/Ops';
import { AdminView } from './views/Admin';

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
            <Route path="ai" element={<AiStudioView />} />
            <Route path="generate" element={<GenerateView />} />
            <Route path="dashboard" element={<ClientDashboardView />} />
            <Route path="posters" element={<PostersView />} />
            <Route path="templates" element={<TemplatesView />} />
            <Route path="sheet" element={<SheetView />} />
            <Route path="schedule" element={<ScheduleView />} />
            <Route path="settings" element={<SettingsView />} />
            <Route path="admin" element={<AdminView />} />
          </Route>
          <Route path="*" element={<Navigate to="/posters" replace />} />
        </Routes>
      </AppProvider>
      </ThemeProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
