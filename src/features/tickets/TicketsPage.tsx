import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CATEGORIES, PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from '../../../shared/models';
import { useGetTicketsQuery } from '../../app/api';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { useDirectory } from '../../app/usePeople';
import { relativeTime } from '../../components/format';
import { IconPlus, IconSearch } from '../../components/icons';
import { PriorityMark, SlaTimer, StatusText } from '../../components/TicketBits';
import { useNow } from '../../components/useNow';
import { countTickets, selectFilteredTickets } from './filterTickets';
import { activeFilterCount, clearFilters, setFilter, setSearch, type TicketFilters } from './filtersSlice';

function FilterSelect<K extends keyof TicketFilters>({ k, label, options }: { k: K; label: string; options: [string, string][] }) {
  const value = useAppSelector((s) => s.ticketFilters[k]);
  const dispatch = useAppDispatch();
  const id = useId();
  return (
    <div className="filter">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={String(value)} onChange={(e) => dispatch(setFilter({ key: k, value: e.target.value as TicketFilters[K] }))}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function TicketsPage() {
  const { data: tickets, isLoading, isError, refetch } = useGetTicketsQuery();
  const filters = useAppSelector((s) => s.ticketFilters);
  const dispatch = useAppDispatch();
  const now = useNow();
  const dir = useDirectory();
  const [showFilters, setShowFilters] = useState(false);
  const rows = selectFilteredTickets(tickets, filters, now, dir.me?.id);
  const counts = useMemo(() => countTickets(tickets ?? [], now), [tickets, now]);
  const nFilters = activeFilterCount(filters);
  const clientView = !dir.isTech;

  const assigneeOptions: [string, string][] = [
    ['all', 'Anyone'],
    ...(dir.isTech ? ([['me', 'Assigned to me']] as [string, string][]) : []),
    ['unassigned', 'Unassigned'],
    ...dir.technicians.map((t) => [t.id, t.name] as [string, string]),
  ];

  return (
    <div className="page page-wide">
      <header className="page-head">
        <div>
          <h1>Tickets</h1>
          <p className="page-sub" aria-live="polite">
            {tickets ? (
              <>
                {counts.open} open
                {counts.breached > 0 && (
                  <>
                    , <span className="text-breached">{counts.breached} past SLA</span>
                  </>
                )}
                {counts.atRisk > 0 && (
                  <>
                    , <span className="text-risk">{counts.atRisk} at risk</span>
                  </>
                )}
                {dir.isTech && counts.unassigned > 0 && <>, {counts.unassigned} unassigned</>}
              </>
            ) : (
              ' '
            )}
          </p>
        </div>
        <Link to="/tickets/new" className="btn btn-primary">
          <IconPlus /> New ticket
        </Link>
      </header>

      <div className="toolbar">
        <div className="search-field" role="search">
          <IconSearch />
          <label htmlFor="ticket-search" className="sr-only">
            Search tickets
          </label>
          <input id="ticket-search" type="search" placeholder="Search subject, number or device" value={filters.q} onChange={(e) => dispatch(setSearch(e.target.value))} />
        </div>
        <button type="button" className="btn filters-toggle" aria-expanded={showFilters} aria-controls="ticket-filters" onClick={() => setShowFilters((v) => !v)}>
          Filters{nFilters > 0 ? ` (${nFilters})` : ''}
        </button>
        <div id="ticket-filters" className={showFilters ? 'filters open' : 'filters'}>
          <FilterSelect k="status" label="Status" options={[['active', 'All open'], ['all', 'Any status'], ...STATUSES.map((s) => [s, clientView && s === 'waiting' ? 'Waiting on you' : STATUS_LABEL[s]] as [string, string])]} />
          <FilterSelect k="priority" label="Priority" options={[['all', 'Any'], ...PRIORITIES.map((p) => [p, `${p} ${PRIORITY_LABEL[p]}`] as [string, string])]} />
          <FilterSelect k="category" label="Category" options={[['all', 'Any'], ...CATEGORIES.map((c) => [c, c] as [string, string])]} />
          <FilterSelect k="assignee" label="Assignee" options={assigneeOptions} />
          {dir.isTech && <FilterSelect k="company" label="Client" options={[['all', 'All clients'], ...dir.companies.map((c) => [c.id, c.short] as [string, string])]} />}
          <FilterSelect
            k="sort"
            label="Sort"
            options={[
              ['sla', 'SLA due first'],
              ['priority', 'Priority'],
              ['updated', 'Recently updated'],
              ['created', 'Newest'],
            ]}
          />
          {nFilters > 0 && (
            <button type="button" className="btn-link" onClick={() => dispatch(clearFilters())}>
              Clear filters
            </button>
          )}
        </div>
      </div>

      {isError && (
        <p role="alert" className="callout">
          Tickets did not load. <button className="btn-link" onClick={() => refetch()}>Try again</button>
        </p>
      )}

      <table className="grid tickets-grid" aria-busy={isLoading}>
        <caption className="sr-only">Tickets, {rows.length} shown</caption>
        <thead>
          <tr>
            <th scope="col" className="col-prio">
              <span className="sr-only">Priority</span>
            </th>
            <th scope="col">Ticket</th>
            <th scope="col" className="col-status">
              Status
            </th>
            <th scope="col" className="col-assignee">
              Assignee
            </th>
            <th scope="col" className="col-sla">
              SLA
            </th>
            <th scope="col" className="col-updated">
              Updated
            </th>
          </tr>
        </thead>
        <tbody>
          {isLoading &&
            Array.from({ length: 8 }, (_, i) => (
              <tr key={i} className="row-skeleton" aria-hidden="true">
                <td colSpan={6}>
                  <span className="skeleton" />
                </td>
              </tr>
            ))}
          {rows.map((t) => (
            <tr key={t.id} className={`row sla-row-${t.sla.state}`}>
              <td className="col-prio">
                <PriorityMark priority={t.priority} />
              </td>
              <td className="col-ticket">
                <Link to={`/tickets/${t.id}`} className="row-link">
                  {t.subject}
                </Link>
                <span className="row-meta">
                  #{t.id}
                  {dir.isTech && <> · {dir.companyById.get(t.companyId)?.short}</>}
                  {t.deviceId && <> · {t.deviceId}</>}
                  {t.escalated && <span className="tag-escalated"> · Escalated</span>}
                </span>
              </td>
              <td className="col-status">
                <StatusText status={t.status} clientView={clientView} />
              </td>
              <td className="col-assignee">{t.assigneeId ? dir.name(t.assigneeId) : <span className="muted">Unassigned</span>}</td>
              <td className="col-sla">
                <SlaTimer clock={t.sla} />
              </td>
              <td className="col-updated">
                <time dateTime={t.updatedAt}>{relativeTime(t.updatedAt, now)}</time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!isLoading && rows.length === 0 && (
        <div className="empty">
          <p>No tickets match these filters.</p>
          {nFilters > 0 || filters.q ? (
            <button
              type="button"
              className="btn"
              onClick={() => {
                dispatch(clearFilters());
                dispatch(setSearch(''));
              }}
            >
              Clear filters and search
            </button>
          ) : (
            <Link to="/tickets/new" className="btn">
              Raise your first ticket
            </Link>
          )}
        </div>
      )}
      <p className="grid-foot muted">
        SLA timers count business hours only: Monday to Friday, 9:00 to 18:00 Saskatchewan time.
      </p>
    </div>
  );
}
