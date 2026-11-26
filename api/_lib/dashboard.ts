import type { DashboardData, Device, Priority, TicketSummary } from '../../shared/models.js';
import { OPEN_STATUSES } from '../../shared/models.js';
import { reginaDate, reginaMonth, resolutionClock, responseClock } from '../../shared/sla.js';

const DAY = 24 * 60 * 60 * 1000;

export function deviceAttention(device: Device, now: Date): string[] {
  const reasons: string[] = [];
  if (device.patchStatus === 'failed') reasons.push('Patch install failed');
  if (device.patchStatus === 'overdue') reasons.push(`${device.pendingPatches} overdue update${device.pendingPatches === 1 ? '' : 's'}`);
  if (device.backup === 'failed') reasons.push('Backup failed');
  if (device.backup === 'warning') reasons.push('Backup warning');
  if (device.type !== 'licence' && now.getTime() - new Date(device.lastCheckIn).getTime() > DAY) reasons.push('Offline more than a day');
  const warrantyLeft = new Date(device.warrantyEnd + 'T23:59:59-06:00').getTime() - now.getTime();
  if (warrantyLeft < 0) reasons.push(device.type === 'licence' ? 'Subscription lapsed' : 'Warranty expired');
  else if (warrantyLeft < 30 * DAY) reasons.push(device.type === 'licence' ? 'Renews within 30 days' : 'Warranty ends within 30 days');
  if (device.seats && device.seats.used >= device.seats.total) reasons.push('No spare licences');
  return reasons;
}

export function buildDashboard(tickets: TicketSummary[], devices: Device[], now: Date, companyId?: string): DashboardData {
  const month = reginaMonth(now);
  const response = { met: 0, missed: 0 };
  const resolution = { met: 0, missed: 0 };
  const openByPriority: Record<Priority, number> = { P1: 0, P2: 0, P3: 0, P4: 0 };
  const ageingBuckets = [
    { label: 'Under 1 day', max: 1, count: 0 },
    { label: '1 to 3 days', max: 3, count: 0 },
    { label: '3 to 7 days', max: 7, count: 0 },
    { label: 'Over 7 days', max: Infinity, count: 0 },
  ];
  const daily = new Map<string, { opened: number; resolved: number }>();
  for (let i = 29; i >= 0; i--) daily.set(reginaDate(new Date(now.getTime() - i * DAY)), { opened: 0, resolved: 0 });

  const atRisk: TicketSummary[] = [];
  for (const t of tickets) {
    if (reginaMonth(new Date(t.createdAt)) === month) {
      const r = responseClock(t, now);
      if (r.state === 'met') response.met++;
      else if (r.state === 'missed' || r.state === 'breached') response.missed++;
      const s = resolutionClock(t, now);
      if (s.state === 'met') resolution.met++;
      else if (s.state === 'missed' || s.state === 'breached') resolution.missed++;
    }
    const opened = daily.get(reginaDate(new Date(t.createdAt)));
    if (opened) opened.opened++;
    if (t.resolvedAt) {
      const resolvedDay = daily.get(reginaDate(new Date(t.resolvedAt)));
      if (resolvedDay) resolvedDay.resolved++;
    }
    if (OPEN_STATUSES.includes(t.status)) {
      openByPriority[t.priority]++;
      const ageDays = (now.getTime() - new Date(t.createdAt).getTime()) / DAY;
      const bucket = ageingBuckets.find((b) => ageDays < b.max);
      if (bucket) bucket.count++;
      const r = responseClock(t, now);
      const s = resolutionClock(t, now);
      if ([r.state, s.state].some((st) => st === 'at_risk' || st === 'breached')) atRisk.push(t);
    }
  }

  const attention = devices
    .map((device) => ({ device, reasons: deviceAttention(device, now) }))
    .filter((d) => d.reasons.length > 0)
    .sort((a, b) => b.reasons.length - a.reasons.length || a.device.id.localeCompare(b.device.id));

  return {
    companyId,
    month,
    response,
    resolution,
    openByPriority,
    ageing: ageingBuckets.map(({ label, count }) => ({ label, count })),
    daily: [...daily.entries()].map(([date, v]) => ({ date, ...v })),
    attention,
    atRisk,
  };
}
