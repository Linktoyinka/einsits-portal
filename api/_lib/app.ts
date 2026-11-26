import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import {
  CATEGORIES,
  OPEN_STATUSES,
  PRIORITIES,
  STATUSES,
  type Device,
  type NewTicketInput,
  type Priority,
  type ReplyInput,
  type Role,
  type Ticket,
  type TicketEvent,
  type TicketPatch,
  type TicketStatus,
  type TicketSummary,
  type User,
} from '../../shared/models.js';
import { activeClock, businessMinutesBetween, slaSeverity } from '../../shared/sla.js';
import { LIMITS, isValidFileName, validateNewTicket } from '../../shared/validation.js';
import { buildDashboard } from './dashboard.js';
import { DEMO_USER_IDS } from './seed.js';
import { SandboxStore, type Sandbox } from './store.js';

export const SANDBOX_COOKIE = 'eins_sbx';
export const USER_COOKIE = 'eins_uid';

declare module 'express-serve-static-core' {
  interface Request {
    sandbox: Sandbox;
    user?: User;
  }
}

export interface AppOptions {
  store?: SandboxStore;
  clock?: () => Date;
  secureCookies?: boolean;
}

function summary(t: Ticket): TicketSummary {
  const { description: _d, events: _e, ...rest } = t;
  return rest;
}

const isTech = (u: User) => u.role === 'technician';

function canSeeTicket(user: User, t: Ticket): boolean {
  if (isTech(user)) return true;
  if (t.companyId !== user.companyId) return false;
  return user.role === 'client_admin' || t.requesterId === user.id;
}

/** Internal technician notes never leave the API for client roles. */
function forViewer(t: Ticket, user: User): Ticket {
  if (isTech(user)) return t;
  return { ...t, events: t.events.filter((e) => e.visibility === 'public') };
}

function publicUser(u: User) {
  return { id: u.id, name: u.name, title: u.title, role: u.role, companyId: u.companyId, email: u.email };
}

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

function list(v: unknown): string[] {
  const s = str(v);
  return s ? s.split(',').filter(Boolean) : [];
}

