import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SlaClock } from '../../shared/sla';
import { PriorityMark, SlaTimer, StatusText } from './TicketBits';
import { mockApi, renderRoute } from '../test/utils';
import SignInPage from '../features/auth/SignInPage';
import { DailyChart } from '../features/dashboard/DailyChart';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const clock = (over: Partial<SlaClock>): SlaClock => ({ kind: 'resolution', targetMin: 480, dueAt: new Date('2026-11-25T20:00:00Z'), state: 'on_track', remainingMin: 125, ...over });

describe('ticket bits', () => {
  it('describes an SLA timer in words for screen readers', () => {
    render(<SlaTimer clock={clock({})} />);
    expect(screen.getByRole('img', { name: /Resolution on track: 2h 05m left/ })).toBeInTheDocument();
  });

  it('shows how far past the target a breached ticket is', () => {
    render(<SlaTimer clock={clock({ state: 'breached', remainingMin: -75 })} />);
    expect(screen.getByText('1h 15m over')).toBeInTheDocument();
  });

  it('labels priorities with text, not just colour', () => {
    render(<PriorityMark priority="P1" showLabel />);
    expect(screen.getByText('P1')).toBeInTheDocument();
    expect(screen.getByText('Critical')).toBeInTheDocument();
  });

  it('tells clients a waiting ticket is waiting on them', () => {
    render(<StatusText status="waiting" clientView />);
    expect(screen.getByText('Waiting on you')).toBeInTheDocument();
  });
});

describe('SignInPage', () => {
  it('lists the demo people and signs in as the one picked', async () => {
    let signedInAs: unknown;
    mockApi('u-marit', (url, init) => {
      if (url.pathname === '/api/demo-users') return { body: [{ id: 'u-marit', name: 'Marit Halvorsen', role: 'client_admin', company: 'Halvorsen Grain Marketing Ltd.' }, { id: 'tech-priya', name: 'Priya Raman', role: 'technician', company: 'EinsITS' }] };
      if (url.pathname === '/api/session' && init.method === 'POST') {
        signedInAs = init.body;
        return { body: { user: { id: 'tech-priya', name: 'Priya Raman', role: 'technician' } } };
      }
      return undefined;
    });
    const user = userEvent.setup();
    const { router } = renderRoute(<SignInPage />, { path: '/sign-in', url: '/sign-in?next=/devices' });
    await user.click(await screen.findByRole('button', { name: /Priya Raman/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/devices'));
    expect(signedInAs).toEqual({ userId: 'tech-priya' });
  });
});

describe('DailyChart', () => {
  it('carries the same numbers in an accessible table', () => {
    render(<DailyChart days={[{ date: '2026-11-24', opened: 3, resolved: 2 }, { date: '2026-11-25', opened: 1, resolved: 4 }]} />);
    expect(screen.getByRole('table', { name: /opened and resolved per day/ })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });
});
