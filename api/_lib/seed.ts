import type {
  Category,
  Company,
  Device,
  Priority,
  Ticket,
  TicketEvent,
  TicketStatus,
  User,
} from '../../shared/models.js';
import { SLA_TARGETS, addBusinessMinutes, subtractBusinessMinutes } from '../../shared/sla.js';

export interface SeedData {
  companies: Company[];
  users: User[];
  devices: Device[];
  tickets: Ticket[];
}

/** Small deterministic PRNG so every sandbox gets the same history. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MIN = 60_000;

/** Fixed dates in this file are written as of this day and shifted so they stay relative to now. */
const AUTHORED_ON = Date.UTC(2026, 10, 26);
function shiftDate(date: string, now: number): string {
  const days = Math.round((now - AUTHORED_ON) / (24 * 60 * MIN));
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const companies: Company[] = [
  {
    id: 'hgm',
    name: 'Halvorsen Grain Marketing Ltd.',
    short: 'Halvorsen Grain',
    industry: 'Grain marketing',
    sites: ['Saskatoon office', 'Warman office'],
    address: '3415 Millar Ave, Saskatoon',
    clientSince: '2021-04-12',
    plan: {
      hosting: { name: 'Professional Plan', monthly: 15.99, domain: 'halvorsengrain.ca', renews: '2027-04-30' },
      email: { name: 'Microsoft 365 Basic', monthly: 7.99, seats: 15, used: 14 },
      managed: { name: 'Managed IT', seats: 16, afterHours: true },
    },
  },
  {
    id: 'dfl',
    name: 'Dueck Fehr LLP',
    short: 'Dueck Fehr',
    industry: 'Law firm',
    sites: ['Spadina Crescent office'],
    address: '410 Spadina Cres E, Saskatoon',
    clientSince: '2019-09-03',
    plan: {
      hosting: { name: 'Premium Plan', monthly: 9.99, domain: 'dueckfehr.ca', renews: '2027-01-31' },
      email: { name: 'Microsoft 365 Basic', monthly: 7.99, seats: 9, used: 9 },
      managed: { name: 'Managed IT', seats: 9, afterHours: false },
    },
  },
  {
    id: 'sld',
    name: 'Sutherland Lane Dental',
    short: 'Sutherland Lane',
    industry: 'Dental clinic',
    sites: ['Clinic'],
    address: '1124 Central Ave, Saskatoon',
    clientSince: '2022-02-21',
    plan: {
      hosting: { name: 'Professional Plan', monthly: 15.99, domain: 'sutherlandlanedental.ca', renews: '2027-02-28' },
      email: { name: 'G Suite Basic', monthly: 7.9, seats: 11, used: 10 },
      managed: { name: 'Managed IT', seats: 8, afterHours: false },
    },
  },
  {
    id: 'wvs',
    name: 'Wapiti Valley Surveys Inc.',
    short: 'Wapiti Valley',
    industry: 'Land surveying',
    sites: ['Saskatoon office', 'Field crews'],
    address: '227 Wheeler St, Saskatoon',
    clientSince: '2020-06-15',
    plan: {
      email: { name: 'Microsoft 365 Basic', monthly: 7.99, seats: 22, used: 19 },
      managed: { name: 'Managed IT', seats: 21, afterHours: true },
    },
  },
  {
    id: 'bvc',
    name: 'Brightwater Veterinary Clinic',
    short: 'Brightwater Vet',
    industry: 'Veterinary clinic',
    sites: ['Clinic'],
    address: '3020 Preston Ave S, Saskatoon',
    clientSince: '2023-08-28',
    plan: {
      hosting: { name: 'Premium Plan', monthly: 9.99, domain: 'brightwatervet.ca', renews: '2027-08-31' },
      email: { name: 'Deluxe Email', monthly: 2.5, seats: 6, used: 6 },
      managed: { name: 'Managed IT', seats: 6, afterHours: false },
    },
  },
];

type UserRow = [id: string, name: string, title: string, role: User['role'], companyId: string | undefined, mfa: boolean, lastSignInMinAgo?: number];

const userRows: UserRow[] = [
  ['tech-priya', 'Priya Raman', 'Service desk technician', 'technician', undefined, true, 3],
  ['tech-tyler', 'Tyler Bzdel', 'Network and security technician', 'technician', undefined, true, 26],
  ['tech-jenna', 'Jenna Lavallée', 'Systems administrator', 'technician', undefined, true, 74],
  ['u-marit', 'Marit Halvorsen', 'Operations manager', 'client_admin', 'hgm', true, 1440 * 2 + 17],
  ['u-dustin', 'Dustin Kowalchuk', 'Grain merchandiser, Warman', 'client_user', 'hgm', true, 52],
  ['u-leanne', 'Leanne Sopatyk', 'Controller', 'client_user', 'hgm', true, 190],
  ['u-ravi', 'Ravi Gill', 'Logistics coordinator', 'client_user', 'hgm', false, 1440 * 6],
  ['u-shawna', 'Shawna Peters', 'Reception and admin', 'client_user', 'hgm', true, 31],
  ['u-colby', 'Colby Nygaard', 'Merchandiser, Warman', 'client_user', 'hgm', true, 1440 + 300],
  ['u-rachel', 'Rachel Fehr', 'Office administrator', 'client_admin', 'dfl', true, 95],
  ['u-gordon', 'Gordon Dueck', 'Partner', 'client_user', 'dfl', true, 1440 * 3],
  ['u-amira', 'Amira Haddad', 'Associate', 'client_user', 'dfl', true, 220],
  ['u-kelsey', 'Kelsey Morin', 'Legal assistant', 'client_user', 'dfl', false, 64],
  ['u-owen', 'Dr. Owen Lindgren', 'Owner, dentist', 'client_admin', 'sld', true, 1440 * 4],
  ['u-tamara', 'Tamara Reimer', 'Office manager', 'client_user', 'sld', true, 18],
  ['u-jasleen', 'Jasleen Brar', 'Dental hygienist', 'client_user', 'sld', false, 1440 * 9],
  ['u-brent', 'Brent Olafson', 'Operations lead', 'client_admin', 'wvs', true, 410],
  ['u-noor', 'Noor Siddiqui', 'Survey technician', 'client_user', 'wvs', true, 140],
  ['u-mike', 'Mike Tkachuk', 'Party chief', 'client_user', 'wvs', false, 1440 * 12],
  ['u-elise', 'Dr. Elise Kostiuk', 'Practice owner', 'client_admin', 'bvc', true, 1440 + 45],
  ['u-jordan', 'Jordan Sinclair', 'Registered veterinary technologist', 'client_user', 'bvc', true, 12],
];

const domains: Record<string, string> = {
  hgm: 'halvorsengrain.ca',
  dfl: 'dueckfehr.ca',
  sld: 'sutherlandlanedental.ca',
  wvs: 'wapitivalley.ca',
  bvc: 'brightwatervet.ca',
};

function emailFor(name: string, companyId?: string): string {
  const parts = name.replace(/^Dr\. /, '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ');
  const domain = companyId ? domains[companyId] : 'einsits.ca';
  return `${parts[0]}.${parts[parts.length - 1]}@${domain}`;
}

/** The people offered on the demo sign-in screen, in order. */
export const DEMO_USER_IDS = ['u-marit', 'u-dustin', 'tech-priya', 'u-rachel'];

type DeviceRow = [
  id: string,
  companyId: string,
  type: Device['type'],
  model: string,
  os: string,
  site: string,
  assignedTo: string | undefined,
  patch: Device['patchStatus'],
  pending: number,
  checkInMinAgo: number,
  warrantyEnd: string,
  backup: Device['backup'],
  backupHoursAgo?: number,
  seats?: [number, number],
];

const deviceRows: DeviceRow[] = [
  ['HGM-SK-WS01', 'hgm', 'workstation', 'Dell OptiPlex 7010 Micro', 'Windows 11 Pro 23H2', 'Saskatoon office', 'u-leanne', 'current', 0, 4, '2028-03-14', 'ok', 9],
  ['HGM-SK-WS02', 'hgm', 'workstation', 'Dell OptiPlex 7010 Micro', 'Windows 11 Pro 23H2', 'Saskatoon office', 'u-ravi', 'pending', 3, 11, '2027-09-30', 'ok', 9],
  ['HGM-SK-WS03', 'hgm', 'workstation', 'Dell OptiPlex 5090 Tower', 'Windows 10 Pro 22H2', 'Saskatoon office', 'u-shawna', 'overdue', 7, 2 * 1440 + 130, '2026-12-19', 'warning', 58],
  ['HGM-SK-WS04', 'hgm', 'workstation', 'Dell OptiPlex 7010 Micro', 'Windows 11 Pro 23H2', 'Saskatoon office', 'u-marit', 'current', 0, 1, '2028-03-14', 'ok', 9],
  ['HGM-WAR-LT01', 'hgm', 'laptop', 'Lenovo ThinkPad T14 Gen 4', 'Windows 11 Pro 23H2', 'Warman office', 'u-dustin', 'pending', 2, 38, '2027-05-02', 'ok', 14],
  ['HGM-WAR-LT02', 'hgm', 'laptop', 'Lenovo ThinkPad E14 Gen 5', 'Windows 11 Pro 23H2', 'Warman office', 'u-colby', 'failed', 4, 187, '2027-11-08', 'ok', 22],
  ['HGM-SRV01', 'hgm', 'server', 'Dell PowerEdge T350', 'Windows Server 2022 Standard', 'Saskatoon office', undefined, 'pending', 5, 2, '2026-12-02', 'warning', 31],
  ['HGM-SK-FW01', 'hgm', 'firewall', 'Fortinet FortiGate 60F', 'FortiOS 7.4.7', 'Saskatoon office', undefined, 'current', 0, 1, '2027-04-18', 'ok', 20],
  ['HGM-WAR-FW01', 'hgm', 'firewall', 'Fortinet FortiGate 40F', 'FortiOS 7.2.10', 'Warman office', undefined, 'overdue', 1, 6, '2026-10-31', 'ok', 20],
  ['HGM-SK-PR01', 'hgm', 'printer', 'Brother MFC-L8900CDW', 'Firmware 1.62', 'Saskatoon office', undefined, 'n/a', 0, 9, '2027-01-22', 'n/a'],
  ['HGM-WAR-PR01', 'hgm', 'printer', 'HP LaserJet Pro M404dn', 'Firmware 002_2310A', 'Warman office', undefined, 'n/a', 0, 17, '2025-08-03', 'n/a'],
  ['HGM-M365-BAS', 'hgm', 'licence', 'Microsoft 365 Business Basic', 'Annual commitment', 'Saskatoon office', undefined, 'n/a', 0, 30, '2027-03-01', 'n/a', undefined, [14, 15]],
  ['HGM-M365-EXO', 'hgm', 'licence', 'Exchange Online (Plan 1)', 'Monthly', 'Saskatoon office', undefined, 'n/a', 0, 30, '2026-12-01', 'n/a', undefined, [2, 2]],

  ['DFL-WS01', 'dfl', 'workstation', 'HP EliteDesk 800 G9', 'Windows 11 Pro 23H2', 'Spadina Crescent office', 'u-gordon', 'current', 0, 6, '2028-01-11', 'ok', 8],
  ['DFL-WS02', 'dfl', 'workstation', 'HP EliteDesk 800 G9', 'Windows 11 Pro 23H2', 'Spadina Crescent office', 'u-kelsey', 'pending', 2, 3, '2028-01-11', 'ok', 8],
  ['DFL-LT01', 'dfl', 'laptop', 'HP EliteBook 840 G10', 'Windows 11 Pro 23H2', 'Spadina Crescent office', 'u-amira', 'current', 0, 44, '2027-10-05', 'ok', 12],
  ['DFL-LT02', 'dfl', 'laptop', 'Microsoft Surface Laptop 5', 'Windows 11 Pro 22H2', 'Spadina Crescent office', 'u-rachel', 'overdue', 9, 4 * 1440 + 20, '2026-06-17', 'failed', 104],
  ['DFL-NAS01', 'dfl', 'server', 'Synology DS923+', 'DSM 7.2.2', 'Spadina Crescent office', undefined, 'current', 0, 2, '2028-05-30', 'ok', 7],
  ['DFL-FW01', 'dfl', 'firewall', 'Fortinet FortiGate 40F', 'FortiOS 7.4.7', 'Spadina Crescent office', undefined, 'current', 0, 1, '2027-02-14', 'ok', 20],
  ['DFL-PR01', 'dfl', 'printer', 'Kyocera TASKalfa 3554ci', 'Firmware 2XC_S000.002.316', 'Spadina Crescent office', undefined, 'n/a', 0, 12, '2027-07-09', 'n/a'],
  ['DFL-M365-BAS', 'dfl', 'licence', 'Microsoft 365 Business Basic', 'Annual commitment', 'Spadina Crescent office', undefined, 'n/a', 0, 30, '2027-09-01', 'n/a', undefined, [9, 9]],

  ['SLD-OP1', 'sld', 'workstation', 'Lenovo ThinkCentre M70q Gen 4', 'Windows 11 Pro 23H2', 'Clinic', 'u-jasleen', 'current', 0, 5, '2027-12-01', 'ok', 10],
  ['SLD-OP3', 'sld', 'workstation', 'Lenovo ThinkCentre M70q Gen 2', 'Windows 10 Pro 22H2', 'Clinic', undefined, 'pending', 6, 8, '2026-01-15', 'ok', 10],
  ['SLD-FRONT', 'sld', 'workstation', 'Lenovo ThinkCentre M70q Gen 4', 'Windows 11 Pro 23H2', 'Clinic', 'u-tamara', 'current', 0, 2, '2027-12-01', 'ok', 10],
  ['SLD-SRV01', 'sld', 'server', 'Dell PowerEdge T150', 'Windows Server 2019 Standard', 'Clinic', undefined, 'pending', 4, 3, '2027-03-27', 'ok', 6],
  ['SLD-FW01', 'sld', 'firewall', 'Fortinet FortiGate 40F', 'FortiOS 7.4.5', 'Clinic', undefined, 'pending', 1, 1, '2027-03-27', 'ok', 20],
  ['SLD-PR01', 'sld', 'printer', 'Brother HL-L6210DW', 'Firmware 1.04', 'Clinic', undefined, 'n/a', 0, 21, '2027-06-30', 'n/a'],

  ['WVS-WS01', 'wvs', 'workstation', 'Dell Precision 3660 Tower', 'Windows 11 Pro 23H2', 'Saskatoon office', 'u-brent', 'current', 0, 7, '2027-08-19', 'ok', 11],
  ['WVS-WS02', 'wvs', 'workstation', 'Dell Precision 3660 Tower', 'Windows 11 Pro 23H2', 'Saskatoon office', undefined, 'current', 0, 9, '2027-08-19', 'ok', 11],
  ['WVS-FLD-LT03', 'wvs', 'laptop', 'Panasonic Toughbook 40', 'Windows 11 Pro 23H2', 'Field crews', 'u-noor', 'pending', 3, 6 * 60 + 12, '2028-02-06', 'warning', 49],
  ['WVS-FLD-LT05', 'wvs', 'laptop', 'Panasonic Toughbook 55', 'Windows 10 Pro 22H2', 'Field crews', 'u-mike', 'overdue', 11, 9 * 1440, '2026-09-12', 'failed', 9 * 24 + 3],
  ['WVS-SRV01', 'wvs', 'server', 'HPE ProLiant ML110 Gen11', 'Windows Server 2022 Standard', 'Saskatoon office', undefined, 'current', 0, 2, '2029-01-20', 'ok', 5],
  ['WVS-FW01', 'wvs', 'firewall', 'Fortinet FortiGate 60F', 'FortiOS 7.4.7', 'Saskatoon office', undefined, 'current', 0, 1, '2027-06-02', 'ok', 20],
  ['WVS-PLT01', 'wvs', 'printer', 'HP DesignJet T650 36-in', 'Firmware TOPAZ 2.1', 'Saskatoon office', undefined, 'n/a', 0, 40, '2026-12-14', 'n/a'],
  ['WVS-M365-BAS', 'wvs', 'licence', 'Microsoft 365 Business Basic', 'Annual commitment', 'Saskatoon office', undefined, 'n/a', 0, 30, '2027-06-01', 'n/a', undefined, [19, 22]],

  ['BVC-FRONT', 'bvc', 'workstation', 'Acer Veriton N4690GT', 'Windows 11 Pro 23H2', 'Clinic', 'u-jordan', 'failed', 2, 14, '2026-08-22', 'ok', 13],
  ['BVC-EXAM2', 'bvc', 'workstation', 'Acer Veriton N4690GT', 'Windows 11 Pro 23H2', 'Clinic', undefined, 'current', 0, 19, '2027-05-10', 'ok', 13],
  ['BVC-OFFICE', 'bvc', 'laptop', 'Lenovo ThinkPad L14 Gen 4', 'Windows 11 Pro 23H2', 'Clinic', 'u-elise', 'current', 0, 260, '2027-11-30', 'ok', 20],
  ['BVC-FW01', 'bvc', 'firewall', 'Fortinet FortiGate 40F', 'FortiOS 7.2.10', 'Clinic', undefined, 'overdue', 1, 1, '2027-04-04', 'ok', 20],
  ['BVC-PR01', 'bvc', 'printer', 'Zebra ZD421 label printer', 'Firmware V93.21.26Z', 'Clinic', undefined, 'n/a', 0, 33, '2026-05-19', 'n/a'],
];

function ipFor(i: number, type: Device['type']): string | undefined {
  if (type === 'licence') return undefined;
  const last = type === 'firewall' ? 1 : type === 'server' ? 10 : type === 'printer' ? 40 + (i % 9) : 101 + i;
  return `10.${20 + (i % 5)}.${i % 3}.${last}`;
}

type HandTicket = {
  companyId: string;
  subject: string;
  description: string;
  category: Category;
  priority: Priority;
  status: TicketStatus;
  requesterId: string;
  assigneeId?: string;
  deviceId?: string;
  createdBizMinAgo: number;
  respondAfterMin?: number;
  pausedForMin?: number;
  escalated?: boolean;
  source?: Ticket['source'];
  thread?: { authorId: string; afterMin: number; body: string; internal?: boolean; attachments?: string[] }[];
};

const handTickets: HandTicket[] = [
  {
    companyId: 'hgm',
    subject: 'Fortinet VPN drops at Warman office',
    description:
      'The VPN back to Saskatoon drops every 20 minutes or so at the Warman office. When it drops we lose the grain ticket system and our calls through the softphone. Started Monday morning. Rebooting the little Fortinet box in the back room fixes it for about an hour.',
    category: 'Network and VPN',
    priority: 'P2',
    status: 'in_progress',
    requesterId: 'u-dustin',
    assigneeId: 'tech-tyler',
    deviceId: 'HGM-WAR-FW01',
    createdBizMinAgo: 412,
    respondAfterMin: 23,
    thread: [
      { authorId: 'tech-tyler', afterMin: 23, body: 'Thanks Dustin. I am pulling the logs from the Warman FortiGate now. Please leave it powered on so I can see the next drop as it happens.' },
      { authorId: 'tech-tyler', afterMin: 61, internal: true, body: 'Tunnel renegotiates every ~20 min. Warman 40F is on FortiOS 7.2.10, Saskatoon 60F on 7.4.7. Phase 2 key lifetime mismatch (1200 s vs 43200 s). Plan: align phase 2 settings now, firmware upgrade on the 40F after 18:00. FortiCare on the 40F lapsed last month, flag renewal to Marit.' },
      { authorId: 'u-dustin', afterMin: 118, body: 'Dropped again at 10:42 in the middle of a call with a buyer. Screenshot of the error attached.', attachments: ['vpn-disconnect-1042.png'] },
      { authorId: 'tech-tyler', afterMin: 140, body: 'I have matched the tunnel settings on both ends. You may see one short drop in the next few minutes while it reconnects. I will watch it for the rest of the afternoon.' },
    ],
  },
  {
    companyId: 'hgm',
    subject: 'Outlook profile corrupt after update, keeps asking for password',
    description:
      'Since the Office update last night Outlook keeps popping up a password box and then says it cannot open the set of folders. Webmail works fine. I need my inbox for month end.',
    category: 'Email and Microsoft 365',
    priority: 'P3',
    status: 'open',
    requesterId: 'u-leanne',
    assigneeId: 'tech-priya',
    deviceId: 'HGM-SK-WS01',
    createdBizMinAgo: 152,
    respondAfterMin: 37,
    thread: [
      { authorId: 'tech-priya', afterMin: 37, body: 'Hi Leanne, this is a known issue with that update. I will connect remotely at 2:00 to rebuild your Outlook profile. It takes about 15 minutes and you will not lose any email.' },
      { authorId: 'tech-priya', afterMin: 40, internal: true, body: 'Credential Manager has a stale entry for the old tenant. Clear it, then new profile with autodiscover. Check the shared mailbox grain-desk re-maps.' },
    ],
  },
  {
    companyId: 'hgm',
    subject: 'Printer queue stuck on the Brother in the main office',
    description:
      'Nothing will print from the front desk. The queue shows 14 jobs stuck on "Error - Printing". I turned the printer off and on already.',
    category: 'Printing',
    priority: 'P3',
    status: 'new',
    requesterId: 'u-shawna',
    deviceId: 'HGM-SK-PR01',
    createdBizMinAgo: 19,
  },
  {
    companyId: 'hgm',
    subject: 'New hire onboarding: Kaitlyn Moe starts Monday',
    description:
      'Kaitlyn Moe is joining as a junior merchandiser at the Warman office on Monday. She needs an email account, a laptop, the grain ticket system and access to the Warman shared drive. Same setup as Colby.',
    category: 'New user or departure',
    priority: 'P4',
    status: 'waiting',
    requesterId: 'u-marit',
    assigneeId: 'tech-jenna',
    createdBizMinAgo: 1310,
    respondAfterMin: 82,
    pausedForMin: 305,
    thread: [
      { authorId: 'tech-jenna', afterMin: 82, body: 'Thanks Marit. You have 1 spare Microsoft 365 licence, so the account is ready to go. For the laptop, do you want a ThinkPad T14 like Dustin (about $1,690) or the E14 like Colby (about $1,140)? I will hold until you confirm.' },
      { authorId: 'tech-jenna', afterMin: 86, internal: true, body: 'Quote Q-3318 (T14) and Q-3319 (E14) sent. Image ready on the deployment share. Do not order until approved.', attachments: ['Q-3318-T14.pdf', 'Q-3319-E14.pdf'] },
    ],
  },
  {
    companyId: 'hgm',
    subject: 'Backup warning on HGM-SRV01: job finished with skipped files',
    description:
      'Automatic alert: the nightly image backup on HGM-SRV01 completed with warnings. 212 files skipped (locked) in D:\\Shares\\Accounting. Last fully successful backup 31 hours ago.',
    category: 'Backup and recovery',
    priority: 'P2',
    status: 'open',
    requesterId: 'sys-monitor',
    assigneeId: 'tech-tyler',
    deviceId: 'HGM-SRV01',
    createdBizMinAgo: 623,
    respondAfterMin: 12,
    source: 'monitoring',
    thread: [
      { authorId: 'tech-tyler', afterMin: 12, internal: true, body: 'VSS writer for the accounting app is failing. Restarting the service fixes it until the next update. Need a maintenance window to re-register the writer.' },
      { authorId: 'tech-tyler', afterMin: 30, body: 'Your server backup ran last night but skipped some files in the Accounting share because a program had them open. Your data is safe and the previous full backup is intact. I need 20 minutes after 6:00 PM to fix it. Is tonight okay?' },
    ],
  },
  {
    companyId: 'hgm',
    subject: 'MFA reset for Ravi Gill (new phone)',
    description: 'Ravi got a new phone over the weekend and the Authenticator app did not transfer. He cannot sign in to email or Teams.',
    category: 'Accounts and access',
    priority: 'P2',
    status: 'new',
    requesterId: 'u-ravi',
    createdBizMinAgo: 48,
  },
  {
    companyId: 'hgm',
    subject: 'Warranty on HGM-SRV01 ends next week: renewal quote',
    description: 'Please send a quote to extend the Dell warranty on our server for another year, or let us know if we should be planning a replacement instead.',
    category: 'Hardware',
    priority: 'P4',
    status: 'open',
    requesterId: 'u-marit',
    assigneeId: 'tech-priya',
    deviceId: 'HGM-SRV01',
    createdBizMinAgo: 1507,
    respondAfterMin: 204,
    thread: [
      { authorId: 'tech-priya', afterMin: 204, body: 'Dell quoted $612.40 for 12 months ProSupport, next business day. The server is 4 years old, so I would renew one more year and plan a replacement for next summer. Quote attached.', attachments: ['Dell-ProSupport-HGM-SRV01.pdf'] },
    ],
  },
  {
    companyId: 'dfl',
    subject: 'Cannot open PDFs from the court e-filing site in Acrobat',
    description: 'Every PDF downloaded from the e-filing site opens blank in Acrobat. Edge shows them fine. This is holding up a filing due Friday.',
    category: 'Software',
    priority: 'P3',
    status: 'in_progress',
    requesterId: 'u-kelsey',
    assigneeId: 'tech-jenna',
    deviceId: 'DFL-WS02',
    createdBizMinAgo: 260,
    respondAfterMin: 51,
    thread: [{ authorId: 'tech-jenna', afterMin: 51, body: 'Looking now. Can you send me the name of one file that opens blank?' }],
  },
  {
    companyId: 'dfl',
    subject: 'Email pretending to be Gordon asking for gift cards',
    description: 'Three of us got an email from "Gordon Dueck" on a Gmail address asking us to buy Apple gift cards for a client. Nobody has replied. Forwarding one as an attachment.',
    category: 'Security',
    priority: 'P1',
    status: 'open',
    requesterId: 'u-amira',
    assigneeId: 'tech-priya',
    createdBizMinAgo: 158,
    respondAfterMin: 9,
    escalated: true,
    thread: [
      { authorId: 'tech-priya', afterMin: 9, body: 'Thank you for reporting this. Please do not reply or click anything. I am blocking the sender for the whole firm and checking whether anyone else received it.', attachments: ['gift-card-request.eml'] },
      { authorId: 'tech-priya', afterMin: 33, internal: true, body: 'Sender blocked at tenant level. Message trace: 7 recipients, 0 replies, 0 link clicks. Checking sign-in logs for Gordon in case this came from a compromised contact list.' },
    ],
  },
  {
    companyId: 'dfl',
    subject: 'Kyocera scan to email fails with SMTP error',
    description: 'Scan to email on the Kyocera stopped working. The panel says "Send error 1102". Scan to folder still works.',
    category: 'Printing',
    priority: 'P3',
    status: 'waiting',
    requesterId: 'u-rachel',
    assigneeId: 'tech-tyler',
    deviceId: 'DFL-PR01',
    createdBizMinAgo: 870,
    respondAfterMin: 95,
    pausedForMin: 140,
    thread: [{ authorId: 'tech-tyler', afterMin: 95, body: 'Microsoft retired basic SMTP sign-in for the scanner account. I can switch it to the relay we set up. Can someone be near the copier at 3:30 tomorrow to confirm a test scan?' }],
  },
  {
    companyId: 'sld',
    subject: 'Dentrix very slow on operatory 3 workstation',
    description: 'Charting takes 10 to 15 seconds to load each patient on the operatory 3 computer. The other rooms are fine. Patients are waiting.',
    category: 'Software',
    priority: 'P2',
    status: 'open',
    requesterId: 'u-tamara',
    assigneeId: 'tech-tyler',
    deviceId: 'SLD-OP3',
    createdBizMinAgo: 97,
    respondAfterMin: 41,
    thread: [{ authorId: 'tech-tyler', afterMin: 41, body: 'I can see the disk on that machine is at 100% most of the time. It has 6 updates waiting too. I will start with the updates over lunch.' }],
  },
  {
    companyId: 'sld',
    subject: 'Security warning on the online booking page',
    description: 'Patients are telling us the booking page shows "Your connection is not private". The main website looks fine.',
    category: 'Website and hosting',
    priority: 'P2',
    status: 'in_progress',
    requesterId: 'u-owen',
    assigneeId: 'tech-jenna',
    createdBizMinAgo: 534,
    respondAfterMin: 28,
    thread: [
      { authorId: 'tech-jenna', afterMin: 28, body: 'The certificate for book.sutherlandlanedental.ca did not renew. The main site is fine. Working on it now.' },
      { authorId: 'tech-jenna', afterMin: 35, internal: true, body: "DNS CNAME for book. points to the old booking vendor, so Let's Encrypt HTTP check fails. Need the vendor to confirm new target." },
    ],
  },
  {
    companyId: 'wvs',
    subject: 'Field laptop will not sync Trimble job files to OneDrive',
    description: 'My Toughbook says "sync pending" on the Trimble Business Center folder since yesterday. I need the Osler subdivision job on the office PC by tomorrow.',
    category: 'Software',
    priority: 'P3',
    status: 'new',
    requesterId: 'u-noor',
    deviceId: 'WVS-FLD-LT03',
    createdBizMinAgo: 201,
  },
  {
    companyId: 'wvs',
    subject: 'Departure: remove access for survey technician leaving Friday',
    description: 'Mike Tkachuk is leaving on Friday. Please disable his account at end of day, forward his email to Brent for 60 days and collect the Toughbook.',
    category: 'New user or departure',
    priority: 'P3',
    status: 'open',
    requesterId: 'u-brent',
    assigneeId: 'tech-priya',
    deviceId: 'WVS-FLD-LT05',
    createdBizMinAgo: 640,
    respondAfterMin: 66,
    thread: [{ authorId: 'tech-priya', afterMin: 66, body: 'Scheduled for Friday at 5:00 PM. I will convert his mailbox to shared so Brent keeps access without using a licence.' }],
  },
  {
    companyId: 'wvs',
    subject: 'Driver for the HP DesignJet plotter on the new workstation',
    description: 'WVS-WS02 cannot see the plotter. Can you install the driver? Not urgent.',
    category: 'Printing',
    priority: 'P4',
    status: 'open',
    requesterId: 'u-brent',
    assigneeId: 'tech-jenna',
    deviceId: 'WVS-PLT01',
    createdBizMinAgo: 1980,
    respondAfterMin: 310,
    thread: [{ authorId: 'tech-jenna', afterMin: 310, body: 'Booked for Thursday morning, I will do it remotely.' }],
  },
  {
    companyId: 'bvc',
    subject: 'Reception PC blue screen after Windows update',
    description: 'The front desk computer showed a blue screen twice this morning, both times while printing a label. We are booking appointments on paper.',
    category: 'Hardware',
    priority: 'P2',
    status: 'open',
    requesterId: 'u-jordan',
    assigneeId: 'tech-tyler',
    deviceId: 'BVC-FRONT',
    createdBizMinAgo: 301,
    respondAfterMin: 17,
    thread: [{ authorId: 'tech-tyler', afterMin: 17, body: 'The crash points to the Zebra label printer driver. I am rolling it back now. Please use the exam 2 computer for labels for the next hour.' }],
  },
  {
    companyId: 'bvc',
    subject: 'Add new associate vet to email',
    description: 'Dr. Femi Okonjo starts on the 8th. Please set up an email account and add her to the appointments calendar.',
    category: 'Accounts and access',
    priority: 'P4',
    status: 'new',
    requesterId: 'u-elise',
    createdBizMinAgo: 333,
  },
];

const subjectPool: Record<Category, string[]> = {
  'Email and Microsoft 365': [
    'Shared mailbox not showing in Outlook',
    'Out-of-office reply will not turn off',
    'Calendar invites going to Junk',
    'Mailbox almost full (49.2 GB)',
    'Update email signature for all staff',
    'Outlook search returns no results',
  ],
  'Network and VPN': [
    'Wi-Fi drops in the boardroom',
    'Internet slow at the front desk',
    'VPN will not connect from home',
    'Change the guest Wi-Fi password',
    'Mapped S: drive missing after restart',
  ],
  Hardware: [
    'Second monitor not detected',
    'Laptop battery swelling',
    'Docking station USB ports not working',
    'Replace sticky keyboard',
    'Laptop fan very loud',
  ],
  Printing: ['Printer offline for accounting', 'Scan to folder stopped working', 'Prints come out blank', 'Toner order for the colour printer'],
  'Accounts and access': [
    'Password reset for {name}',
    'MFA reset after phone change',
    'Locked out after password expiry',
    'Add {name} to the Finance group',
    'Access to the Projects folder',
  ],
  Security: ['Phishing email reported', 'Suspicious sign-in alert from Microsoft', 'Antivirus quarantined an installer', 'USB drive blocked by policy'],
  Software: [
    'Adobe Acrobat asks for a licence',
    'Install QuickBooks update',
    'Teams camera not working',
    'Excel crashes opening the pricing workbook',
    'Install Zoom for client calls',
  ],
  'New user or departure': ['New hire setup for {name}', 'Departure: disable account', 'Laptop setup for summer student'],
  'Backup and recovery': ['Restore deleted folder from Friday', 'Backup job failed overnight', 'Restore earlier version of a spreadsheet'],
  'Website and hosting': ['Update holiday hours on the website', 'Domain renewal reminder', 'Contact form not sending email', 'Add new staff photo to the team page'],
};

const categoryWeights: [Category, number][] = [
  ['Email and Microsoft 365', 18],
  ['Accounts and access', 16],
  ['Software', 14],
  ['Network and VPN', 10],
  ['Hardware', 10],
  ['Printing', 10],
  ['Security', 7],
  ['New user or departure', 6],
  ['Backup and recovery', 5],
  ['Website and hosting', 4],
];

function pickWeighted<T>(rand: () => number, items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [item, w] of items) {
    r -= w;
    if (r <= 0) return item;
  }
  return items[items.length - 1][0];
}

