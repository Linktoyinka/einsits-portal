import { useId, useState } from 'react';
import { Link } from 'react-router';
import { PRIORITIES, PRIORITY_LABEL } from '../../../shared/models';
import { activeClock } from '../../../shared/sla';
import { useGetDashboardQuery } from '../../app/api';
import { useDirectory } from '../../app/usePeople';
import { PriorityMark, SlaTimer } from '../../components/TicketBits';
import { useNow } from '../../components/useNow';
import { DailyChart } from './DailyChart';

const TARGET = { response: 95, resolution: 90 };

function pct(met: number, missed: number): number | undefined {
  const total = met + missed;
  return total ? Math.round((met / total) * 1000) / 10 : undefined;
}

function Compliance({ label, met, missed, target }: { label: string; met: number; missed: number; target: number }) {
  const p = pct(met, missed);
  const ok = p === undefined || p >= target;
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <span className={ok ? 'kpi-value' : 'kpi-value kpi-below'}>{p === undefined ? 'No data' : `${p.toFixed(1)}%`}</span>
      <span className="kpi-note">
        {met} of {met + missed} within target · goal {target}%
      </span>
    </div>
  );
}

const monthFmt = new Intl.DateTimeFormat('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export default function DashboardPage() {
  const dir = useDirectory();
  const [company, setCompany] = useState('');
  const { data, isLoading, isFetching } = useGetDashboardQuery(dir.isTech ? company || undefined : undefined);
  const now = useNow();
  const selectId = useId();
  const scopeName = dir.isTech ? (company ? dir.companyById.get(company)?.short : 'All clients') : dir.companyById.get(dir.me?.companyId ?? '')?.short;

  const openTotal = data ? PRIORITIES.reduce((s, p) => s + data.openByPriority[p], 0) : 0;
  const maxPrio = data ? Math.max(1, ...PRIORITIES.map((p) => data.openByPriority[p])) : 1;
  const maxAge = data ? Math.max(1, ...data.ageing.map((a) => a.count)) : 1;

  return (
    <div className="page page-wide">
      <header className="page-head">
        <div>
          <h1>Service dashboard</h1>
          <p className="page-sub">
            {data ? monthFmt.format(new Date(data.month + '-15T12:00:00Z')) : ' '} · {scopeName}
          </p>
        </div>
        {dir.isTech && (
          <div className="filter">
            <label htmlFor={selectId}>Client</label>
            <select id={selectId} value={company} onChange={(e) => setCompany(e.target.value)}>
              <option value="">All clients</option>
              {dir.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.short}
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      {isLoading || !data ? (
        <div className="page-loading" aria-busy="true" />
      ) : (
        <div className={isFetching ? 'dash is-fetching' : 'dash'}>
          <section className="dash-focus" aria-labelledby="sla-month">
            <h2 id="sla-month" className="sr-only">
              SLA compliance this month
            </h2>
            <div className="kpis">
              <Compliance label="First response this month" met={data.response.met} missed={data.response.missed} target={TARGET.response} />
              <Compliance label="Resolution this month" met={data.resolution.met} missed={data.resolution.missed} target={TARGET.resolution} />
              <div className="kpi">
                <span className="kpi-label">Open now</span>
                <span className="kpi-value">{openTotal}</span>
                <span className="kpi-note">{data.atRisk.length} at risk or past SLA</span>
              </div>
            </div>
            <DailyChart days={data.daily} />
          </section>

          <div className="dash-cols">
            <section aria-labelledby="open-prio">
              <h2 id="open-prio">Open tickets</h2>
              <table className="bars">
                <caption className="sr-only">Open tickets by priority</caption>
                <tbody>
                  {PRIORITIES.map((p) => (
                    <tr key={p}>
                      <th scope="row">
                        <PriorityMark priority={p} /> <span className="muted">{PRIORITY_LABEL[p]}</span>
                      </th>
                      <td>
                        <span className={`hbar hbar-${p}`} style={{ width: `${(data.openByPriority[p] / maxPrio) * 100}%` }} />
                      </td>
                      <td className="num">{data.openByPriority[p]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3>Age of open tickets</h3>
              <table className="bars">
                <caption className="sr-only">Open tickets by age</caption>
                <tbody>
                  {data.ageing.map((a) => (
                    <tr key={a.label}>
                      <th scope="row">{a.label}</th>
                      <td>
                        <span className="hbar" style={{ width: `${(a.count / maxAge) * 100}%` }} />
                      </td>
                      <td className="num">{a.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section aria-labelledby="watch">
              <h2 id="watch">Watch list</h2>
              <h3>Tickets at risk</h3>
              {data.atRisk.length === 0 ? (
                <p className="muted">Every open ticket is inside its SLA.</p>
              ) : (
                <ul className="watch">
                  {data.atRisk.map((t) => (
                    <li key={t.id}>
                      <Link to={`/tickets/${t.id}`}>{t.subject}</Link>
                      <span className="watch-meta">
                        #{t.id}
                        {dir.isTech && ` · ${dir.companyById.get(t.companyId)?.short}`} · <SlaTimer clock={activeClock(t, now)} showKind />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <h3>Devices needing attention</h3>
              {data.attention.length === 0 ? (
                <p className="muted">All devices are healthy.</p>
              ) : (
                <ul className="watch">
                  {data.attention.slice(0, 8).map(({ device, reasons }) => (
                    <li key={device.id}>
                      <Link to={`/devices/${device.id}`} className="mono">
                        {device.id}
                      </Link>
                      <span className="watch-meta tone-warn-text">{reasons.join(' · ')}</span>
                    </li>
                  ))}
                  {data.attention.length > 8 && (
                    <li>
                      <Link to="/devices">{data.attention.length - 8} more in Devices</Link>
                    </li>
                  )}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
