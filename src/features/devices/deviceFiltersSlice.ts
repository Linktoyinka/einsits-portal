import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { BackupStatus, Device, DeviceType, PatchStatus } from '../../../shared/models';
import { deviceAttention } from '../../../shared/devices';

export interface DeviceFilters {
  q: string;
  type: DeviceType | 'all';
  patch: PatchStatus | 'all';
  backup: BackupStatus | 'all';
  company: string | 'all';
  attentionOnly: boolean;
}

export const initialDeviceFilters: DeviceFilters = { q: '', type: 'all', patch: 'all', backup: 'all', company: 'all', attentionOnly: false };

const slice = createSlice({
  name: 'deviceFilters',
  initialState: initialDeviceFilters,
  reducers: {
    setDeviceFilter<K extends keyof DeviceFilters>(state: DeviceFilters, action: PayloadAction<{ key: K; value: DeviceFilters[K] }>) {
      state[action.payload.key] = action.payload.value;
    },
    clearDeviceFilters() {
      return initialDeviceFilters;
    },
  },
});

export const { setDeviceFilter, clearDeviceFilters } = slice.actions;
export default slice.reducer;

export interface DeviceRow extends Device {
  attention: string[];
}

const TYPE_ORDER: Record<DeviceType, number> = { server: 0, firewall: 1, workstation: 2, laptop: 3, printer: 4, licence: 5 };

export function filterDevices(devices: readonly Device[], f: DeviceFilters, now: Date): DeviceRow[] {
  const q = f.q.trim().toLowerCase();
  return devices
    .map((d) => ({ ...d, attention: deviceAttention(d, now) }))
    .filter(
      (d) =>
        (f.type === 'all' || d.type === f.type) &&
        (f.patch === 'all' || d.patchStatus === f.patch) &&
        (f.backup === 'all' || d.backup === f.backup) &&
        (f.company === 'all' || d.companyId === f.company) &&
        (!f.attentionOnly || d.attention.length > 0) &&
        (!q || `${d.id} ${d.model} ${d.os} ${d.site} ${d.serial}`.toLowerCase().includes(q)),
    )
    .sort((a, b) => b.attention.length - a.attention.length || TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || a.id.localeCompare(b.id));
}
