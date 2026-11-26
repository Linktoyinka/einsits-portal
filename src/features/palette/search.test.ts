import { describe, expect, it } from 'vitest';
import { searchPalette, type PaletteItem } from './search';

const items: PaletteItem[] = [
  { id: 'new', kind: 'action', title: 'Raise a new ticket', meta: 'Action', to: '/tickets/new', rank: 0 },
  { id: '24841', kind: 'ticket', title: 'Fortinet VPN drops at Warman office', meta: '#24841', to: '/tickets/24841', rank: 0 },
  { id: '24702', kind: 'ticket', title: 'Printer offline for accounting', meta: '#24702 · closed', to: '/tickets/24702', rank: 5 },
  { id: 'HGM-WAR-FW01', kind: 'device', title: 'HGM-WAR-FW01', meta: 'Firewall · Fortinet FortiGate 40F', to: '/devices/HGM-WAR-FW01', rank: 1 },
];

describe('searchPalette', () => {
  it('puts an exact ticket number first', () => {
    expect(searchPalette(items, '#24841')[0].id).toBe('24841');
  });

  it('matches word prefixes across tickets and devices', () => {
    const ids = searchPalette(items, 'forti').map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(['24841', 'HGM-WAR-FW01']));
    expect(ids).not.toContain('24702');
  });

  it('shows actions and open tickets when the query is empty', () => {
    expect(searchPalette(items, '').map((i) => i.id)).toEqual(['new', '24841']);
  });

  it('returns nothing when nothing matches', () => {
    expect(searchPalette(items, 'zzz')).toEqual([]);
  });
});
