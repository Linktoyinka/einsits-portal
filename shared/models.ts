export type Role = 'client_admin' | 'client_user' | 'technician';

export interface User {
  id: string;
  name: string;
  email: string;
  title: string;
  role: Role;
  /** Undefined for EinsITS staff. */
  companyId?: string;
  phone?: string;
  lastSignIn?: string;
  mfa: boolean;
  /** Automated senders such as monitoring; never shown as a sign-in option or assignee. */
  system?: boolean;
}

export interface Plan {
  hosting?: { name: 'Premium Plan' | 'Professional Plan'; monthly: number; domain: string; renews: string };
  email?: { name: 'Microsoft 365 Basic' | 'G Suite Basic' | 'Deluxe Email'; monthly: number; seats: number; used: number };
  managed: { name: string; seats: number; afterHours: boolean };
}

export interface Company {
  id: string;
  name: string;
  short: string;
  industry: string;
  sites: string[];
  address: string;
  plan: Plan;
  clientSince: string;
}

export type DeviceType = 'workstation' | 'laptop' | 'server' | 'firewall' | 'printer' | 'licence';
export type PatchStatus = 'current' | 'pending' | 'overdue' | 'failed' | 'n/a';
export type BackupStatus = 'ok' | 'warning' | 'failed' | 'n/a';

export interface Device {
  /** Hostname, unique across the portal. */
  id: string;
  companyId: string;
  type: DeviceType;
  model: string;
  os: string;
  site: string;
  assignedTo?: string;
  patchStatus: PatchStatus;
  pendingPatches: number;
  lastCheckIn: string;
  warrantyEnd: string;
  backup: BackupStatus;
  lastBackupAt?: string;
  serial: string;
  ip?: string;
  /** Licences only: seats assigned and purchased. */
  seats?: { used: number; total: number };
}

export const PRIORITIES = ['P1', 'P2', 'P3', 'P4'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const STATUSES = ['new', 'open', 'in_progress', 'waiting', 'resolved', 'closed'] as const;
export type TicketStatus = (typeof STATUSES)[number];
export const OPEN_STATUSES: readonly TicketStatus[] = ['new', 'open', 'in_progress', 'waiting'];

export const CATEGORIES = [
  'Email and Microsoft 365',
  'Network and VPN',
  'Hardware',
  'Printing',
  'Accounts and access',
  'Security',
  'Software',
  'New user or departure',
  'Backup and recovery',
  'Website and hosting',
] as const;
export type Category = (typeof CATEGORIES)[number];

export type EventType = 'created' | 'status' | 'assigned' | 'reply' | 'note' | 'escalated' | 'priority';

export interface TicketEvent {
  id: string;
  type: EventType;
  authorId: string;
  at: string;
  visibility: 'public' | 'internal';
  body?: string;
  from?: string;
  to?: string;
  attachments?: string[];
}

export interface TicketSummary {
  id: number;
  companyId: string;
  subject: string;
  category: Category;
  priority: Priority;
  status: TicketStatus;
  requesterId: string;
  assigneeId?: string;
  deviceId?: string;
  createdAt: string;
  updatedAt: string;
  firstResponseAt?: string;
  resolvedAt?: string;
  /** Business minutes the resolution clock spent paused (waiting on client). */
  slaPausedMinutes: number;
  pausedSince?: string;
  escalated: boolean;
  source: 'portal' | 'email' | 'monitoring' | 'phone';
  replyCount: number;
}

export interface Ticket extends TicketSummary {
  description: string;
  events: TicketEvent[];
}

export interface Session {
  user: User;
  company?: Company;
}

export interface NewTicketInput {
  subject: string;
  description: string;
  category: Category;
  priority: Priority;
  deviceId?: string;
  companyId?: string;
  attachments?: string[];
}

export interface TicketPatch {
  status?: TicketStatus;
  priority?: Priority;
  assigneeId?: string | null;
  escalate?: boolean;
}

export interface ReplyInput {
  body: string;
  internal?: boolean;
  attachments?: string[];
}

export interface DashboardData {
  companyId?: string;
  month: string;
  response: { met: number; missed: number };
  resolution: { met: number; missed: number };
  openByPriority: Record<Priority, number>;
  ageing: { label: string; count: number }[];
  daily: { date: string; opened: number; resolved: number }[];
  attention: { device: Device; reasons: string[] }[];
  atRisk: TicketSummary[];
}

export interface ApiError {
  error: string;
  fields?: Record<string, string>;
}

export const STATUS_LABEL: Record<TicketStatus, string> = {
  new: 'New',
  open: 'Open',
  in_progress: 'In progress',
  waiting: 'Waiting on client',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const ROLE_LABEL: Record<Role, string> = {
  client_admin: 'Client admin',
  client_user: 'Client staff',
  technician: 'EinsITS technician',
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  P1: 'Critical',
  P2: 'High',
  P3: 'Medium',
  P4: 'Low',
};

export const PRIORITY_HELP: Record<Priority, string> = {
  P1: 'The business is stopped: nobody can work, or you suspect a security incident.',
  P2: 'A team, an office or a key system is down, and work is badly slowed.',
  P3: 'One person is affected, or there is a workaround for now.',
  P4: 'A request, question or change that can be scheduled.',
};

export const DEVICE_TYPE_LABEL: Record<DeviceType, string> = {
  workstation: 'Workstation',
  laptop: 'Laptop',
  server: 'Server',
  firewall: 'Firewall',
  printer: 'Printer',
  licence: 'M365 licence',
};
