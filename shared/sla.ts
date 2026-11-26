import type { Priority, TicketSummary } from './models.js';

/**
 * Business hours: Monday to Friday, 09:00 to 18:00 in America/Regina.
 * Saskatchewan does not observe daylight saving time, so Regina is UTC-6 all year.
 */
export const TZ_OFFSET_MIN = -6 * 60;
export const DAY_START_MIN = 9 * 60;
export const DAY_END_MIN = 18 * 60;
export const BUSINESS_DAY_MIN = DAY_END_MIN - DAY_START_MIN;

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

/** SLA targets in business minutes. */
export const SLA_TARGETS: Record<Priority, { response: number; resolution: number }> = {
  P1: { response: 30, resolution: 4 * 60 },
  P2: { response: 60, resolution: 8 * 60 },
  P3: { response: 4 * 60, resolution: 2 * BUSINESS_DAY_MIN },
  P4: { response: BUSINESS_DAY_MIN, resolution: 5 * BUSINESS_DAY_MIN },
};

/** Midnight (local Regina time) of the day containing t, as epoch ms. */
function localMidnight(t: number): number {
  const local = t + TZ_OFFSET_MIN * MIN;
  return local - (((local % DAY) + DAY) % DAY) - TZ_OFFSET_MIN * MIN;
}

function isWeekday(midnight: number): boolean {
  const dow = new Date(midnight + TZ_OFFSET_MIN * MIN).getUTCDay();
  return dow >= 1 && dow <= 5;
}

/** True when t falls inside business hours. */
export function isBusinessTime(date: Date): boolean {
  const t = date.getTime();
  const mid = localMidnight(t);
  if (!isWeekday(mid)) return false;
  return t >= mid + DAY_START_MIN * MIN && t < mid + DAY_END_MIN * MIN;
}

/** Business minutes elapsed between a and b (0 when b is before a). */
export function businessMinutesBetween(a: Date, b: Date): number {
  const start = a.getTime();
  const end = b.getTime();
  if (end <= start) return 0;
  let total = 0;
  for (let mid = localMidnight(start); mid < end; mid += DAY) {
    if (!isWeekday(mid)) continue;
    const open = Math.max(start, mid + DAY_START_MIN * MIN);
    const close = Math.min(end, mid + DAY_END_MIN * MIN);
    if (close > open) total += (close - open) / MIN;
  }
  return Math.floor(total);
}

/** The instant reached after spending `minutes` business minutes from start. */
export function addBusinessMinutes(start: Date, minutes: number): Date {
  if (minutes <= 0) return new Date(start);
  let remaining = minutes * MIN;
  let cursor = start.getTime();
  for (let guard = 0; guard < 3660; guard++) {
    const mid = localMidnight(cursor);
    if (isWeekday(mid)) {
      const open = Math.max(cursor, mid + DAY_START_MIN * MIN);
      const close = mid + DAY_END_MIN * MIN;
      if (close > open) {
        if (remaining <= close - open) return new Date(open + remaining);
        remaining -= close - open;
      }
    }
    cursor = mid + DAY;
  }
  throw new Error('addBusinessMinutes: range too large');
}

/** The instant `minutes` business minutes before end (used to seed live data). */
export function subtractBusinessMinutes(end: Date, minutes: number): Date {
  if (minutes <= 0) return new Date(end);
  let remaining = minutes * MIN;
  let cursor = end.getTime();
  for (let guard = 0; guard < 3660; guard++) {
    const mid = localMidnight(cursor - 1);
    if (isWeekday(mid)) {
      const open = mid + DAY_START_MIN * MIN;
      const close = Math.min(cursor, mid + DAY_END_MIN * MIN);
      if (close > open) {
        if (remaining <= close - open) return new Date(close - remaining);
        remaining -= close - open;
      }
    }
    cursor = mid;
  }
  throw new Error('subtractBusinessMinutes: range too large');
}

export type SlaState = 'on_track' | 'at_risk' | 'breached' | 'met' | 'missed' | 'paused';

export interface SlaClock {
  kind: 'response' | 'resolution';
  targetMin: number;
  dueAt: Date;
  state: SlaState;
  /** Business minutes left; negative once overdue. */
  remainingMin: number;
}