function pick<T>(rand: () => number, items: readonly T[]): T {
  return items[Math.floor(rand() * items.length)];
}

const TECHS = ['tech-priya', 'tech-tyler', 'tech-jenna'];

export function buildSeed(nowDate: Date = new Date()): SeedData {
  const now = nowDate.getTime();
  const rand = mulberry32(20261126);
  const iso = (t: number) => new Date(t).toISOString();

  const users: User[] = userRows.map(([id, name, title, role, companyId, mfa, ago]) => ({
    id,
    name,
    title,
    role,
    companyId,
    mfa,
    email: emailFor(name, companyId),
    lastSignIn: ago === undefined ? undefined : iso(now - ago * MIN),
  }));
  users.push({ id: 'sys-monitor', name: 'EinsITS monitoring', title: 'Automated alert', role: 'technician', email: 'alerts@einsits.ca', mfa: true, system: true });

  const devices: Device[] = deviceRows.map((r, i) => {
    const [id, companyId, type, model, os, site, assignedTo, patchStatus, pendingPatches, checkIn, warrantyEnd, backup, backupHours, seats] = r;
    return {
      id,
      companyId,
      type,
      model,
      os,
      site,
      assignedTo,
      patchStatus,
      pendingPatches,
      lastCheckIn: iso(now - checkIn * MIN - Math.floor(rand() * 50) * 1000),
      warrantyEnd: shiftDate(warrantyEnd, now),
      backup,
      lastBackupAt: backupHours === undefined ? undefined : iso(now - backupHours * 60 * MIN - Math.floor(rand() * 40) * MIN),
      serial: `${id.split('-')[0]}${(7_300_000 + Math.floor(rand() * 2_600_000)).toString(36).toUpperCase()}`,
      ip: ipFor(i, type),
      seats: seats ? { used: seats[0], total: seats[1] } : undefined,
    };
  });

  const tickets: Ticket[] = [];
  let eventSeq = 1;
  const ev = (e: Omit<TicketEvent, 'id'>): TicketEvent => ({ id: `e${eventSeq++}`, ...e });

  // Live tickets, positioned in business time so their SLA clocks are running now.
  for (const h of handTickets) {
    const created = subtractBusinessMinutes(nowDate, h.createdBizMinAgo).getTime() - Math.floor(rand() * 50) * 1000;
    const events: TicketEvent[] = [
      ev({ type: 'created', authorId: h.requesterId, at: iso(created), visibility: 'public', body: h.description }),
    ];
    if (h.assigneeId) {
      const at = addBusinessMinutes(new Date(created), Math.max(2, (h.respondAfterMin ?? 10) - 3)).getTime();
      events.push(ev({ type: 'assigned', authorId: h.assigneeId, at: iso(at), visibility: 'public', to: h.assigneeId }));
    }
    for (const m of h.thread ?? []) {
      events.push(
        ev({
          type: m.internal ? 'note' : 'reply',
          authorId: m.authorId,
          at: iso(addBusinessMinutes(new Date(created), m.afterMin).getTime()),
          visibility: m.internal ? 'internal' : 'public',
          body: m.body,
          attachments: m.attachments,
        }),
      );
    }
    if (h.status !== 'new' && h.status !== 'open') {
      const at = h.pausedForMin ? subtractBusinessMinutes(nowDate, h.pausedForMin).getTime() : new Date(events[events.length - 1].at).getTime() + 2 * MIN;
      events.push(ev({ type: 'status', authorId: h.assigneeId ?? 'tech-priya', at: iso(at), visibility: 'public', from: 'open', to: h.status }));
    }
    if (h.escalated) {
      events.push(ev({ type: 'escalated', authorId: h.assigneeId ?? 'tech-priya', at: iso(created + 15 * MIN), visibility: 'internal', body: 'Escalated to senior technician on call.' }));
    }
    events.sort((a, b) => a.at.localeCompare(b.at));
    const firstResponseAt = h.respondAfterMin !== undefined ? iso(addBusinessMinutes(new Date(created), h.respondAfterMin).getTime()) : undefined;
    tickets.push({
      id: 0,
      companyId: h.companyId,
      subject: h.subject,
      description: h.description,
      category: h.category,
      priority: h.priority,
      status: h.status,
      requesterId: h.requesterId,
      assigneeId: h.assigneeId,
      deviceId: h.deviceId,
      createdAt: iso(created),
      updatedAt: events[events.length - 1].at,
      firstResponseAt,
      slaPausedMinutes: 0,
      pausedSince: h.pausedForMin ? iso(subtractBusinessMinutes(nowDate, h.pausedForMin).getTime()) : undefined,
      escalated: !!h.escalated,
      source: h.source ?? 'portal',
      replyCount: (h.thread ?? []).filter((m) => !m.internal).length,
      events,
    });
  }

  // Closed history for the last ~50 days: feeds the dashboard and filters.
  const companyWeights: [string, number][] = [
    ['hgm', 30],
    ['dfl', 18],
    ['sld', 16],
    ['wvs', 22],
    ['bvc', 10],
  ];
  const DAY = 24 * 60 * MIN;
  for (let daysAgo = 52; daysAgo >= 1; daysAgo--) {
    const dayBase = now - daysAgo * DAY;
    const perDay = Math.floor(rand() * 6);
    for (let k = 0; k < perDay; k++) {
      const createdGuess = new Date(dayBase - Math.floor(rand() * 9 * 60) * MIN);
      const created = subtractBusinessMinutes(createdGuess, 1).getTime() - Math.floor(rand() * 59) * 1000;
      const companyId = pickWeighted(rand, companyWeights);
      const category = pickWeighted(rand, categoryWeights);
      const priority = pickWeighted<Priority>(rand, [
        ['P1', 3],
        ['P2', 21],
        ['P3', 51],
        ['P4', 25],
      ]);
      const companyUsers = users.filter((u) => u.companyId === companyId);
      const requester = pick(rand, companyUsers);
      const other = pick(rand, companyUsers);
      const subject = pick(rand, subjectPool[category]).replace('{name}', other.name.replace(/^Dr\. /, ''));
      const target = SLA_TARGETS[priority];
      const respMet = rand() < 0.94;
      const resMet = rand() < 0.88;
      const respMin = Math.max(3, Math.round(target.response * (respMet ? 0.1 + rand() * 0.85 : 1.1 + rand() * 0.9)));
      const resMin = Math.max(respMin + 10, Math.round(target.resolution * (resMet ? 0.15 + rand() * 0.8 : 1.05 + rand() * 0.7)));
      const firstResponse = addBusinessMinutes(new Date(created), respMin).getTime();
      const resolved = addBusinessMinutes(new Date(created), resMin).getTime();
      if (resolved > now - 20 * MIN) continue;
      const assigneeId = pick(rand, TECHS);
      const closed = now - resolved > 5 * DAY;
      const events: TicketEvent[] = [
        ev({ type: 'created', authorId: requester.id, at: iso(created), visibility: 'public', body: subject + '.' }),
        ev({ type: 'assigned', authorId: assigneeId, at: iso(firstResponse - MIN), visibility: 'public', to: assigneeId }),
        ev({ type: 'reply', authorId: assigneeId, at: iso(firstResponse), visibility: 'public', body: 'Thanks, I am on it and will update you here.' }),
        ev({ type: 'status', authorId: assigneeId, at: iso(resolved), visibility: 'public', from: 'in_progress', to: 'resolved', body: 'Resolved. Reply here if anything comes back.' }),
      ];
      tickets.push({
        id: 0,
        companyId,
        subject,
        description: subject + '.',
        category,
        priority,
        status: closed ? 'closed' : 'resolved',
        requesterId: requester.id,
        assigneeId,
        createdAt: iso(created),
        updatedAt: iso(resolved),
        firstResponseAt: iso(firstResponse),
        resolvedAt: iso(resolved),
        slaPausedMinutes: 0,
        escalated: priority === 'P1',
        source: rand() < 0.62 ? 'portal' : rand() < 0.7 ? 'email' : 'phone',
        replyCount: 2,
        events,
      });
    }
  }

  tickets.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  tickets.forEach((t, i) => (t.id = 24702 + i));

  const shifted = structuredClone(companies).map((c) => {
    if (c.plan.hosting) c.plan.hosting.renews = shiftDate(c.plan.hosting.renews, now);
    return c;
  });
  return { companies: shifted, users, devices, tickets };
}
