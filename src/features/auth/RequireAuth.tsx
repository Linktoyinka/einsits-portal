import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { Role } from '../../../shared/models';
import { useGetSessionQuery } from '../../app/api';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { data, isLoading, isError } = useGetSessionQuery();
  const location = useLocation();
  if (isLoading) return <div className="page-loading" aria-busy="true" />;
  if (isError || !data) {
    const next = location.pathname + location.search;
    return <Navigate to={`/sign-in${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`} replace />;
  }
  return children;
}

/** Hides a page from roles the API would refuse anyway (the API is the real check). */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { data } = useGetSessionQuery();
  if (data && !roles.includes(data.user.role)) {
    return (
      <div className="page">
        <h1>Not available</h1>
        <p>This page is for client admins and EinsITS technicians.</p>
      </div>
    );
  }
  return children;
}
