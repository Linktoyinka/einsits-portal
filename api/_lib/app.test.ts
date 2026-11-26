// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { DashboardData, Device, Ticket, TicketSummary } from '../../shared/models.js';
import { createApp } from './app.js';
import { SandboxStore } from './store.js';

const NOW = new Date('2026-11-25T17:00:00Z'); // Wednesday 11:00 in Saskatchewan
const clock = () => NOW;

function agentFor() {
  const app = createApp({ store: new SandboxStore(clock), clock });
  return request.agent(app);
}

async function signedIn(userId: string) {
  const agent = agentFor();
  await agent.post('/api/session').send({ userId }).expect(200);
  return agent;
}

describe('session and sandbox', () => {
  it('lists the demo people without signing in', async () => {
    const res = await agentFor().get('/api/demo-users').expect(200);
    expect(res.body.map((u: { id: string }) => u.id)).toEqual(['u-marit', 'u-dustin', 'tech-priya', 'u-rachel']);
  });

  it('gives each visitor an httpOnly sandbox cookie', async () => {
    const res = await agentFor().get('/api/demo-users');
    const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
    expect(cookies.some((c) => c.startsWith('eins_sbx=') && /HttpOnly/i.test(c))).toBe(true);
  });

  it('requires sign-in for data', async () => {
    await agentFor().get('/api/tickets').expect(401);
  });

  it('refuses to sign in as an automated user', async () => {
    await agentFor().post('/api/session').send({ userId: 'sys-monitor' }).expect(400);
  });

  it('returns the session with the company after sign-in and clears it on sign-out', async () => {
    const agent = await signedIn('u-marit');
    const res = await agent.get('/api/session').expect(200);
    expect(res.body.company.name).toBe('Halvorsen Grain Marketing Ltd.');
    await agent.delete('/api/session').expect(204);
    await agent.get('/api/session').expect(401);
  });

  it('keeps sandboxes separate between visitors', async () => {
    const a = await signedIn('tech-priya');
    const b = await signedIn('tech-priya');
    const before = (await b.get('/api/tickets').expect(200)).body.length;
    await a.post('/api/tickets').send({ companyId: 'hgm', subject: 'Only in sandbox A', description: 'This should never appear for visitor B.', category: 'Hardware', priority: 'P4' }).expect(201);
    expect((await b.get('/api/tickets').expect(200)).body.length).toBe(before);
  });

  it('resets demo data without signing the user out', async () => {
    const agent = await signedIn('tech-priya');
    const before = (await agent.get('/api/tickets')).body.length;
    await agent.post('/api/tickets').send({ companyId: 'dfl', subject: 'Temporary ticket', description: 'Will disappear after reset.', category: 'Software', priority: 'P4' }).expect(201);
    const reset = await agent.post('/api/demo/reset').expect(200);
    expect(reset.body.user.id).toBe('tech-priya');
    expect((await agent.get('/api/tickets')).body.length).toBe(before);
  });
});

describe('ticket visibility by role', () => {
  let tech: request.Agent;
  beforeEach(async () => {
    tech = await signedIn('tech-priya');
  });

  it('technicians see every client', async () => {
    const res = await tech.get('/api/tickets').expect(200);
    const companies = new Set(res.body.map((t: TicketSummary) => t.companyId));
    expect(companies.size).toBe(5);
  });

  it('client admins only see their own company', async () => {
    const admin = await signedIn('u-marit');
    const res = await admin.get('/api/tickets').expect(200);
    expect(res.body.length).toBeGreaterThan(5);
    expect(res.body.every((t: TicketSummary) => t.companyId === 'hgm')).toBe(true);
  });

  it('client staff only see tickets they raised', async () => {
    const staff = await signedIn('u-dustin');
    const res = await staff.get('/api/tickets').expect(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body.every((t: TicketSummary) => t.requesterId === 'u-dustin')).toBe(true);
  });

  it('returns 403 for another company’s ticket', async () => {
    const dfl = (await tech.get('/api/tickets?companyId=dfl')).body[0] as TicketSummary;
    const admin = await signedIn('u-marit');
    await admin.get(`/api/tickets/${dfl.id}`).expect(403);
  });

  it('returns 404 for a ticket that does not exist', async () => {
    await tech.get('/api/tickets/1').expect(404);
  });

  it('never sends internal notes to client roles', async () => {
    const vpn = (await tech.get('/api/tickets?q=Warman')).body[0] as TicketSummary;
    const techView = (await tech.get(`/api/tickets/${vpn.id}`)).body as Ticket;
    expect(techView.events.some((e) => e.visibility === 'internal')).toBe(true);
    const admin = await signedIn('u-marit');
    const clientView = await admin.get(`/api/tickets/${vpn.id}`).expect(200);
    expect(clientView.body.events.every((e: { visibility: string }) => e.visibility === 'public')).toBe(true);
    expect(JSON.stringify(clientView.body)).not.toContain('Phase 2 key lifetime');
  });
});

