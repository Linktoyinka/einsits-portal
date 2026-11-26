import type { Device } from './models.js';

const DAY = 24 * 60 * 60 * 1000;

/** Plain-language reasons a device needs attention; empty when healthy. */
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
