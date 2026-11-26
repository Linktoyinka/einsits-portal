import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, NOW, renderRoute, seed } from '../../test/utils';
import { setNowForTests } from '../../components/useNow';
import TicketsPage from './TicketsPage';
import TicketDetailPage from './TicketDetailPage';
import NewTicketPage from './NewTicketPage';

const vpn = seed.tickets.find((t) => t.subject.startsWith('Fortinet VPN'))!;

beforeEach(() => setNowForTests(NOW));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('TicketsPage', () => {
  it('shows a client admin only their company’s open tickets', async () => {
    mockApi('u-marit');
    renderRoute(<TicketsPage />);
    expect(await screen.findByRole('link', { name: /Fortinet VPN drops/ })).toBeInTheDocument();
    expect(screen.queryByText(/gift cards/)).not.toBeInTheDocument();
    expect(screen.getByText(/7 open/)).toBeInTheDocument();
  });

  it('filters by priority from the toolbar', async () => {
    mockApi('tech-priya');
    const user = userEvent.setup();
    renderRoute(<TicketsPage />);
    await screen.findByRole('link', { name: /Fortinet VPN drops/ });
    await user.selectOptions(screen.getByLabelText('Priority'), 'P1');
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText(/gift cards/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filters (1)' })).toBeInTheDocument();
  });

  it('searches as you type and offers to clear when nothing matches', async () => {
    mockApi('tech-priya');
    const user = userEvent.setup();
    renderRoute(<TicketsPage />);
    await screen.findByRole('link', { name: /Fortinet VPN drops/ });
    await user.type(screen.getByLabelText('Search tickets'), 'dentrix');
    expect(screen.getAllByRole('row')).toHaveLength(2);
    await user.clear(screen.getByLabelText('Search tickets'));
    await user.paste('no such thing');
    expect(screen.getByText('No tickets match these filters.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters and search' }));
    expect(screen.getAllByRole('row').length).toBeGreaterThan(10);
  });

  it('shows the client company column only to technicians', async () => {
    mockApi('tech-priya');
    renderRoute(<TicketsPage />);
    await screen.findByRole('link', { name: /Fortinet VPN drops/ });
    expect(screen.getByLabelText('Client')).toBeInTheDocument();
  });
});

describe('TicketDetailPage', () => {
  const route = { path: '/tickets/:id', url: `/tickets/${vpn.id}` };

  it('lets technicians switch between a reply and an internal note', async () => {
    mockApi('tech-priya');
    renderRoute(<TicketDetailPage />, route);
    expect(await screen.findByRole('heading', { name: vpn.subject })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Internal note/ })).toBeInTheDocument();
    expect(screen.getByText(/Phase 2 key lifetime/)).toBeInTheDocument();
  });

  it('gives clients a plain reply box and read-only details', async () => {
    mockApi('u-marit', (url) => (url.pathname === `/api/tickets/${vpn.id}` ? { body: { ...vpn, events: vpn.events.filter((e) => e.visibility === 'public') } } : undefined));
    renderRoute(<TicketDetailPage />, route);
    await screen.findByRole('heading', { name: vpn.subject });
    expect(screen.queryByRole('radio', { name: /Internal note/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Status' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Escalate/ })).not.toBeInTheDocument();
  });

  it('changes status optimistically before the server answers', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const fetchMock = mockApi('tech-priya');
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (input, init) => {
      const req = input instanceof Request ? input : new Request(String(input), init);
      if (req.method === 'PATCH') {
        await gate;
        return new Response(JSON.stringify({ ...vpn, status: 'waiting' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return base(input, init);
    });
    const user = userEvent.setup();
    renderRoute(<TicketDetailPage />, route);
    const select = await screen.findByRole('combobox', { name: 'Status' });
    await user.selectOptions(select, 'waiting');
    expect(select).toHaveValue('waiting');
    expect(fetchMock.mock.calls.some(([r]) => r instanceof Request && r.method === 'PATCH')).toBe(true);
    release();
  });

  it('rolls the status back when the server refuses', async () => {
    mockApi('tech-priya', (url, init) => (init.method === 'PATCH' ? { status: 403, body: { error: 'Your role cannot do this.' } } : undefined));
    const user = userEvent.setup();
    const { store } = renderRoute(<TicketDetailPage />, route);
    const select = await screen.findByRole('combobox', { name: 'Status' });
    await user.selectOptions(select, 'resolved');
    await waitFor(() => expect(select).toHaveValue('in_progress'));
    await waitFor(() => expect(store.getState().ui.toasts.at(-1)?.text).toBe('Your role cannot do this.'));
  });
});

describe('NewTicketPage', () => {
  it('shows field errors and marks fields invalid when submitted empty', async () => {
    const fetchMock = mockApi('u-dustin');
    const user = userEvent.setup();
    renderRoute(<NewTicketPage />);
    await user.click(await screen.findByRole('button', { name: 'Raise ticket' }));
    expect(screen.getByText('Add a short summary of the problem.')).toBeInTheDocument();
    expect(screen.getByLabelText('Summary')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Choose how urgent this is.')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([r]) => r instanceof Request && r.method === 'POST')).toBe(false);
  });

  it('lists only the client’s own devices, theirs first', async () => {
    mockApi('u-dustin');
    renderRoute(<NewTicketPage />);
    const picker = await screen.findByLabelText('Affected device');
    await waitFor(() => expect(within(picker).getByRole('option', { name: /HGM-WAR-LT01.*\(yours\)/ })).toBeInTheDocument());
    expect(within(picker).queryByRole('option', { name: /DFL-/ })).not.toBeInTheDocument();
  });

  it('posts a valid ticket and opens it', { timeout: 15000 }, async () => {
    let posted: unknown;
    mockApi('u-dustin', (url, init) => {
      if (init.method === 'POST' && url.pathname === '/api/tickets') {
        posted = init.body;
        return { status: 201, body: { ...vpn, id: 24999 } };
      }
      return undefined;
    });
    const user = userEvent.setup();
    const { router } = renderRoute(<NewTicketPage />, { path: '/tickets/new', url: '/tickets/new' });
    await user.click(await screen.findByLabelText('Summary'));
    await user.paste('Second monitor flickers when docked');
    await user.selectOptions(screen.getByLabelText('Category'), 'Hardware');
    await user.click(screen.getByRole('radio', { name: /P3 Medium/ }));
    await user.click(screen.getByLabelText('What happened?'));
    await user.paste('Since this morning the Dell monitor flickers every few seconds.');
    await user.click(screen.getByRole('button', { name: 'Raise ticket' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/tickets/24999'));
    expect(posted).toMatchObject({ subject: 'Second monitor flickers when docked', category: 'Hardware', priority: 'P3' });
  });
});