export function createApp(options: AppOptions = {}) {
  const clock = options.clock ?? (() => new Date());
  const store = options.store ?? new SandboxStore(clock);
  const secure = options.secureCookies ?? process.env.NODE_ENV === 'production';
  const cookieOpts = { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge: 7 * 24 * 3600 * 1000 };

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());

  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    const { sandbox, created } = store.get(req.cookies?.[SANDBOX_COOKIE]);
    if (created || req.cookies?.[SANDBOX_COOKIE] !== sandbox.id) res.cookie(SANDBOX_COOKIE, sandbox.id, cookieOpts);
    req.sandbox = sandbox;
    const uid = req.cookies?.[USER_COOKIE];
    req.user = sandbox.users.find((u) => u.id === uid && !u.system);
    next();
  });

  const requireUser = (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return void res.status(401).json({ error: 'Sign in to continue.' });
    next();
  };
  const requireRole =
    (...roles: Role[]) =>
    (req: Request, res: Response, next: NextFunction) => {
      if (!req.user) return void res.status(401).json({ error: 'Sign in to continue.' });
      if (!roles.includes(req.user.role)) return void res.status(403).json({ error: 'Your role cannot do this.' });
      next();
    };

  const session = (s: Sandbox, user: User) => ({ user, company: s.companies.find((c) => c.id === user.companyId) });

  const nextEventId = (s: Sandbox) => `n${s.eventSeq++}`;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/demo-users', (req, res) => {
    const users = DEMO_USER_IDS.map((id) => req.sandbox.users.find((u) => u.id === id)).filter((u): u is User => !!u);
    res.json(users.map((u) => ({ ...publicUser(u), company: req.sandbox.companies.find((c) => c.id === u.companyId)?.name ?? 'EinsITS' })));
  });

  app.get('/api/session', requireUser, (req, res) => {
    res.json(session(req.sandbox, req.user!));
  });

  app.post('/api/session', (req, res) => {
    const user = req.sandbox.users.find((u) => u.id === req.body?.userId && !u.system);
    if (!user) return void res.status(400).json({ error: 'Choose someone to sign in as.' });
    user.lastSignIn = clock().toISOString();
    res.cookie(USER_COOKIE, user.id, cookieOpts);
    res.json(session(req.sandbox, user));
  });

  app.delete('/api/session', (_req, res) => {
    res.clearCookie(USER_COOKIE, { path: '/' });
    res.status(204).end();
  });

  app.post('/api/demo/reset', (req, res) => {
    const fresh = store.reset(req.sandbox.id);
    const user = fresh.users.find((u) => u.id === req.user?.id);
    if (!user) return void res.status(204).end();
    res.json(session(fresh, user));
  });

  app.get('/api/people', requireUser, (req, res) => {
    const user = req.user!;
    const people = req.sandbox.users.filter((u) => isTech(user) || u.role === 'technician' || u.companyId === user.companyId);
    res.json(people.map(publicUser));
  });

  app.get('/api/companies', requireUser, (req, res) => {
    const user = req.user!;
    res.json(req.sandbox.companies.filter((c) => isTech(user) || c.id === user.companyId));
  });

  app.get('/api/companies/:id/users', requireRole('client_admin', 'technician'), (req, res) => {
    const user = req.user!;
    const company = req.sandbox.companies.find((c) => c.id === req.params.id);
    if (!company) return void res.status(404).json({ error: 'Company not found.' });
    if (!isTech(user) && company.id !== user.companyId) return void res.status(403).json({ error: 'Not your company.' });
    res.json(req.sandbox.users.filter((u) => u.companyId === company.id));
  });

  app.get('/api/tickets', requireUser, (req, res) => {
    const user = req.user!;
    const now = clock();
    const q = (str(req.query.q) ?? '').trim().toLowerCase();
    const statuses = list(req.query.status);
    const priorities = list(req.query.priority);
    const categories = list(req.query.category);
    const assignee = str(req.query.assigneeId);
    const companyId = str(req.query.companyId);
    const deviceId = str(req.query.deviceId);
    let rows = req.sandbox.tickets.filter((t) => canSeeTicket(user, t));
    if (statuses.includes('active')) rows = rows.filter((t) => OPEN_STATUSES.includes(t.status));
    else if (statuses.length) rows = rows.filter((t) => statuses.includes(t.status));
    if (priorities.length) rows = rows.filter((t) => priorities.includes(t.priority));
    if (categories.length) rows = rows.filter((t) => categories.includes(t.category));
    if (assignee === 'unassigned') rows = rows.filter((t) => !t.assigneeId);
    else if (assignee) rows = rows.filter((t) => t.assigneeId === assignee);
    if (companyId) rows = rows.filter((t) => t.companyId === companyId);
    if (deviceId) rows = rows.filter((t) => t.deviceId === deviceId);
    if (q) rows = rows.filter((t) => `${t.id} ${t.subject} ${t.deviceId ?? ''}`.toLowerCase().includes(q));
    const sort = str(req.query.sort) ?? 'updated';
    const sorted = [...rows].sort((a, b) => {
      if (sort === 'sla') return slaSeverity(activeClock(a, now).state) - slaSeverity(activeClock(b, now).state) || activeClock(a, now).dueAt.getTime() - activeClock(b, now).dueAt.getTime();
      if (sort === 'priority') return a.priority.localeCompare(b.priority) || b.updatedAt.localeCompare(a.updatedAt);
      if (sort === 'created') return b.createdAt.localeCompare(a.createdAt);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
    res.json(sorted.map(summary));
  });

  const loadTicket = (req: Request, res: Response): Ticket | undefined => {
    const t = req.sandbox.tickets.find((x) => x.id === Number(req.params.id));
    if (!t) return void res.status(404).json({ error: 'Ticket not found.' });
    if (!canSeeTicket(req.user!, t)) return void res.status(403).json({ error: 'You do not have access to this ticket.' });
    return t;
  };

  app.get('/api/tickets/:id', requireUser, (req, res) => {
    const t = loadTicket(req, res);
    if (t) res.json(forViewer(t, req.user!));
  });

  app.post('/api/tickets', requireUser, (req, res) => {
    const user = req.user!;
    const s = req.sandbox;
    const body = (req.body ?? {}) as Partial<NewTicketInput>;
    const fields = validateNewTicket(body);
    const companyId = isTech(user) ? body.companyId : user.companyId;
    const company = s.companies.find((c) => c.id === companyId);
    if (!company) fields.companyId = 'Choose a client.';
    let device: Device | undefined;
    if (body.deviceId) {
      device = s.devices.find((d) => d.id === body.deviceId && d.companyId === companyId);
      if (!device) fields.deviceId = 'That device is not in your inventory.';
    }
    if (Object.keys(fields).length) return void res.status(422).json({ error: 'Check the highlighted fields.', fields });
    const now = clock().toISOString();
    const id = Math.max(...s.tickets.map((t) => t.id)) + 1;
    const ticket: Ticket = {
      id,
      companyId: company!.id,
      subject: body.subject!.trim(),
      description: body.description!.trim(),
      category: body.category!,
      priority: body.priority!,
      status: 'new',
      requesterId: user.id,
      deviceId: device?.id,
      createdAt: now,
      updatedAt: now,
      slaPausedMinutes: 0,
      escalated: false,
      source: 'portal',
      replyCount: 0,
      events: [
        { id: nextEventId(s), type: 'created', authorId: user.id, at: now, visibility: 'public', body: body.description!.trim(), attachments: body.attachments?.length ? body.attachments : undefined },
      ],
    };
    s.tickets.push(ticket);
    res.status(201).json(forViewer(ticket, user));
  });

  function setStatus(s: Sandbox, t: Ticket, to: TicketStatus, user: User, at: Date): TicketEvent {
    const from = t.status;
    const iso = at.toISOString();
    if (from === 'waiting' && to !== 'waiting' && t.pausedSince) {
      t.slaPausedMinutes += businessMinutesBetween(new Date(t.pausedSince), at);
      t.pausedSince = undefined;
    }
    if (to === 'waiting' && from !== 'waiting') t.pausedSince = iso;
    if (to === 'resolved' || to === 'closed') t.resolvedAt ??= iso;
    else t.resolvedAt = undefined;
    if (isTech(user) && !t.firstResponseAt && to !== 'new') t.firstResponseAt = iso;
    t.status = to;
    t.updatedAt = iso;
    const e: TicketEvent = { id: nextEventId(s), type: 'status', authorId: user.id, at: iso, visibility: 'public', from, to };
    t.events.push(e);
    return e;
  }

  app.patch('/api/tickets/:id', requireUser, (req, res) => {
    const user = req.user!;
    const s = req.sandbox;
    const t = loadTicket(req, res);
    if (!t) return;
    const patch = (req.body ?? {}) as TicketPatch;
    const now = clock();
    if (!isTech(user)) {
      // Clients may only reopen a resolved ticket or confirm it closed.
      const keys = Object.keys(patch);
      const allowed = keys.length === 1 && patch.status !== undefined && ['resolved', 'closed'].includes(t.status) && ['open', 'closed'].includes(patch.status);
      if (!allowed) return void res.status(403).json({ error: 'Only EinsITS technicians can change this.' });
    }
    if (patch.status !== undefined && !STATUSES.includes(patch.status)) return void res.status(422).json({ error: 'Unknown status.', fields: { status: 'Unknown status.' } });
    if (patch.priority !== undefined && !PRIORITIES.includes(patch.priority)) return void res.status(422).json({ error: 'Unknown priority.', fields: { priority: 'Unknown priority.' } });
    if (patch.assigneeId) {
      const tech = s.users.find((u) => u.id === patch.assigneeId && u.role === 'technician' && !u.system);
      if (!tech) return void res.status(422).json({ error: 'Assign to an EinsITS technician.', fields: { assigneeId: 'Unknown technician.' } });
    }
    const iso = now.toISOString();
    if (patch.status && patch.status !== t.status) setStatus(s, t, patch.status, user, now);
    if (patch.priority && patch.priority !== t.priority) {
      t.events.push({ id: nextEventId(s), type: 'priority', authorId: user.id, at: iso, visibility: 'public', from: t.priority, to: patch.priority });
      t.priority = patch.priority as Priority;
    }
    if (patch.assigneeId !== undefined && (patch.assigneeId ?? undefined) !== t.assigneeId) {
      t.assigneeId = patch.assigneeId ?? undefined;
      t.events.push({ id: nextEventId(s), type: 'assigned', authorId: user.id, at: iso, visibility: 'public', to: t.assigneeId });
      if (t.status === 'new' && t.assigneeId) setStatus(s, t, 'open', user, now);
    }
    if (patch.escalate && !t.escalated) {
      t.escalated = true;
      t.events.push({ id: nextEventId(s), type: 'escalated', authorId: user.id, at: iso, visibility: 'internal', body: 'Escalated to senior technician on call.' });
      if (t.priority !== 'P1') {
        const raised = PRIORITIES[PRIORITIES.indexOf(t.priority) - 1];
        t.events.push({ id: nextEventId(s), type: 'priority', authorId: user.id, at: iso, visibility: 'public', from: t.priority, to: raised });
        t.priority = raised;
      }
    }
    t.updatedAt = iso;
    res.json(forViewer(t, user));
  });

  app.post('/api/tickets/:id/replies', requireUser, (req, res) => {
    const user = req.user!;
    const s = req.sandbox;
    const t = loadTicket(req, res);
    if (!t) return;
    const body = (req.body ?? {}) as ReplyInput;
    const text = typeof body.body === 'string' ? body.body.trim() : '';
    if (body.internal && !isTech(user)) return void res.status(403).json({ error: 'Only EinsITS technicians can add internal notes.' });
    if (!text) return void res.status(422).json({ error: 'Write a message first.', fields: { body: 'Write a message first.' } });
    if (text.length > LIMITS.replyMax) return void res.status(422).json({ error: 'Message too long.', fields: { body: `Keep it under ${LIMITS.replyMax} characters.` } });
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    if (attachments.length > LIMITS.attachmentsMax || !attachments.every(isValidFileName)) {
      return void res.status(422).json({ error: 'Check the attachments.', fields: { attachments: 'One of the file names is not valid.' } });
    }
    const now = clock();
    const iso = now.toISOString();
    const internal = !!body.internal;
    t.events.push({ id: nextEventId(s), type: internal ? 'note' : 'reply', authorId: user.id, at: iso, visibility: internal ? 'internal' : 'public', body: text, attachments: attachments.length ? attachments : undefined });
    if (!internal) {
      t.replyCount++;
      if (isTech(user) && !t.firstResponseAt) t.firstResponseAt = iso;
      // A client reply on a ticket waiting for them restarts the clock.
      if (!isTech(user) && t.status === 'waiting') setStatus(s, t, 'open', user, now);
    }
    t.updatedAt = iso;
    res.status(201).json(forViewer(t, user));
  });

  app.get('/api/devices', requireUser, (req, res) => {
    const user = req.user!;
    const type = str(req.query.type);
    const companyId = str(req.query.companyId);
    const q = (str(req.query.q) ?? '').toLowerCase();
    let rows = req.sandbox.devices.filter((d) => isTech(user) || d.companyId === user.companyId);
    if (companyId) rows = rows.filter((d) => d.companyId === companyId);
    if (type) rows = rows.filter((d) => d.type === type);
    if (q) rows = rows.filter((d) => `${d.id} ${d.model} ${d.site}`.toLowerCase().includes(q));
    res.json(rows);
  });

  app.get('/api/devices/:id', requireUser, (req, res) => {
    const user = req.user!;
    const d = req.sandbox.devices.find((x) => x.id === req.params.id);
    if (!d) return void res.status(404).json({ error: 'Device not found.' });
    if (!isTech(user) && d.companyId !== user.companyId) return void res.status(403).json({ error: 'Not in your inventory.' });
    res.json(d);
  });

  app.get('/api/dashboard', requireRole('client_admin', 'technician'), (req, res) => {
    const user = req.user!;
    const s = req.sandbox;
    const requested = str(req.query.companyId);
    if (!isTech(user) && requested && requested !== user.companyId) return void res.status(403).json({ error: 'Not your company.' });
    const companyId = isTech(user) ? requested : user.companyId;
    const tickets = s.tickets.filter((t) => !companyId || t.companyId === companyId);
    const devices = s.devices.filter((d) => !companyId || d.companyId === companyId);
    res.json(buildDashboard(tickets.map(summary), devices, clock(), companyId));
  });

  app.get('/api/meta', (_req, res) => {
    res.json({ categories: CATEGORIES, priorities: PRIORITIES, statuses: STATUSES });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.type === 'entity.parse.failed') return void res.status(400).json({ error: 'Invalid JSON.' });
    console.error(err);
    res.status(err.status ?? 500).json({ error: 'Something went wrong.' });
  });

  return app;
}
