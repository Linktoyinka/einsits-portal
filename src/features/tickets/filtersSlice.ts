import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Category, Priority, TicketStatus } from '../../../shared/models';

export type StatusFilter = 'active' | 'all' | TicketStatus;
export type SortKey = 'sla' | 'updated' | 'priority' | 'created';
export type AssigneeFilter = 'all' | 'me' | 'unassigned' | string;

export interface TicketFilters {
  q: string;
  status: StatusFilter;
  priority: Priority | 'all';
  category: Category | 'all';
  assignee: AssigneeFilter;
  company: string | 'all';
  sort: SortKey;
}

export const initialFilters: TicketFilters = {
  q: '',
  status: 'active',
  priority: 'all',
  category: 'all',
  assignee: 'all',
  company: 'all',
  sort: 'sla',
};

const filtersSlice = createSlice({
  name: 'ticketFilters',
  initialState: initialFilters,
  reducers: {
    setFilter<K extends keyof TicketFilters>(state: TicketFilters, action: PayloadAction<{ key: K; value: TicketFilters[K] }>) {
      state[action.payload.key] = action.payload.value;
    },
    setSearch(state, action: PayloadAction<string>) {
      state.q = action.payload;
    },
    clearFilters(state) {
      return { ...initialFilters, sort: state.sort };
    },
  },
});

export const { setFilter, setSearch, clearFilters } = filtersSlice.actions;
export default filtersSlice.reducer;

/** How many filters differ from the defaults (search and sort excluded). */
export function activeFilterCount(f: TicketFilters): number {
  return (['status', 'priority', 'category', 'assignee', 'company'] as const).filter((k) => f[k] !== initialFilters[k]).length;
}
