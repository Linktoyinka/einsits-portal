import { PRIORITY_LABEL, STATUS_LABEL, type Priority, type TicketStatus } from '../../shared/models';
import type { SlaClock } from '../../shared/sla';
import { slaText } from './slaText';
import { formatFull } from './format';
import { IconAlert, IconCheck, IconClock, IconPause } from './icons';

/** Linear-style status glyph: empty, dashed, half, clock-ish, filled. */
export function StatusGlyph({ status }: { status: TicketStatus }) {
  const common = { width: 14, height: 14, viewBox: '0 0 14 14', 'aria-hidden': true, focusable: false } as const;
  switch (status) {
    case 'new':
      return (
        <svg {...common} className="glyph glyph-new">
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 2" />
        </svg>
      );
    case 'open':
      return (
        <svg {...common} className="glyph glyph-open">
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'in_progress':
      return (
        <svg {...common} className="glyph glyph-progress">
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 3.5a3.5 3.5 0 0 1 0 7z" fill="currentColor" />
        </svg>
      );
    case 'waiting':
      return (
        <svg {...common} className="glyph glyph-waiting">
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5.5 5v4M8.5 5v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg {...common} className="glyph glyph-done">
          <circle cx="7" cy="7" r="6" fill="currentColor" />
          <path d="m4.5 7.2 1.8 1.8 3.4-3.7" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function StatusText({ status, clientView }: { status: TicketStatus; clientView?: boolean }) {
  const label = clientView && status === 'waiting' ? 'Waiting on you' : STATUS_LABEL[status];
  return (
    <span className={`status status-${status}`}>
      <StatusGlyph status={status} />
      {label}
    </span>
  );
}

/** Signal-bar priority mark with the code beside it; colour is never the only cue. */
export function PriorityMark({ priority, showLabel }: { priority: Priority; showLabel?: boolean }) {
  const level = 5 - Number(priority.slice(1)); // P2: 3 bars, P3: 2, P4: 1
  return (
    <span className={`prio prio-${priority}`} title={`${priority} ${PRIORITY_LABEL[priority]}`}>
      {priority === 'P1' ? (
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
          <rect x="1" y="1" width="12" height="12" rx="2.5" fill="currentColor" />
          <path d="M7 3.8v4.2M7 10.1v.1" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
          {[0, 1, 2].map((i) => (
            <rect key={i} x={1.5 + i * 4} y={9 - i * 3} width="3" height={4 + i * 3} rx="0.8" fill="currentColor" opacity={i < level ? 1 : 0.22} />
          ))}
        </svg>
      )}
      <span className="prio-code">{priority}</span>
      {showLabel && <span className="prio-label">{PRIORITY_LABEL[priority]}</span>}
    </span>
  );
}

const SLA_WORDS = {
  response: 'Response',
  resolution: 'Resolution',
};

export function SlaTimer({ clock, showKind }: { clock: SlaClock; showKind?: boolean }) {
  const Icon = clock.state === 'breached' || clock.state === 'missed' ? IconAlert : clock.state === 'paused' ? IconPause : clock.state === 'met' ? IconCheck : IconClock;
  const label = `${SLA_WORDS[clock.kind]} ${clock.state === 'on_track' ? 'on track' : clock.state.replace('_', ' ')}: ${slaText(clock)}, due ${formatFull(clock.dueAt)}`;
  return (
    <span className={`sla sla-${clock.state}`} title={label} aria-label={label} role="img">
      <Icon width={14} height={14} />
      <span aria-hidden="true">
        {showKind && <span className="sla-kind">{SLA_WORDS[clock.kind]} </span>}
        {slaText(clock)}
      </span>
    </span>
  );
}
