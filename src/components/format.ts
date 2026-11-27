const TZ = 'America/Regina';

/** Intl formatters are costly to build, so each is created on first use. */
function lazyFormat(options: Intl.DateTimeFormatOptions) {
  let fmt: Intl.DateTimeFormat | undefined;
  return { format: (d: Date) => (fmt ??= new Intl.DateTimeFormat('en-CA', options)).format(d) };
}

const timeFmt = lazyFormat({ timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const dayFmt = lazyFormat({ timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' });
const dateFmt = lazyFormat({ timeZone: TZ, month: 'short', day: 'numeric' });
const fullFmt = lazyFormat({ timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const longDate = lazyFormat({ timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' });

/** "just now", "12 min ago", "3 h ago", "Tue 10:42 a.m.", "Oct 14". */
export function relativeTime(iso: string, now: Date): string {
  const d = new Date(iso);
  const diff = now.getTime() - d.getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 12) return `${h} h ago`;
  if (diff < 6 * 24 * 3600 * 1000) return dayFmt.format(d);
  return dateFmt.format(d);
}

export const formatTime = (iso: string | Date) => timeFmt.format(new Date(iso));
export const formatFull = (iso: string | Date) => fullFmt.format(new Date(iso));
/** Plain calendar dates (YYYY-MM-DD), shown without shifting the day. */
export const formatDate = (ymd: string) => longDate.format(new Date(ymd + 'T12:00:00Z'));

export function daysUntil(ymd: string, now: Date): number {
  return Math.ceil((new Date(ymd + 'T23:59:59-06:00').getTime() - now.getTime()) / (24 * 3600 * 1000));
}

export function initials(name: string): string {
  return name
    .replace(/^Dr\. /, '')
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export const money = (n: number) => `$${n.toFixed(2)}`;
