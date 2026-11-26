import { describe, expect, it } from 'vitest';
import { NOW, seed } from '../../test/utils';
import { countTickets, filterTickets, selectFilteredTickets } from './filterTickets';
import { initialFilters, type TicketFilters } from './filtersSlice';

const f = (over: Partial<TicketFilters> = {}): TicketFilters => ({ ...initialFilters, ...over });
const tickets = seed.tickets;

describe('filterTickets', () => {
  it('shows only open tickets by default', () => {
    const rows = filterTickets(tickets, f(), NOW);
    expect(rows.length).toBe(17);
    expect(rows.every((t) => ['new', 'open', 'in_progress', 'waiting'].includes(t.status))).toBe(true);
  });

  it('sorts breached tickets to the top in SLA order', () => {
    const rows = filterTickets(tickets, f(), NOW);
    expect(rows[0].sla.state).toBe('breached');
    const states = rows.map((r) => r.sla.state);
    expect(states.lastIndexOf('breached')).toBeLessThan(states.indexOf('on_track'));
  });

  it('filters by priority and category together', () => {
    const rows = filterTickets(tickets, f({ status: 'all', priority: 'P2', category: 'Network and VPN' }), NOW);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((t) => t.priority === 'P2' && t.category === 'Network and VPN')).toBe(true);
  });

  it('filters by "assigned to me" and unassigned', () => {
    const mine = filterTickets(tickets, f({ assignee: 'me' }), NOW, 'tech-priya');
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((t) => t.assigneeId === 'tech-priya')).toBe(true);
    const nobody = filterTickets(tickets, f({ assignee: 'unassigned' }), NOW);
    expect(nobody.map((t) => t.subject)).toContain('Printer queue stuck on the Brother in the main office');
  });

  it('filters by a named technician', () => {
    const rows = filterTickets(tickets, f({ assignee: 'tech-tyler' }), NOW);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((t) => t.assigneeId === 'tech-tyler')).toBe(true);
  });

  it('searches by ticket number with or without a hash, and by device', () => {
    const id = tickets.find((t) => t.subject.startsWith('Fortinet'))!.id;
    expect(filterTickets(tickets, f({ q: `#${id}` }), NOW).map((t) => t.id)).toEqual([id]);
    expect(filterTickets(tickets, f({ q: 'hgm-war-fw01' }), NOW)).toHaveLength(1);
  });

  it('filters by client company', () => {
    const rows = filterTickets(tickets, f({ status: 'all', company: 'bvc' }), NOW);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((t) => t.companyId === 'bvc')).toBe(true);
  });

  it('sorts by priority, then SLA', () => {
    const rows = filterTickets(tickets, f({ sort: 'priority' }), NOW);
    expect(rows[0].priority).toBe('P1');
    expect(rows.at(-1)?.priority).toBe('P4');
  });

  it('sorts newest first when asked', () => {
    const rows = filterTickets(tickets, f({ status: 'all', sort: 'created' }), NOW);
    expect(rows[0].createdAt >= rows[1].createdAt).toBe(true);
  });
});

describe('countTickets', () => {
  it('counts open, breached and unassigned tickets', () => {
    const c = countTickets(tickets, NOW);
    expect(c.open).toBe(17);
    expect(c.breached).toBeGreaterThanOrEqual(1);
    expect(c.unassigned).toBe(4);
  });
});

describe('selectFilteredTickets', () => {
  it('returns the same array when inputs are unchanged', () => {
    const filters = f();
    const a = selectFilteredTickets(tickets, filters, NOW, 'u');
    expect(selectFilteredTickets(tickets, filters, NOW, 'u')).toBe(a);
    expect(selectFilteredTickets(undefined, filters, NOW, 'u')).toEqual([]);
  });
});
