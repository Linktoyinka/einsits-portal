import { useId, useMemo } from 'react';
import { Link } from 'react-router';
import { DEVICE_TYPE_LABEL, type DeviceType } from '../../../shared/models';
import { useGetDevicesQuery } from '../../app/api';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { useDirectory } from '../../app/usePeople';
import { IconSearch } from '../../components/icons';
import { useNow } from '../../components/useNow';
import { BackupCell, CheckInCell, PatchCell, WarrantyCell } from './DeviceBits';
import { clearDeviceFilters, filterDevices, initialDeviceFilters, setDeviceFilter, type DeviceFilters } from './deviceFiltersSlice';

function Select<K extends 'type' | 'patch' | 'backup' | 'company'>({ k, label, options }: { k: K; label: string; options: [string, string][] }) {
  const value = useAppSelector((s) => s.deviceFilters[k]);
  const dispatch = useAppDispatch();
  const id = useId();
  return (
    <div className="filter">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => dispatch(setDeviceFilter({ key: k, value: e.target.value as DeviceFilters[K] }))}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function DevicesPage() {
  const { data: devices, isLoading } = useGetDevicesQuery();
  const filters = useAppSelector((s) => s.deviceFilters);
  const dispatch = useAppDispatch();
  const dir = useDirectory();
  const now = useNow();
  const rows = useMemo(() => filterDevices(devices ?? [], filters, now), [devices, filters, now]);
  const needing = useMemo(() => filterDevices(devices ?? [], { ...initialDeviceFilters, attentionOnly: true }, now).length, [devices, now]);
  const changed = JSON.stringify(filters) !== JSON.stringify(initialDeviceFilters);
  const isClientUser = dir.me?.role === 'client_user';

  return (
    <div className="page page-wide">
      <header className="page-head">
        <div>
          <h1>Devices</h1>
          <p className="page-sub">
            {devices ? (
              <>
                {devices.length} devices and licences{dir.isTech ? ' across all clients' : ` at ${dir.companyById.get(dir.me?.companyId ?? '')?.short ?? 'your company'}`}.{' '}
                {needing > 0 && (
                  <button type="button" className="btn-link text-risk" onClick={() => dispatch(setDeviceFilter({ key: 'attentionOnly', value: true }))}>
                    {needing} need attention
                  </button>
                )}
              </>
            ) : (
              ' '
            )}
          </p>
        </div>
      </header>
      {isClientUser && <p className="callout">You can see your company’s devices so you can pick the right one when raising a ticket.</p>}

      <div className="toolbar">
        <div className="search-field" role="search">
          <IconSearch />
          <label htmlFor="device-search" className="sr-only">
            Search devices
          </label>
          <input id="device-search" type="search" placeholder="Search name, model, site or serial" value={filters.q} onChange={(e) => dispatch(setDeviceFilter({ key: 'q', value: e.target.value }))} />
        </div>
        <div className="filters open">
          <Select k="type" label="Type" options={[['all', 'All types'], ...(Object.keys(DEVICE_TYPE_LABEL) as DeviceType[]).map((t) => [t, DEVICE_TYPE_LABEL[t]] as [string, string])]} />
          <Select
            k="patch"
            label="Patches"
            options={[
              ['all', 'Any'],
              ['current', 'Up to date'],
              ['pending', 'Pending'],
              ['overdue', 'Overdue'],
              ['failed', 'Failed'],
            ]}
          />
          <Select
            k="backup"
            label="Backup"
            options={[
              ['all', 'Any'],
              ['ok', 'OK'],
              ['warning', 'Warning'],
              ['failed', 'Failed'],
            ]}
          />
          {dir.isTech && <Select k="company" label="Client" options={[['all', 'All clients'], ...dir.companies.map((c) => [c.id, c.short] as [string, string])]} />}
          <label className="check">
            <input type="checkbox" checked={filters.attentionOnly} onChange={(e) => dispatch(setDeviceFilter({ key: 'attentionOnly', value: e.target.checked }))} />
            Needs attention
          </label>
          {changed && (
            <button type="button" className="btn-link" onClick={() => dispatch(clearDeviceFilters())}>
              Clear
            </button>
          )}
        </div>
      </div>

      <table className="grid devices-grid" aria-busy={isLoading}>
        <caption className="sr-only">Devices, {rows.length} shown</caption>
        <thead>
          <tr>
            <th scope="col">Device</th>
            {dir.isTech && <th scope="col">Client</th>}
            <th scope="col">Assigned to</th>
            <th scope="col">Patches</th>
            <th scope="col">Last check-in</th>
            <th scope="col">Warranty or renewal</th>
            <th scope="col">Backup</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id} className="row">
              <td className="col-device">
                <Link to={`/devices/${d.id}`} className="row-link mono">
                  {d.id}
                </Link>
                <span className="row-meta">
                  {DEVICE_TYPE_LABEL[d.type]} · {d.model}
                  {d.seats && ` · ${d.seats.used} of ${d.seats.total} seats`}
                </span>
                {d.attention.length > 0 && <span className="row-attention">{d.attention.join(' · ')}</span>}
              </td>
              {dir.isTech && <td data-label="Client">{dir.companyById.get(d.companyId)?.short}</td>}
              <td data-label="Assigned to">{d.assignedTo ? dir.name(d.assignedTo) : <span className="muted">{d.site}</span>}</td>
              <td data-label="Patches">
                <PatchCell d={d} />
              </td>
              <td data-label="Last check-in">
                <CheckInCell d={d} now={now} />
              </td>
              <td data-label="Warranty">
                <WarrantyCell d={d} now={now} />
              </td>
              <td data-label="Backup">
                <BackupCell d={d} now={now} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!isLoading && rows.length === 0 && (
        <div className="empty">
          <p>No devices match these filters.</p>
          <button type="button" className="btn" onClick={() => dispatch(clearDeviceFilters())}>
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
