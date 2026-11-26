import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { DEVICE_TYPE_LABEL, OPEN_STATUSES } from '../../../shared/models';
import { useGetDevicesQuery, useGetTicketsQuery } from '../../app/api';
import { useAppDispatch } from '../../app/store';
import { closePalette } from '../../app/uiSlice';
import { useDirectory } from '../../app/usePeople';
import { IconDevices, IconPlus, IconSearch, IconTickets } from '../../components/icons';
import { searchPalette, type PaletteItem } from './search';

export default function CommandPalette() {
  const { data: tickets } = useGetTicketsQuery();
  const { data: devices } = useGetDevicesQuery();
  const dir = useDirectory();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<Element | null>(null);

  useEffect(() => {
    restoreRef.current = document.activeElement;
    inputRef.current?.focus();
    return () => (restoreRef.current as HTMLElement | null)?.focus?.();
  }, []);

  const items = useMemo<PaletteItem[]>(() => {
    const out: PaletteItem[] = [{ id: 'new', kind: 'action', title: 'Raise a new ticket', meta: 'Action', to: '/tickets/new', rank: 0 }];
    for (const t of tickets ?? []) {
      const open = OPEN_STATUSES.includes(t.status);
      out.push({
        id: String(t.id),
        kind: 'ticket',
        title: t.subject,
        meta: `#${t.id}${dir.isTech ? ` · ${dir.companyById.get(t.companyId)?.short ?? ''}` : ''}${open ? '' : ' · closed'}`,
        to: `/tickets/${t.id}`,
        rank: open ? 0 : 5,
      });
    }
    for (const d of devices ?? []) {
      out.push({ id: d.id, kind: 'device', title: d.id, meta: `${DEVICE_TYPE_LABEL[d.type]} · ${d.model}`, to: `/devices/${d.id}`, rank: 1 });
    }
    return out;
  }, [tickets, devices, dir]);

  const results = useMemo(() => searchPalette(items, q), [items, q]);
  const current = Math.min(active, Math.max(0, results.length - 1));

  function go(item: PaletteItem) {
    dispatch(closePalette());
    navigate(item.to);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((current + 1) % Math.max(1, results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((current - 1 + results.length) % Math.max(1, results.length));
    } else if (e.key === 'Enter' && results[current]) {
      e.preventDefault();
      go(results[current]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      dispatch(closePalette());
    } else if (e.key === 'Tab') {
      e.preventDefault();
    }
  }

  const Icon = { ticket: IconTickets, device: IconDevices, action: IconPlus };

  return (
    <div className="palette-backdrop" onMouseDown={(e) => e.target === e.currentTarget && dispatch(closePalette())}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Jump to a ticket or device" onKeyDown={onKeyDown}>
        <div className="palette-input">
          <IconSearch />
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={results[current] ? `pal-${results[current].kind}-${results[current].id}` : undefined}
            aria-autocomplete="list"
            aria-label="Search tickets and devices"
            placeholder="Ticket number, subject or device name"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <ul id="palette-list" role="listbox" className="palette-list" aria-label="Results">
          {results.map((r, i) => {
            const I = Icon[r.kind];
            return (
              <li
                key={`${r.kind}-${r.id}`}
                id={`pal-${r.kind}-${r.id}`}
                role="option"
                aria-selected={i === current}
                className={i === current ? 'on' : undefined}
                onMouseMove={() => setActive(i)}
                onClick={() => go(r)}
              >
                <I />
                <span className={r.kind === 'device' ? 'palette-title mono' : 'palette-title'}>{r.title}</span>
                <span className="palette-meta">{r.meta}</span>
              </li>
            );
          })}
          {results.length === 0 && (
            <li className="palette-empty" role="option" aria-selected="false" aria-disabled="true">
              Nothing matches “{q}”.
            </li>
          )}
        </ul>
        <p className="palette-foot" aria-hidden="true">
          <kbd>↑</kbd> <kbd>↓</kbd> to move · <kbd>Enter</kbd> to open
        </p>
      </div>
    </div>
  );
}
