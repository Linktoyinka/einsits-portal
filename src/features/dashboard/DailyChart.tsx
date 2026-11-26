import { useEffect, useRef, useState } from 'react';

interface Day {
  date: string;
  opened: number;
  resolved: number;
}

const H = 210;
const PAD = { top: 12, right: 8, bottom: 24, left: 26 };
const dayFmt = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const label = (ymd: string) => dayFmt.format(new Date(ymd + 'T12:00:00Z'));

/** Hand-drawn grouped bars: tickets opened and resolved per day. A table carries the same data for screen readers. */
export function DailyChart({ days }: { days: Day[] }) {
  const [hover, setHover] = useState<number>();
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const max = Math.max(4, ...days.map((d) => Math.max(d.opened, d.resolved)));
  const step = max <= 6 ? 2 : max <= 12 ? 4 : 5;
  const top = Math.ceil(max / step) * step;
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / days.length;
  const bar = Math.max(2, slot * 0.32);
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const h = hover !== undefined ? days[hover] : undefined;

  return (
    <figure className="chart">
      <figcaption className="chart-head">
        <span className="chart-title">Tickets opened and resolved, last 30 days</span>
        <span className="legend" aria-hidden="true">
          <span className="key key-opened" /> Opened <span className="key key-resolved" /> Resolved
        </span>
        <span className="chart-readout" aria-hidden="true">
          {h ? `${label(h.date)}: ${h.opened} opened, ${h.resolved} resolved` : ' '}
        </span>
      </figcaption>
      <div ref={ref} className="chart-box">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="chart-svg" aria-hidden="true" onMouseLeave={() => setHover(undefined)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis' : 'gridline'} />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="tick">
              {t}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          const x = PAD.left + i * slot + slot / 2;
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)}>
              <rect x={PAD.left + i * slot} y={PAD.top} width={slot} height={innerH} className={hover === i ? 'hover-band on' : 'hover-band'} />
              {d.opened > 0 && <rect x={x - bar - 0.5} y={y(d.opened)} width={bar} height={y(0) - y(d.opened)} rx="1.5" className="bar-opened" />}
              {d.resolved > 0 && <rect x={x + 0.5} y={y(d.resolved)} width={bar} height={y(0) - y(d.resolved)} rx="1.5" className="bar-resolved" />}
              {(i === days.length - 1 ? true : W < 520 ? i % 10 === 2 && i < days.length - 4 : i % 7 === 2 && i < days.length - 3) && (
                <text x={i === days.length - 1 ? W - PAD.right : x} y={H - 6} textAnchor={i === days.length - 1 ? 'end' : 'middle'} className="tick">
                  {i === days.length - 1 ? 'Today' : label(d.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      </div>
      <table className="sr-only">
        <caption>Tickets opened and resolved per day</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Opened</th>
            <th scope="col">Resolved</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date}>
              <th scope="row">{label(d.date)}</th>
              <td>{d.opened}</td>
              <td>{d.resolved}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
