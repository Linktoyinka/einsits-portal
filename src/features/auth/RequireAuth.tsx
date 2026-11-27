import { useEffect, useRef, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import type { Role } from '../../../shared/models';
import { useGetSessionQuery, useSignInMutation } from '../../app/api';
import { BootBar } from '../../components/Brand';

/** Shareable deep links: /tickets?as=tech-priya opens the portal as that demo person. */
function useDemoDeepLink(): boolean {
  const location = useLocation();
  const navigate = useNavigate();
  const [signIn, { isError }] = useSignInMutation();
  const started = useRef(false);
  const as = new URLSearchParams(location.search).get('as');
  useEffect(() => {
    // Signing in resets the API cache (and with it this mutation's state), so guard with a ref.
    if (!as || started.current) return;
    started.current = true;
    signIn({ userId: as })
      .unwrap()
      .catch(() => undefined)
      .finally(() => {
        const params = new URLSearchParams(location.search);
        params.delete('as');
        const qs = params.toString();
        navigate(location.pathname + (qs ? `?${qs}` : ''), { replace: true });
      });
  }, [as, signIn, navigate, location.pathname, location.search]);
  return !!as && !isError;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const pendingDeepLink = useDemoDeepLink();
  const { data, isLoading, isError } = useGetSessionQuery(undefined, { skip: pendingDeepLink });
  const location = useLocation();
  if (pendingDeepLink || isLoading) return <BootBar />;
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
