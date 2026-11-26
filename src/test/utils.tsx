import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { buildSeed } from '../../api/_lib/seed';
import type { User } from '../../shared/models';
import { makeStore } from '../app/store';

export const NOW = new Date('2026-11-25T17:00:00Z');
export const seed = buildSeed(NOW);
export const user = (id: string) => seed.users.find((u) => u.id === id) as User;

type Reply = { status?: number; body?: unknown };
type Handler = (url: URL, init: { method: string; body?: unknown }) => Reply | undefined;

/** Replaces fetch with a tiny router over the seed data. Returns the mock for assertions. */
export function mockApi(userId: string, extra?: Handler) {
  const me = user(userId);
  const mine = (companyId?: string) => !companyId || me.role === 'technician' || companyId === me.companyId;
  function route(path: string, method: string): Reply {
    if (path === '/api/session') return { body: { user: me, company: seed.companies.find((c) => c.id === me.companyId) } };
    if (path === '/api/people') return { body: seed.users.filter((u) => mine(u.companyId)) };
    if (path === '/api/companies') return { body: seed.companies.filter((c) => mine(c.id)) };
    if (path === '/api/devices') return { body: seed.devices.filter((d) => mine(d.companyId)) };
    if (path === '/api/tickets' && method === 'GET') {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      return { body: seed.tickets.filter((t) => mine(t.companyId)).map(({ events, description, ...s }) => s) };
    }
    const m = path.match(/^\/api\/tickets\/(\d+)$/);
    if (m && method === 'GET') return { body: seed.tickets.find((t) => t.id === Number(m[1])) };
    return { status: 404, body: { error: 'Not found.' } };
  }
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : new Request(String(input), init);
    const url = new URL(req.url);
    const method = req.method;
    const text = method === 'GET' ? '' : await req.text();
    const body = text ? JSON.parse(text) : undefined;
    const reply = extra?.(url, { method, body }) ?? route(url.pathname, method);
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
      status: reply.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

export function renderRoute(element: ReactElement, { path = '/', url = '/' }: { path?: string; url?: string } = {}) {
  const store = makeStore();
  const router = createMemoryRouter(
    [
      { path, element },
      { path: '*', element: <p>Navigated away</p> },
    ],
    { initialEntries: [url] },
  );
  const utils = render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
  return { ...utils, store, router };
}
