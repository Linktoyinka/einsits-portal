import { createSelector } from '@reduxjs/toolkit';
import { OPEN_STATUSES, type TicketSummary } from '../../../shared/models';
import { activeClock, slaSeverity, type SlaClock } from '../../../shared/sla';
import type { TicketFilters } from './filtersSlice';

export interface TicketRow extends TicketSummary {
  sla: SlaClock;
}

const PRIORITY_RANK = { P1: 0, P2: 1, P3: 2, P4: 3 } as const;

/** Pure filter and sort used by the ticket list (tested on its own). */
export function filterTickets(tickets: readonly TicketSummary[], f: TicketFilters, now: Date, userId?: string): TicketRow[] {
  const q = f.q.trim().toLowerCase().replace(/^#/, '');
  const rows: TicketRow[] = [];
  for (const t of tickets) {
    if (f.status === 'active' ? !OPEN_STATUSES.includes(t.status) : f.status !== 'all' && t.status !== f.status) continue;
    if (f.priority !== 'all' && t.priority !== f.priority) continue;
    if (f.category !== 'all' && t.category !== f.category) continue;
    if (f.company !== 'all' && t.companyId !== f.company) continue;
    if (f.assignee === 'me' && t.assigneeId !== userId) continue;
    if (f.assignee === 'unassigned' && t.assigneeId) continue;
    if (!['all', 'me', 'unassigned'].includes(f.assignee) && t.assigneeId !== f.assignee) continue;
    if (q && !`${t.id} ${t.subject} ${t.deviceId ?? ''} ${t.category}`.toLowerCase().includes(q)) continue;
    rows.push({ ...t, sla: activeClock(t, now) });
  }
  const bySla = (a: TicketRow, b: TicketRow) =>
    slaSeverity(a.sla.state) - slaSeverity(b.sla.state) || a.sla.dueAt.getTime() - b.sla.dueAt.getTime();
  rows.sort((a, b) => {
    switch (f.sort) {
      case 'sla':
        return bySla(a, b);
      case 'priority':
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || bySla(a, b);
      case 'created':
        return b.createdAt.localeCompare(a.createdAt);
      default:
        return b.updatedAt.localeCompare(a.updatedAt);
    }
  });
  return rows;
}

export interface TicketCounts {
  open: number;
  breached: number;
  atRisk: number;
  unassigned: number;
}

export function countTickets(tickets: readonly TicketSummary[], now: Date): TicketCounts {
  const counts: TicketCounts = { open: 0, breached: 0, atRisk: 0, unassigned: 0 };
  for (const t of tickets) {
    if (!OPEN_STATUSES.includes(t.status)) continue;
    counts.open++;
    if (!t.assigneeId) counts.unassigned++;
    const s = activeClock(t, now).state;
    if (s === 'breached') counts.breached++;
    else if (s === 'at_risk') counts.atRisk++;
  }
  return counts;
}

/** Memoised version for components: recomputes only when inputs change. */
export const selectFilteredTickets = createSelector(
  [
    (tickets: readonly TicketSummary[] | undefined) => tickets,
    (_t: unknown, f: TicketFilters) => f,
    (_t: unknown, _f: unknown, now: Date) => now,
    (_t: unknown, _f: unknown, _n: unknown, userId?: string) => userId,
  ],
  (tickets, f, now, userId) => (tickets ? filterTickets(tickets, f, now, userId) : []),
);
