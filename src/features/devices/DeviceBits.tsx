import type { Device } from '../../../shared/models';
import { daysUntil, formatDate, relativeTime } from '../../components/format';

export function PatchCell({ d }: { d: Device }) {
  switch (d.patchStatus) {
    case 'current':
      return <span className="tone-ok">Up to date</span>;
    case 'pending':
      return <span>{d.pendingPatches} pending</span>;
    case 'overdue':
      return <span className="tone-bad">{d.pendingPatches} overdue</span>;
    case 'failed':
      return <span className="tone-bad">Install failed</span>;
    default:
      return (
        <span className="muted" aria-label="Not applicable">
          –
        </span>
      );
  }
}

export function BackupCell({ d, now }: { d: Device; now: Date }) {
  const when = d.lastBackupAt ? relativeTime(d.lastBackupAt, now) : '';
  switch (d.backup) {
    case 'ok':
      return <span>OK{when && <span className="muted"> · {when}</span>}</span>;
    case 'warning':
      return <span className="tone-warn">Warning{when && <span> · {when}</span>}</span>;
    case 'failed':
      return <span className="tone-bad">Failed{when && <span> · last good {when}</span>}</span>;
    default:
      return (
        <span className="muted" aria-label="Not applicable">
          –
        </span>
      );
  }
}

export function CheckInCell({ d, now }: { d: Device; now: Date }) {
  const stale = d.type !== 'licence' && now.getTime() - new Date(d.lastCheckIn).getTime() > 24 * 3600 * 1000;
  if (d.type === 'licence') return <span className="muted">Synced {relativeTime(d.lastCheckIn, now)}</span>;
  return (
    <time dateTime={d.lastCheckIn} className={stale ? 'tone-bad' : undefined}>
      {stale ? 'Offline since ' : ''}
      {relativeTime(d.lastCheckIn, now)}
    </time>
  );
}

export function WarrantyCell({ d, now }: { d: Device; now: Date }) {
  const days = daysUntil(d.warrantyEnd, now);
  const cls = days < 0 ? 'tone-bad' : days <= 30 ? 'tone-warn' : undefined;
  const label = d.type === 'licence' ? (days < 0 ? 'Lapsed' : 'Renews') : days < 0 ? 'Expired' : '';
  return (
    <span className={cls}>
      {label && `${label} `}
      {formatDate(d.warrantyEnd)}
      {days >= 0 && days <= 30 && <span> ({days} d)</span>}
    </span>
  );
}
