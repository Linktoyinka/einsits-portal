import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type {
  Company,
  DashboardData,
  Device,
  NewTicketInput,
  ReplyInput,
  Role,
  Session,
  Ticket,
  TicketPatch,
  TicketSummary,
  User,
} from '../../shared/models';

export type Person = Pick<User, 'id' | 'name' | 'title' | 'role' | 'companyId' | 'email'>;
export type DemoUser = Person & { company: string };

export interface TicketQuery {
  deviceId?: string;
}

const HINT_KEY = 'eins_signed_in';

/** A non-secret hint (the real session is an httpOnly cookie) used only to start requests early. */
export function rememberSignedIn(on: boolean) {
  try {
    if (on) localStorage.setItem(HINT_KEY, '1');
    else localStorage.removeItem(HINT_KEY);
  } catch {
    /* storage unavailable: no prefetch, nothing else changes */
  }
}

export function probablySignedIn(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === '1';
  } catch {
    return false;
  }
}

const baseUrl = typeof window !== 'undefined' ? `${window.location.origin}/api` : '/api';

export const api = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ baseUrl, credentials: 'same-origin' }),
  tagTypes: ['Session', 'Ticket', 'Device', 'Dashboard', 'People', 'Company'],
  endpoints: (b) => ({
    getDemoUsers: b.query<DemoUser[], void>({ query: () => 'demo-users' }),
    getSession: b.query<Session, void>({
      query: () => 'session',
      providesTags: ['Session'],
      async onQueryStarted(_arg, { queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          rememberSignedIn(false);
        }
      },
    }),
    signIn: b.mutation<Session, { userId: string }>({
      query: (body) => ({ url: 'session', method: 'POST', body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          // A different person: drop everything cached for the previous one.
          dispatch(api.util.resetApiState());
          dispatch(api.util.upsertQueryData('getSession', undefined, data));
          rememberSignedIn(true);
          // Start the data every page needs while the next screen loads.
          dispatch(api.endpoints.getTickets.initiate());
          dispatch(api.endpoints.getPeople.initiate());
          dispatch(api.endpoints.getCompanies.initiate());
        } catch {
          /* the sign-in screen shows the error */
        }
      },
    }),
    signOut: b.mutation<void, void>({
      query: () => ({ url: 'session', method: 'DELETE' }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        rememberSignedIn(false);
        try {
          await queryFulfilled;
        } finally {
          dispatch(api.util.resetApiState());
        }
      },
    }),
    resetDemo: b.mutation<Session, void>({
      query: () => ({ url: 'demo/reset', method: 'POST' }),
      invalidatesTags: ['Ticket', 'Device', 'Dashboard', 'People', 'Company'],
    }),
    getPeople: b.query<Person[], void>({ query: () => 'people', providesTags: ['People'] }),
    getCompanies: b.query<Company[], void>({ query: () => 'companies', providesTags: ['Company'] }),
    getCompanyUsers: b.query<User[], string>({ query: (id) => `companies/${id}/users`, providesTags: ['People'] }),
    getTickets: b.query<TicketSummary[], TicketQuery | void>({
      query: (q) => ({ url: 'tickets', params: q && q.deviceId ? { deviceId: q.deviceId } : undefined }),
      providesTags: (res) => [{ type: 'Ticket', id: 'LIST' }, ...(res ?? []).map((t) => ({ type: 'Ticket' as const, id: t.id }))],
    }),
    getTicket: b.query<Ticket, number>({
      query: (id) => `tickets/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Ticket', id }],
    }),
    createTicket: b.mutation<Ticket, NewTicketInput>({
      query: (body) => ({ url: 'tickets', method: 'POST', body }),
      invalidatesTags: [{ type: 'Ticket', id: 'LIST' }, 'Dashboard'],
    }),
    updateTicket: b.mutation<Ticket, { id: number; patch: TicketPatch }>({
      query: ({ id, patch }) => ({ url: `tickets/${id}`, method: 'PATCH', body: patch }),
      // Optimistic: status, priority and assignee change instantly in the list and the detail.
      async onQueryStarted({ id, patch }, { dispatch, getState, queryFulfilled }) {
        const optimistic = {
          ...(patch.status ? { status: patch.status } : {}),
          ...(patch.priority ? { priority: patch.priority } : {}),
          ...(patch.assigneeId !== undefined ? { assigneeId: patch.assigneeId ?? undefined } : {}),
          updatedAt: new Date().toISOString(),
        };
        const undo = [
          dispatch(
            api.util.updateQueryData('getTicket', id, (draft) => {
              Object.assign(draft, optimistic);
            }),
          ),
          ...api.util.selectCachedArgsForQuery(getState() as RootStateLike, 'getTickets').map((args) =>
            dispatch(
              api.util.updateQueryData('getTickets', args, (draft) => {
                const row = draft.find((t) => t.id === id);
                if (row) Object.assign(row, optimistic);
              }),
            ),
          ),
        ];
        try {
          const { data } = await queryFulfilled;
          dispatch(api.util.upsertQueryData('getTicket', id, data));
        } catch {
          undo.forEach((p) => p.undo());
        }
      },
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Ticket', id: 'LIST' }, { type: 'Ticket', id }, 'Dashboard'],
    }),
    addReply: b.mutation<Ticket, { id: number; reply: ReplyInput }>({
      query: ({ id, reply }) => ({ url: `tickets/${id}/replies`, method: 'POST', body: reply }),
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(api.util.upsertQueryData('getTicket', id, data));
        } catch {
          /* error shown by the form */
        }
      },
      invalidatesTags: [{ type: 'Ticket', id: 'LIST' }, 'Dashboard'],
    }),
    getDevices: b.query<Device[], void>({
      query: () => 'devices',
      providesTags: (res) => [{ type: 'Device', id: 'LIST' }, ...(res ?? []).map((d) => ({ type: 'Device' as const, id: d.id }))],
    }),
    getDevice: b.query<Device, string>({ query: (id) => `devices/${encodeURIComponent(id)}`, providesTags: (_r, _e, id) => [{ type: 'Device', id }] }),
    getDashboard: b.query<DashboardData, string | undefined>({
      query: (companyId) => ({ url: 'dashboard', params: companyId ? { companyId } : undefined }),
      providesTags: ['Dashboard'],
    }),
  }),
});

type RootStateLike = { api: ReturnType<typeof api.reducer> };

export const {
  useGetDemoUsersQuery,
  useGetSessionQuery,
  useSignInMutation,
  useSignOutMutation,
  useResetDemoMutation,
  useGetPeopleQuery,
  useGetCompaniesQuery,
  useGetCompanyUsersQuery,
  useGetTicketsQuery,
  useGetTicketQuery,
  useCreateTicketMutation,
  useUpdateTicketMutation,
  useAddReplyMutation,
  useGetDevicesQuery,
  useGetDeviceQuery,
  useGetDashboardQuery,
} = api;

export const isTechnician = (role?: Role) => role === 'technician';

/** Pulls a readable message out of an RTK Query error. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Try again.'): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: { error?: string } }).data;
    if (data?.error) return data.error;
  }
  return fallback;
}

export function fieldErrors(error: unknown): Record<string, string> {
  if (error && typeof error === 'object' && 'data' in error) {
    return (error as { data?: { fields?: Record<string, string> } }).data?.fields ?? {};
  }
  return {};
}
