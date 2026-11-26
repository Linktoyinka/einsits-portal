import { formatBusinessMinutes, type SlaClock } from '../../shared/sla';

export function slaText(c: SlaClock): string {
  switch (c.state) {
    case 'breached':
      return `${formatBusinessMinutes(c.remainingMin)} over`;
    case 'paused':
      return 'Paused';
    case 'met':
      return 'Met';
    case 'missed':
      return 'Missed';
    default:
      return `${formatBusinessMinutes(c.remainingMin)} left`;
  }
}