describe('ticket filters', () => {
  it('filters by status, priority, category and assignee', async () => {
    const tech = await signedIn('tech-priya');
    const active = (await tech.get('/api/tickets?status=active')).body as TicketSummary[];
    expect(active.every((t) => ['new', 'open', 'in_progress', 'waiting'].includes(t.status))).toBe(true);
    const p2 = (await tech.get('/api/tickets?status=active&priority=P2')).body as TicketSummary[];
    expect(p2.length).toBeGreaterThan(0);
    expect(p2.every((t) => t.priority === 'P2')).toBe(true);
    const printing = (await tech.get('/api/tickets?category=Printing')).body as TicketSummary[];
    expect(printing.every((t) => t.category === 'Printing')).toBe(true);
    const unassigned = (await tech.get('/api/tickets?status=active&assigneeId=unassigned')).body as TicketSummary[];
    expect(unassigned.every((t) => !t.assigneeId)).toBe(true);
  });

  it('searches subject and ticket number', async () => {
    const tech = await signedIn('tech-priya');
    const res = (await tech.get('/api/tickets?q=outlook profile')).body as TicketSummary[];
    expect(res).toHaveLength(1);
    const byId = (await tech.get(`/api/tickets?q=${res[0].id}`)).body as TicketSummary[];
    expect(byId.map((t) => t.id)).toContain(res[0].id);
  });

  it('sorts by SLA urgency with breached tickets first', async () => {
    const tech = await signedIn('tech-priya');
    const res = (await tech.get('/api/tickets?status=active&sort=sla')).body as TicketSummary[];
    expect(res[0].subject).toMatch(/Backup warning|booking page/);
  });
});

describe('creating tickets', () => {
  const body = { subject: 'Monitor flickers on HGM-WAR-LT01', description: 'The external monitor flickers every few seconds when docked.', category: 'Hardware', priority: 'P3', deviceId: 'HGM-WAR-LT01' };

  it('creates a ticket for the signed-in client’s company', async () => {
    const staff = await signedIn('u-dustin');
    const res = await staff.post('/api/tickets').send(body).expect(201);
    expect(res.body.companyId).toBe('hgm');
    expect(res.body.status).toBe('new');
    expect(res.body.requesterId).toBe('u-dustin');
    const list = (await staff.get('/api/tickets')).body as TicketSummary[];
    expect(list.some((t) => t.id === res.body.id)).toBe(true);
  });

  it('returns field errors for an invalid ticket', async () => {
    const staff = await signedIn('u-dustin');
    const res = await staff.post('/api/tickets').send({ subject: 'x' }).expect(422);
    expect(Object.keys(res.body.fields)).toEqual(expect.arrayContaining(['subject', 'description', 'category', 'priority']));
  });

  it('refuses a device from another company', async () => {
    const staff = await signedIn('u-dustin');
    const res = await staff.post('/api/tickets').send({ ...body, deviceId: 'DFL-WS01' }).expect(422);
    expect(res.body.fields.deviceId).toBeDefined();
  });

  it('ignores a companyId sent by a client', async () => {
    const staff = await signedIn('u-dustin');
    const res = await staff.post('/api/tickets').send({ ...body, deviceId: undefined, companyId: 'dfl' }).expect(201);
    expect(res.body.companyId).toBe('hgm');
  });

  it('requires technicians to pick a client', async () => {
    const tech = await signedIn('tech-priya');
    const res = await tech.post('/api/tickets').send({ ...body, deviceId: undefined }).expect(422);
    expect(res.body.fields.companyId).toBeDefined();
  });

  it('rejects malformed JSON', async () => {
    const tech = await signedIn('tech-priya');
    await tech.post('/api/tickets').set('Content-Type', 'application/json').send('{"subject":').expect(400);
  });
});

describe('updating tickets', () => {
  async function newTicketId(tech: request.Agent) {
    const res = (await tech.get('/api/tickets?q=printer queue')).body as TicketSummary[];
    return res[0].id;
  }

  it('lets technicians assign, which also opens a new ticket', async () => {
    const tech = await signedIn('tech-priya');
    const id = await newTicketId(tech);
    const res = await tech.patch(`/api/tickets/${id}`).send({ assigneeId: 'tech-jenna' }).expect(200);
    expect(res.body.assigneeId).toBe('tech-jenna');
    expect(res.body.status).toBe('open');
    expect(res.body.firstResponseAt).toBeDefined();
  });

  it('rejects assigning to someone who is not a technician', async () => {
    const tech = await signedIn('tech-priya');
    const id = await newTicketId(tech);
    await tech.patch(`/api/tickets/${id}`).send({ assigneeId: 'u-marit' }).expect(422);
  });

  it('escalation raises the priority one level and logs an internal event', async () => {
    const tech = await signedIn('tech-priya');
    const id = await newTicketId(tech);
    const res = await tech.patch(`/api/tickets/${id}`).send({ escalate: true }).expect(200);
    expect(res.body.priority).toBe('P2');
    expect(res.body.escalated).toBe(true);
    expect(res.body.events.some((e: { type: string; visibility: string }) => e.type === 'escalated' && e.visibility === 'internal')).toBe(true);
  });

  it('resolving stamps resolvedAt, and waiting pauses the clock', async () => {
    const tech = await signedIn('tech-priya');
    const id = await newTicketId(tech);
    const waiting = await tech.patch(`/api/tickets/${id}`).send({ status: 'waiting' }).expect(200);
    expect(waiting.body.pausedSince).toBe(NOW.toISOString());
    const resolved = await tech.patch(`/api/tickets/${id}`).send({ status: 'resolved' }).expect(200);
    expect(resolved.body.resolvedAt).toBe(NOW.toISOString());
    expect(resolved.body.pausedSince).toBeUndefined();
  });

  it('forbids clients from changing status, priority or assignee', async () => {
    const tech = await signedIn('tech-priya');
    const id = await newTicketId(tech);
    const admin = await signedIn('u-marit');
    await admin.patch(`/api/tickets/${id}`).send({ status: 'resolved' }).expect(403);
    await admin.patch(`/api/tickets/${id}`).send({ priority: 'P1' }).expect(403);
    await admin.patch(`/api/tickets/${id}`).send({ assigneeId: 'tech-tyler' }).expect(403);
  });

  it('rejects an unknown status', async () => {
    const tech = await signedIn('tech-priya');
    const id = await newTicketId(tech);
    await tech.patch(`/api/tickets/${id}`).send({ status: 'archived' }).expect(422);
  });
});

