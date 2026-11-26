import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { ROLE_LABEL } from '../../shared/models';
import { useGetSessionQuery, useResetDemoMutation, useSignOutMutation } from '../app/api';
import { useAppDispatch, useAppSelector } from '../app/store';
import { dismissToast, openPalette, setNavOpen, showToast, togglePalette } from '../app/uiSlice';
import { Footer, Wordmark } from './Brand';
import { initials } from './format';
import { IconClose, IconCompany, IconDashboard, IconDevices, IconMenu, IconReset, IconSearch, IconSignOut, IconTickets } from './icons';

const CommandPalette = lazy(() => import('../features/palette/CommandPalette'));

function UserMenu() {
  const { data: session } = useGetSessionQuery();
  const [open, setOpen] = useState(false);
  const [signOut] = useSignOutMutation();
  const [resetDemo, { isLoading: resetting }] = useResetDemoMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!session) return null;
  const { user, company } = session;

  return (
    <div className="usermenu" ref={ref}>
      <button type="button" className="usermenu-trigger" aria-expanded={open} aria-controls="usermenu-panel" onClick={() => setOpen((o) => !o)}>
        <span className="avatar" aria-hidden="true">
          {initials(user.name)}
        </span>
        <span className="usermenu-name">{user.name}</span>
      </button>
      {open && (
        <div className="usermenu-panel" id="usermenu-panel">
          <div className="usermenu-who">
            <strong>{user.name}</strong>
            <span>
              {ROLE_LABEL[user.role]}, {company?.short ?? 'EinsITS'}
            </span>
            <span className="muted">{user.email}</span>
          </div>
          <button
            type="button"
            className="menu-item"
            onClick={async () => {
              setOpen(false);
              await signOut();
              navigate('/sign-in');
            }}
          >
            <IconSignOut /> Switch user
          </button>
          <button
            type="button"
            className="menu-item menu-quiet"
            disabled={resetting}
            onClick={async () => {
              await resetDemo();
              setOpen(false);
              dispatch(showToast('Demo data reset to the original sample.'));
            }}
          >
            <IconReset /> Reset demo data
          </button>
        </div>
      )}
    </div>
  );
}

function Toasts() {
  const toasts = useAppSelector((s) => s.ui.toasts);
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!toasts.length) return;
    const t = setTimeout(() => dispatch(dismissToast(toasts[0].id)), 4000);
    return () => clearTimeout(t);
  }, [toasts, dispatch]);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`}>
          {t.text}
          <button type="button" className="icon-btn" aria-label="Dismiss" onClick={() => dispatch(dismissToast(t.id))}>
            <IconClose />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function AppShell() {
  const { data: session } = useGetSessionQuery();
  const navOpen = useAppSelector((s) => s.ui.navOpen);
  const paletteOpen = useAppSelector((s) => s.ui.paletteOpen);
  const dispatch = useAppDispatch();
  const location = useLocation();
  const role = session?.user.role;

  useEffect(() => {
    dispatch(setNavOpen(false));
  }, [location.pathname, dispatch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dispatch(togglePalette());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch]);

  const nav = [
    { to: '/tickets', label: 'Tickets', Icon: IconTickets, show: true },
    { to: '/devices', label: 'Devices', Icon: IconDevices, show: true },
    { to: '/dashboard', label: 'Service dashboard', Icon: IconDashboard, show: role !== 'client_user' },
    { to: '/company', label: role === 'technician' ? 'Clients' : 'Company and plan', Icon: IconCompany, show: role !== 'client_user' },
  ];

  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <button type="button" className="icon-btn nav-toggle" aria-label={navOpen ? 'Close menu' : 'Open menu'} aria-expanded={navOpen} aria-controls="sidenav" onClick={() => dispatch(setNavOpen(!navOpen))}>
          {navOpen ? <IconClose /> : <IconMenu />}
        </button>
        <NavLink to="/tickets" className="brand" aria-label="EinsITS client portal home">
          <Wordmark small />
          <span className="brand-sub">Client Portal</span>
        </NavLink>
        <button type="button" className="search-trigger" onClick={() => dispatch(openPalette())} aria-keyshortcuts="Control+K Meta+K">
          <IconSearch />
          <span className="search-trigger-text">Jump to a ticket or device</span>
          <kbd>Ctrl K</kbd>
        </button>
        <UserMenu />
      </header>
      <nav id="sidenav" className={navOpen ? 'sidenav open' : 'sidenav'} aria-label="Portal">
        <ul>
          {nav
            .filter((n) => n.show)
            .map(({ to, label, Icon }) => (
              <li key={to}>
                <NavLink to={to}>
                  <Icon />
                  {label}
                </NavLink>
              </li>
            ))}
        </ul>
        <div className="sidenav-help">
          <p>
            <strong>Service desk</strong>
            <br />
            Mon to Fri, 9:00 to 18:00
            <br />
            <a href="tel:+16396380555">639-638-0555</a>
          </p>
          <p className="muted">After-hours support for urgent issues, 24x7.</p>
        </div>
      </nav>
      <main id="main" className="main" tabIndex={-1}>
        <Outlet />
        <Footer />
      </main>
      <Toasts />
      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette />
        </Suspense>
      )}
    </div>
  );
}
