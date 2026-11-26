// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { TicketSummary } from './models.js';
import {
  SLA_TARGETS,
  activeClock,
  addBusinessMinutes,
  businessMinutesBetween,
  formatBusinessMinutes,
  isBusinessTime,
  reginaDate,
  reginaMonth,
  resolutionClock,
  responseClock,
  subtractBusinessMinutes,
} from './sla.js';

// Regina is UTC-6 all year: 09:00 local = 15:00Z, 18:00 local = 00:00Z next day.
const at = (iso: string) => new Date(iso);
const MON_0900 = '2026-11-23T15:00:00Z';
const MON_1700 = '2026-11-23T23:00:00Z';
const FRI_1730 = '2026-11-27T23:30:00Z';

function ticket(over: Partial<TicketSummary> = {}): TicketSummary {
  return {
    id: 1,
    companyId: 'hgm',
    subject: 'Test',
    category: 'Hardware',
    priority: 'P3',
    status: 'open',
    requesterId: 'u',
    createdAt: MON_0900,
    updatedAt: MON_0900,
    slaPausedMinutes: 0,
    escalated: false,
    source: 'portal',
    replyCount: 0,
    ...over,
  };
}

describe('business hours', () => {
  it('knows when the service desk is open', () => {
    expect(isBusinessTime(at(MON_0900))).toBe(true);
    expect(isBusinessTime(at('2026-11-23T14:59:00Z'))).toBe(false);
    expect(isBusinessTime(at('2026-11-24T00:00:00Z'))).toBe(false); // 18:00 Monday
    expect(isBusinessTime(at('2026-11-28T17:00:00Z'))).toBe(false); // Saturday 11:00
  });

  it('counts only business minutes between two instants', () => {
    expect(businessMinutesBetween(at(MON_0900), at(MON_1700))).toBe(480);
    // Monday 17:00 to Tuesday 10:00 = 1h Monday + 1h Tuesday.
    expect(businessMinutesBetween(at(MON_1700), at('2026-11-24T16:00:00Z'))).toBe(120);
    expect(businessMinutesBetween(at(MON_1700), at(MON_0900))).toBe(0);
  });

  it('skips the weekend', () => {
    // Friday 17:30 to Monday 09:30 = 30m + 30m.
    expect(businessMinutesBetween(at(FRI_1730), at('2026-11-30T15:30:00Z'))).toBe(60);
  });

  it('adds business minutes across the evening', () => {
    expect(addBusinessMinutes(at(MON_1700), 90).toISOString()).toBe('2026-11-24T15:30:00.000Z');
  });

  it('adds business minutes across a weekend', () => {
    expect(addBusinessMinutes(at(FRI_1730), 60).toISOString()).toBe('2026-11-30T15:30:00.000Z');
  });

  it('starts the clock at 09:00 when a ticket arrives overnight', () => {
    expect(addBusinessMinutes(at('2026-11-24T08:00:00Z'), 30).toISOString()).toBe('2026-11-24T15:30:00.000Z');
  });

  it('subtracting is the inverse of adding', () => {
    const start = at('2026-11-25T18:17:00Z');
    for (const m of [1, 59, 540, 1333, 2700]) {
      expect(addBusinessMinutes(subtractBusinessMinutes(start, m), m).toISOString()).toBe(start.toISOString());
    }
  });

  it('returns the same instant for zero minutes', () => {
    expect(addBusinessMinutes(at(MON_0900), 0).toISOString()).toBe(at(MON_0900).toISOString());
    expect(subtractBusinessMinutes(at(MON_0900), 0).toISOString()).toBe(at(MON_0900).toISOString());
  });
});

describe('SLA clocks', () => {
  it('uses tighter targets for higher priorities', () => {
    expect(SLA_TARGETS.P1.response).toBeLessThan(SLA_TARGETS.P2.response);
    expect(SLA_TARGETS.P2.resolution).toBeLessThan(SLA_TARGETS.P3.resolution);
    expect(SLA_TARGETS.P4.resolution).toBe(5 * 540);
  });

  it('is on track early in the window', () => {
    const c = responseClock(ticket(), at('2026-11-23T16:00:00Z'));
    expect(c.state).toBe('on_track');
    expect(c.remainingMin).toBe(180);
  });

  it('turns at risk in the last quarter of the target', () => {
    const c = responseClock(ticket(), at('2026-11-23T18:30:00Z'));
    expect(c.state).toBe('at_risk');
    expect(c.remainingMin).toBe(30);
  });

  it('breaches once the due time passes, counting overdue business time', () => {
    const c = responseClock(ticket(), at('2026-11-23T20:15:00Z'));
    expect(c.state).toBe('breached');
    expect(c.remainingMin).toBe(-75);
  });

  it('records a met response once someone replies in time', () => {
    const c = responseClock(ticket({ firstResponseAt: '2026-11-23T16:00:00Z' }), at('2026-11-25T16:00:00Z'));
    expect(c.state).toBe('met');
  });

  it('records a missed response when the reply came late', () => {
    const c = responseClock(ticket({ firstResponseAt: '2026-11-23T20:00:00Z' }), at('2026-11-25T16:00:00Z'));
    expect(c.state).toBe('missed');
    expect(c.remainingMin).toBe(-60);
  });

  it('pauses resolution while waiting on the client and extends the due time', () => {
    const now = at('2026-11-24T16:00:00Z');
    const running = resolutionClock(ticket({ priority: 'P2' }), now);
    const waiting = resolutionClock(ticket({ priority: 'P2', status: 'waiting', pausedSince: '2026-11-23T17:00:00Z' }), now);
    expect(waiting.state).toBe('paused');
    expect(running.state).toBe('breached');
    expect(waiting.dueAt.getTime()).toBeGreaterThan(running.dueAt.getTime());
  });

  it('adds accumulated paused minutes to the resolution target', () => {
    const base = resolutionClock(ticket(), at(MON_0900));
    const paused = resolutionClock(ticket({ slaPausedMinutes: 120 }), at(MON_0900));
    expect(businessMinutesBetween(base.dueAt, paused.dueAt)).toBe(120);
  });

  it('marks a resolved ticket met or missed', () => {
    expect(resolutionClock(ticket({ priority: 'P1', resolvedAt: '2026-11-23T18:00:00Z' }), at(FRI_1730)).state).toBe('met');
    expect(resolutionClock(ticket({ priority: 'P1', resolvedAt: '2026-11-23T20:00:00Z' }), at(FRI_1730)).state).toBe('missed');
  });

  it('shows the response clock until a technician replies, then the resolution clock', () => {
    expect(activeClock(ticket(), at('2026-11-23T16:00:00Z')).kind).toBe('response');
    expect(activeClock(ticket({ firstResponseAt: '2026-11-23T15:20:00Z' }), at('2026-11-23T16:00:00Z')).kind).toBe('resolution');
  });
});

describe('formatting', () => {
  it('formats business durations compactly', () => {
    expect(formatBusinessMinutes(45)).toBe('45m');
    expect(formatBusinessMinutes(125)).toBe('2h 05m');
    expect(formatBusinessMinutes(-75)).toBe('1h 15m');
    expect(formatBusinessMinutes(540 * 3 + 120)).toBe('3d 2h');
    expect(formatBusinessMinutes(1080)).toBe('2d');
  });

  it('buckets dates in Regina time, not UTC', () => {
    // 2026-12-01 03:00Z is still 30 November in Saskatchewan.
    expect(reginaDate(at('2026-12-01T03:00:00Z'))).toBe('2026-11-30');
    expect(reginaMonth(at('2026-12-01T03:00:00Z'))).toBe('2026-11');
  });
});
