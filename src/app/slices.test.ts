import { describe, expect, it } from 'vitest';
import ticketFilters, { activeFilterCount, clearFilters, initialFilters, setFilter, setSearch } from '../features/tickets/filtersSlice';
import deviceFilters, { clearDeviceFilters, filterDevices, initialDeviceFilters, setDeviceFilter } from '../features/devices/deviceFiltersSlice';
import ui, { closePalette, dismissToast, openPalette, setNavOpen, showToast, togglePalette } from './uiSlice';
import { NOW, seed } from '../test/utils';

describe('ticket filters slice', () => {
  it('sets a filter and counts it as active', () => {
    const s = ticketFilters(initialFilters, setFilter({ key: 'priority', value: 'P1' }));
    expect(s.priority).toBe('P1');
    expect(activeFilterCount(s)).toBe(1);
  });

  it('search and sort do not count as filters', () => {
    let s = ticketFilters(initialFilters, setSearch('vpn'));
    s = ticketFilters(s, setFilter({ key: 'sort', value: 'created' }));
    expect(s.q).toBe('vpn');
    expect(activeFilterCount(s)).toBe(0);
  });

  it('clearing keeps the chosen sort', () => {
    let s = ticketFilters(initialFilters, setFilter({ key: 'sort', value: 'priority' }));
    s = ticketFilters(s, setFilter({ key: 'status', value: 'waiting' }));
    s = ticketFilters(s, clearFilters());
    expect(s.status).toBe('active');
    expect(s.sort).toBe('priority');
  });
});

describe('device filters', () => {
  it('stores and clears device filters', () => {
    let s = deviceFilters(initialDeviceFilters, setDeviceFilter({ key: 'type', value: 'firewall' }));
    expect(s.type).toBe('firewall');
    s = deviceFilters(s, clearDeviceFilters());
    expect(s).toEqual(initialDeviceFilters);
  });

  it('lists devices needing attention first', () => {
    const rows = filterDevices(seed.devices, initialDeviceFilters, NOW);
    expect(rows[0].attention.length).toBeGreaterThan(1);
    expect(rows.at(-1)?.attention).toEqual([]);
  });

  it('filters to devices needing attention, by company and patch state', () => {
    const rows = filterDevices(seed.devices, { ...initialDeviceFilters, attentionOnly: true, company: 'hgm', patch: 'overdue' }, NOW);
    expect(rows.map((d) => d.id).sort()).toEqual(['HGM-SK-WS03', 'HGM-WAR-FW01']);
  });

  it('flags lapsed warranty, offline machines and full licences', () => {
    const rows = filterDevices(seed.devices, { ...initialDeviceFilters, q: 'DFL-' }, NOW);
    const byId = Object.fromEntries(rows.map((r) => [r.id, r.attention]));
    expect(byId['DFL-LT02']).toEqual(expect.arrayContaining(['Backup failed', 'Offline more than a day', 'Warranty expired']));
    expect(byId['DFL-M365-BAS']).toContain('No spare licences');
  });
});

describe('ui slice', () => {
  it('opens, closes and toggles the palette, closing the nav', () => {
    let s = ui(undefined, setNavOpen(true));
    s = ui(s, openPalette());
    expect(s.paletteOpen).toBe(true);
    expect(s.navOpen).toBe(false);
    s = ui(s, togglePalette());
    expect(s.paletteOpen).toBe(false);
    s = ui(ui(s, openPalette()), closePalette());
    expect(s.paletteOpen).toBe(false);
  });

  it('keeps at most three toasts and dismisses by id', () => {
    let s = ui(undefined, showToast('one'));
    for (const t of ['two', 'three', 'four']) s = ui(s, showToast(t, 'error'));
    expect(s.toasts.map((t) => t.text)).toEqual(['two', 'three', 'four']);
    s = ui(s, dismissToast(s.toasts[0].id));
    expect(s.toasts).toHaveLength(2);
  });
});
