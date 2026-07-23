import { createBrowserRouter, Outlet } from 'react-router-dom';

// Layout components (assumed to exist)
// import MainLayout from './layouts/MainLayout';
// import DashboardLayout from './layouts/DashboardLayout';

// Phase 1 Components - Approval Workflow
import ApprovalQueue from './components/approval-workflow/ApprovalQueue';

// Phase 1 Components - Brand Kit
import BrandKitManager from './components/brand-kit/BrandKitManager';

// Phase 1 Components - Content Calendar
import CalendarView from './components/content-calendar/CalendarView';
import RecurringPostForm from './components/content-calendar/RecurringPostForm';

// Phase 1 Components - Bulk Generation
import JobMonitor from './components/bulk-generator/JobMonitor';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Outlet />,
    // errorElement: <ErrorPage />,
    children: [
      // Dashboard
      {
        path: '/dashboard',
        element: <Outlet />,
        children: [
          {
            index: true,
            element: <div>Dashboard Home</div>, // TODO: Create dashboard home
          },
        ],
      },

      // Clients
      {
        path: '/clients/:id',
        element: <Outlet />,
        children: [
          {
            path: 'overview',
            element: <div>Client Overview</div>, // TODO: Create overview
          },

          // Approval Workflow
          {
            path: 'approvals',
            element: <ApprovalQueue />,
          },

          // Brand Kit
          {
            path: 'brand-kit',
            element: <BrandKitManager />,
          },

          // Content Calendar
          {
            path: 'calendar',
            element: <CalendarView />,
          },
          {
            path: 'calendar/recurring',
            element: <RecurringPostForm />,
          },

          // Bulk Generation
          {
            path: 'bulk-generate',
            element: <JobMonitor />,
          },

          // Settings
          {
            path: 'settings',
            element: <div>Client Settings</div>, // TODO: Create settings
          },
        ],
      },

      // Auth (assumed to exist)
      // {
      //   path: '/login',
      //   element: <LoginPage />,
      // },
      // {
      //   path: '/logout',
      //   element: <LogoutPage />,
      // },

      // Catch-all 404
      {
        path: '*',
        element: <div className="text-center py-12">Page not found</div>,
      },
    ],
  },
]);

export default router;