/** Share of the target left at which a running clock turns "at risk". */
export const AT_RISK_SHARE = 0.25;

type SlaInput = Pick<
  TicketSummary,
  'priority' | 'createdAt' | 'firstResponseAt' | 'resolvedAt' | 'status' | 'slaPausedMinutes' | 'pausedSince'
>;

function running(kind: SlaClock['kind'], targetMin: number, dueAt: Date, now: Date): SlaClock {
  if (now.getTime() >= dueAt.getTime()) {
    return { kind, targetMin, dueAt, state: 'breached', remainingMin: -businessMinutesBetween(dueAt, now) };
  }
  const remainingMin = businessMinutesBetween(now, dueAt);
  const state = remainingMin <= targetMin * AT_RISK_SHARE ? 'at_risk' : 'on_track';
  return { kind, targetMin, dueAt, state, remainingMin };
}

export function responseClock(t: SlaInput, now: Date): SlaClock {
  const targetMin = SLA_TARGETS[t.priority].response;
  const dueAt = addBusinessMinutes(new Date(t.createdAt), targetMin);
  if (t.firstResponseAt) {
    const done = new Date(t.firstResponseAt);
    const ok = done.getTime() <= dueAt.getTime();
    return { kind: 'response', targetMin, dueAt, state: ok ? 'met' : 'missed', remainingMin: businessMinutesBetween(done, dueAt) - businessMinutesBetween(dueAt, done) };
  }
  return running('response', targetMin, dueAt, now);
}

export function resolutionClock(t: SlaInput, now: Date): SlaClock {
  const targetMin = SLA_TARGETS[t.priority].resolution;
  const pausedNow = t.pausedSince ? businessMinutesBetween(new Date(t.pausedSince), now) : 0;
  const dueAt = addBusinessMinutes(new Date(t.createdAt), targetMin + t.slaPausedMinutes + pausedNow);
  if (t.resolvedAt) {
    const done = new Date(t.resolvedAt);
    const ok = done.getTime() <= dueAt.getTime();
    return { kind: 'resolution', targetMin, dueAt, state: ok ? 'met' : 'missed', remainingMin: businessMinutesBetween(done, dueAt) - businessMinutesBetween(dueAt, done) };
  }
  if (t.status === 'waiting') {
    const clock = running('resolution', targetMin, dueAt, now);
    return { ...clock, state: clock.state === 'breached' ? 'breached' : 'paused' };
  }
  return running('resolution', targetMin, dueAt, now);
}

/** The clock that matters most right now: an unanswered response, else resolution. */
export function activeClock(t: SlaInput, now: Date): SlaClock {
  const r = responseClock(t, now);
  if (r.state === 'on_track' || r.state === 'at_risk' || r.state === 'breached') return r;
  return resolutionClock(t, now);
}

const SEVERITY: Record<SlaState, number> = { breached: 0, at_risk: 1, on_track: 2, paused: 3, missed: 4, met: 5 };
export function slaSeverity(state: SlaState): number {
  return SEVERITY[state];
}

/** "2h 05m", "45m", "3d 4h" (business days of 9 hours). */
export function formatBusinessMinutes(total: number): string {
  const m = Math.abs(Math.round(total));
  if (m >= BUSINESS_DAY_MIN * 2) {
    const d = Math.floor(m / BUSINESS_DAY_MIN);
    const h = Math.floor((m % BUSINESS_DAY_MIN) / 60);
    return h ? `${d}d ${h}h` : `${d}d`;
  }
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (!h) return `${rest}m`;
  return `${h}h ${String(rest).padStart(2, '0')}m`;
}

/** Calendar month key (YYYY-MM) in Regina time. */
export function reginaMonth(date: Date): string {
  const local = new Date(date.getTime() + TZ_OFFSET_MIN * MIN);
  return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Calendar date key (YYYY-MM-DD) in Regina time. */
export function reginaDate(date: Date): string {
  const local = new Date(date.getTime() + TZ_OFFSET_MIN * MIN);
  return local.toISOString().slice(0, 10);
}