describe('replies and notes', () => {
  it('technicians can add internal notes that clients never see', async () => {
    const tech = await signedIn('tech-priya');
    const id = ((await tech.get('/api/tickets?q=printer queue')).body as TicketSummary[])[0].id;
    await tech.post(`/api/tickets/${id}/replies`).send({ body: 'Spooler service hung, restarting.', internal: true }).expect(201);
    const t = (await tech.get(`/api/tickets/${id}`)).body as Ticket;
    expect(t.events.at(-1)?.visibility).toBe('internal');
    expect(t.firstResponseAt).toBeUndefined();
  });

  it('clients get 403 when posting an internal note', async () => {
    const staff = await signedIn('u-dustin');
    const id = ((await staff.get('/api/tickets')).body as TicketSummary[])[0].id;
    await staff.post(`/api/tickets/${id}/replies`).send({ body: 'sneaky', internal: true }).expect(403);
  });

  it('a client reply on a waiting ticket restarts the clock', async () => {
    const admin = await signedIn('u-marit');
    const waiting = ((await admin.get('/api/tickets?status=waiting')).body as TicketSummary[])[0];
    const res = await admin.post(`/api/tickets/${waiting.id}/replies`).send({ body: 'Go with the T14 please.', attachments: ['approval.pdf'] }).expect(201);
    expect(res.body.status).toBe('open');
    expect(res.body.slaPausedMinutes).toBeGreaterThan(0);
  });

  it('rejects an empty reply', async () => {
    const admin = await signedIn('u-marit');
    const id = ((await admin.get('/api/tickets')).body as TicketSummary[])[0].id;
    await admin.post(`/api/tickets/${id}/replies`).send({ body: '   ' }).expect(422);
  });
});

describe('devices, dashboard and company', () => {
  it('scopes devices to the client company and blocks others', async () => {
    const admin = await signedIn('u-marit');
    const res = (await admin.get('/api/devices')).body as Device[];
    expect(res.every((d) => d.companyId === 'hgm')).toBe(true);
    await admin.get('/api/devices/DFL-WS01').expect(403);
    await admin.get('/api/devices/HGM-SRV01').expect(200);
  });

  it('filters devices by type', async () => {
    const tech = await signedIn('tech-priya');
    const res = (await tech.get('/api/devices?type=firewall')).body as Device[];
    expect(res.length).toBeGreaterThan(3);
    expect(res.every((d) => d.type === 'firewall')).toBe(true);
  });

  it('builds a dashboard for a client admin’s company only', async () => {
    const admin = await signedIn('u-marit');
    const res = (await admin.get('/api/dashboard')).body as DashboardData;
    expect(res.companyId).toBe('hgm');
    expect(res.daily).toHaveLength(30);
    expect(res.attention.every((a) => a.device.companyId === 'hgm')).toBe(true);
    await admin.get('/api/dashboard?companyId=dfl').expect(403);
  });

  it('blocks the dashboard and user list for client staff', async () => {
    const staff = await signedIn('u-dustin');
    await staff.get('/api/dashboard').expect(403);
    await staff.get('/api/companies/hgm/users').expect(403);
  });

  it('lets a client admin list their own users but not another company’s', async () => {
    const admin = await signedIn('u-marit');
    const res = await admin.get('/api/companies/hgm/users').expect(200);
    expect(res.body).toHaveLength(6);
    await admin.get('/api/companies/dfl/users').expect(403);
  });

  it('technicians see the dashboard across all clients', async () => {
    const tech = await signedIn('tech-priya');
    const res = (await tech.get('/api/dashboard')).body as DashboardData;
    expect(res.companyId).toBeUndefined();
    expect(Object.values(res.openByPriority).reduce((a, b) => a + b, 0)).toBe(17);
  });
});
