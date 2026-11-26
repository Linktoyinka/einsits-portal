import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import AppShell from '../components/AppShell';
import { RequireAuth, RequireRole } from '../features/auth/RequireAuth';
import { RouteError } from '../components/RouteError';

const page = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await load()).default });

export const routes: RouteObject[] = [
  { path: '/sign-in', lazy: page(() => import('../features/auth/SignInPage')), ErrorBoundary: RouteError },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    ErrorBoundary: RouteError,
    children: [
      { index: true, element: <Navigate to="/tickets" replace /> },
      { path: 'tickets', lazy: page(() => import('../features/tickets/TicketsPage')) },
      { path: 'tickets/new', lazy: page(() => import('../features/tickets/NewTicketPage')) },
      { path: 'tickets/:id', lazy: page(() => import('../features/tickets/TicketDetailPage')) },
      { path: 'devices', lazy: page(() => import('../features/devices/DevicesPage')) },
      { path: 'devices/:id', lazy: page(() => import('../features/devices/DeviceDetailPage')) },
      {
        path: 'dashboard',
        lazy: async () => {
          const { default: Dashboard } = await import('../features/dashboard/DashboardPage');
          return {
            Component: () => (
              <RequireRole roles={['client_admin', 'technician']}>
                <Dashboard />
              </RequireRole>
            ),
          };
        },
      },
      {
        path: 'company',
        lazy: async () => {
          const { default: Company } = await import('../features/company/CompanyPage');
          return {
            Component: () => (
              <RequireRole roles={['client_admin', 'technician']}>
                <Company />
              </RequireRole>
            ),
          };
        },
      },
      { path: '*', lazy: page(() => import('../components/NotFound')) },
    ],
  },
];

export function makeRouter() {
  return createBrowserRouter(routes);
}
