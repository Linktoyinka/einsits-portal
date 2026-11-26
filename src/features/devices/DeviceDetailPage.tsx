import { Link, useParams } from 'react-router';
import { DEVICE_TYPE_LABEL } from '../../../shared/models';
import { deviceAttention } from '../../../shared/devices';
import { activeClock } from '../../../shared/sla';
import { errorMessage, useGetDeviceQuery, useGetTicketsQuery } from '../../app/api';
import { useDirectory } from '../../app/usePeople';
import { formatFull, relativeTime } from '../../components/format';
import { IconBack, IconPlus } from '../../components/icons';
import { PriorityMark, SlaTimer, StatusText } from '../../components/TicketBits';
import { useNow } from '../../components/useNow';
import { BackupCell, CheckInCell, PatchCell, WarrantyCell } from './DeviceBits';

export default function DeviceDetailPage() {
  const { id = '' } = useParams();
  const { data: d, isLoading, error } = useGetDeviceQuery(id);
  const { data: tickets } = useGetTicketsQuery({ deviceId: id }, { skip: !d });
  const dir = useDirectory();
  const now = useNow();

  if (isLoading) return <div className="page page-loading" aria-busy="true" />;
  if (error || !d) {
    return (
      <div className="page page-narrow">
        <h1>Device not available</h1>
        <p>{errorMessage(error, 'This device is not in the inventory.')}</p>
        <Link to="/devices">Back to devices</Link>
      </div>
    );
  }
  const attention = deviceAttention(d, now);
  const company = dir.companyById.get(d.companyId);

  return (
    <div className="page page-wide">
      <Link to="/devices" className="back">
        <IconBack /> Devices
      </Link>
      <header className="page-head">
        <div>
          <h1 className="mono">{d.id}</h1>
          <p className="page-sub">
            {DEVICE_TYPE_LABEL[d.type]} · {d.model} · {d.site}
            {dir.isTech && company && ` · ${company.short}`}
          </p>
        </div>
        <Link to="/tickets/new" className="btn">
          <IconPlus /> New ticket
        </Link>
      </header>

      {attention.length > 0 && (
        <p className="callout callout-warn">
          <strong>Needs attention:</strong> {attention.join(', ')}.
        </p>
      )}

      <div className="device-layout">
        <section aria-labelledby="dev-health">
          <h2 id="dev-health">Health</h2>
          <dl className="props props-wide">
            <dt>Patches</dt>
            <dd>
              <PatchCell d={d} />
            </dd>
            <dt>Last check-in</dt>
            <dd>
              <CheckInCell d={d} now={now} /> <span className="muted">({formatFull(d.lastCheckIn)})</span>
            </dd>
            <dt>Backup</dt>
            <dd>
              <BackupCell d={d} now={now} />
            </dd>
            <dt>{d.type === 'licence' ? 'Renewal' : 'Warranty ends'}</dt>
            <dd>
              <WarrantyCell d={d} now={now} />
            </dd>
            {d.seats && (
              <>
                <dt>Seats</dt>
                <dd>
                  {d.seats.used} of {d.seats.total} assigned
                </dd>
              </>
            )}
          </dl>
        </section>
        <section aria-labelledby="dev-about">
          <h2 id="dev-about">About</h2>
          <dl className="props props-wide">
            <dt>{d.type === 'licence' ? 'Term' : 'Operating system'}</dt>
            <dd>{d.os}</dd>
            <dt>Assigned to</dt>
            <dd>{d.assignedTo ? dir.name(d.assignedTo) : 'Shared'}</dd>
            <dt>Serial</dt>
            <dd className="mono">{d.serial}</dd>
            {d.ip && (
              <>
                <dt>IP address</dt>
                <dd className="mono">{d.ip}</dd>
              </>
            )}
          </dl>
        </section>
      </div>

      <section aria-labelledby="dev-tickets" className="device-tickets">
        <h2 id="dev-tickets">Tickets for this device</h2>
        {tickets && tickets.length === 0 && <p className="muted">No tickets have been raised against this device.</p>}
        {tickets && tickets.length > 0 && (
          <ul className="mini-list">
            {tickets.map((t) => (
              <li key={t.id}>
                <PriorityMark priority={t.priority} />
                <Link to={`/tickets/${t.id}`}>{t.subject}</Link>
                <span className="muted">#{t.id}</span>
                <StatusText status={t.status} clientView={!dir.isTech} />
                <SlaTimer clock={activeClock(t, now)} />
                <span className="muted">{relativeTime(t.updatedAt, now)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
