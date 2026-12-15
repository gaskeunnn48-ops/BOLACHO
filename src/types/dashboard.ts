export type UserRole = 'view' | 'input' | 'admin';

export type ChoUnit = 'fixed' | 'mobile';
export type UnitAccess = 'both' | 'fixed' | 'mobile';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  input: 'Inputer',
  view: 'Viewer',
};

export type DataMode = 'demo' | 'live-gas' | 'live-csv';

export type ShiftCode = 'FAG' | 'FAK' | 'FAS' | 'FBE' | 'FBM' | 'FCK' | 'FCO' | 'REG';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export type DashboardTab = 'briefing' | 'overtime' | 'issue' | 'pansol' | `custom:${string}`;

export type CustomFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'time'
  | 'auto_time'
  | 'pdf'
  | 'image';

export type CustomMenuIconKey =
  | 'folder'
  | 'clipboard'
  | 'file'
  | 'check'
  | 'wrench'
  | 'users'
  | 'bookmark'
  | 'layers';

export type CustomMenuColorKey = 'royal' | 'navy' | 'sky' | 'indigo' | 'teal';

export interface CustomFieldDef {
  key: string;
  label: string;
  type: CustomFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  colIndex?: number;
}

export interface CustomMenuDef {
  id: string;
  name: string;
  sheetName: string;
  description?: string;
  unitLabel: string;
  icon: CustomMenuIconKey;
  color: CustomMenuColorKey;
  fields: CustomFieldDef[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomRecord {
  id: string;
  menuId: string;
  isoDate: string;
  dateObj: Date;
  dateKey: string;
  fullDate: string;
  periodKey: string;
  values: Record<string, string>;
  createdAt?: string;
  createdBy?: string;
  rowOrder?: number;
}

export interface CustomFileUpload {
  base64: string;
  fileName: string;
  mimeType: string;
}

export interface OvertimeRecord {
  id: string;
  isoDate: string; // YYYY-MM-DD
  dateObj: Date;
  dateKey: string; // e.g., "09 Des"
  fullDate: string; // e.g., "09 Des 2026"
  periodKey: string; // YYYY-MM
  nama: string; // UPPERCASE
  shiftCode: ShiftCode;
  shiftTime: string; // e.g., "16:00 - 18:00"
  durasi: number;
  reasonCategory: string;
  reasonDetail: string;
  createdAt?: string;
  rowOrder?: number;
}

export interface BriefingRecord {
  id: string;
  isoDate: string;
  dateObj: Date;
  dateKey: string;
  fullDate: string;
  periodKey: string;
  kategori: string;
  materi: string;
  pic: string; // UPPERCASE
  fotoUrl?: string;
  createdAt?: string;
  rowOrder?: number;
}

export interface IssueRecord {
  id: string;
  isoDate: string;
  dateObj: Date;
  dateKey: string;
  fullDate: string;
  periodKey: string;
  aplikasi: string; // UPPERCASE
  jamMulai: string; // HH:MM
  downtime: number; // minutes
  rootCause: string;
  createdAt?: string;
  rowOrder?: number;
}

export type PansolStatus = 'active' | 'expired';

export interface PansolRecord {
  id: string;
  isoDate: string;
  dateObj: Date;
  dateKey: string;
  fullDate: string;
  periodKey: string;
  jamUpload: string; // HH:MM locked at submit time
  creator: string; // UPPERCASE
  judul: string;
  pdfFileName: string;
  pdfUrl: string;
  status?: PansolStatus;
  replacedById?: string;
  replacedByJudul?: string;
  createdAt?: string;
  rowOrder?: number;
}

export interface DashboardDataset {
  overtime: OvertimeRecord[];
  briefing: BriefingRecord[];
  issues: IssueRecord[];
  pansol: PansolRecord[];
  customMenus?: CustomMenuDef[];
  customRecords?: Record<string, CustomRecord[]>;
}

export interface AppConfig {
  dataMode: DataMode;
  webhookUrl: string;
  csvUrl: string;
  spreadsheetUrl: string;
}

export interface AuthSession {
  username: string;
  role: UserRole;
  unitAccess?: UnitAccess;
  allowedMenus?: string[] | null;
  token: string;
  mode: DataMode;
  loginAt: number;
  expiresAt: number;
}

export interface AppendOvertimePayload {
  id: string;
  tipe: 'overtime';
  tanggal: string;
  nama: string;
  shiftCode: ShiftCode;
  shiftTime: string;
  durasi: number;
  reasonCategory: string;
  reasonDetail: string;
}

export interface AppendBriefingPayload {
  id: string;
  tipe: 'briefing';
  tanggal: string;
  kategori: string;
  materi: string;
  pic: string;
  fotoBase64?: string;
  fotoFileName?: string;
  fotoMimeType?: string;
}

export interface AppendIssuePayload {
  id: string;
  tipe: 'issue';
  tanggal: string;
  aplikasi: string;
  jamMulai: string;
  downtime: number;
  rootCause: string;
}

export interface AppendPansolPayload {
  id: string;
  tipe: 'pansol';
  tanggal: string;
  jamUpload: string;
  creator: string;
  judul: string;
  pdfBase64: string;
  pdfFileName: string;
  pdfMimeType: string;
  replacesPansolId?: string;
}

export interface AppendCustomPayload {
  id: string;
  tipe: 'custom';
  menuId: string;
  tanggal: string;
  values: Record<string, string>;
  files?: Record<string, CustomFileUpload>;
}

export type AppendRowPayload =
  | AppendOvertimePayload
  | AppendBriefingPayload
  | AppendIssuePayload
  | AppendPansolPayload
  | AppendCustomPayload;

export interface PendingQueueItem {
  id: string;
  createdAt: number;
  rows: AppendRowPayload[];
}

export interface ToastMessage {
  id: string;
  type: 'info' | 'success' | 'error';
  message: string;
}

export interface KpiMetrics {
  totalHours: number;
  hoursMomPct: number | null;
  prevPeriodKey: string | null;
  uniquePersonnel: number;
  totalSessions: number;
  totalBriefings: number;
  dominantBriefingCategory: string;
  totalIssues: number;
  issueDatesSummary: string;
  latestIssueDateKey: string | null;
  latestIssueApp: string | null;
  totalPansol: number;
  latestPansolDateKey: string | null;
  latestPansolCreator: string | null;
}

export interface ExecutiveSummaryData {
  topOtDateLabel: string;
  topOtHours: number;
  otDatesCount: number;
  dominantReason: string;
  dominantReasonHours: number;
  allTimeTopReason: string;
  topIssueApp: string;
  topIssueMinutes: number;
  topIssueCount: number;
  dominantBriefing: string;
  dominantBriefingCount: number;
}

export interface ManagedUser {
  username: string;
  role: UserRole;
  unitAccess?: UnitAccess;
  allowedMenus?: string[] | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpsertUserPayload {
  username: string;
  role: UserRole;
  unitAccess?: UnitAccess;
  allowedMenus?: string[] | null;
  password?: string;
  isNew?: boolean;
}

export type RecordTarget =
  | { tipe: 'overtime'; record: OvertimeRecord }
  | { tipe: 'briefing'; record: BriefingRecord }
  | { tipe: 'issue'; record: IssueRecord }
  | { tipe: 'pansol'; record: PansolRecord }
  | { tipe: 'custom'; menu: CustomMenuDef; record: CustomRecord };

export type EditTarget = RecordTarget;
export type DeleteTarget = RecordTarget;

export interface UpdateOvertimePayload {
  tanggal: string;
  nama: string;
  shiftCode: ShiftCode;
  shiftTime: string;
  durasi: number;
  reasonCategory: string;
  reasonDetail: string;
}

export interface UpdateBriefingPayload {
  tanggal: string;
  kategori: string;
  materi: string;
  pic: string;
  fotoUrl?: string;
  fotoBase64?: string;
  fotoFileName?: string;
  fotoMimeType?: string;
  clearPhoto?: boolean;
}

export interface UpdateIssuePayload {
  tanggal: string;
  aplikasi: string;
  jamMulai: string;
  downtime: number;
  rootCause: string;
}

export interface UpdatePansolPayload {
  tanggal: string;
  jamUpload: string;
  creator: string;
  judul: string;
  pdfFileName: string;
  pdfUrl?: string;
  pdfBase64?: string;
  pdfMimeType?: string;
  status?: PansolStatus;
  replacedById?: string;
  replacedByJudul?: string;
}

export interface UpdateCustomPayload {
  tanggal: string;
  values: Record<string, string>;
  files?: Record<string, CustomFileUpload>;
}

export type UpdateRecordPayload =
  | { tipe: 'overtime'; original: OvertimeRecord; updated: UpdateOvertimePayload }
  | { tipe: 'briefing'; original: BriefingRecord; updated: UpdateBriefingPayload }
  | { tipe: 'issue'; original: IssueRecord; updated: UpdateIssuePayload }
  | { tipe: 'pansol'; original: PansolRecord; updated: UpdatePansolPayload }
  | { tipe: 'custom'; menuId: string; original: CustomRecord; updated: UpdateCustomPayload };

export interface GithubConfigState {
  owner: string;
  repo: string;
  branch: string;
  hasToken: boolean;
}

export interface GithubTreeFile {
  path: string;
  sha: string;
  size: number;
}

export interface GithubCommitSummary {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

export type GithubPushMode = 'direct' | 'pr';

export interface GithubPushPayload {
  path: string;
  content?: string;
  contentBase64?: string;
  sha?: string;
  message: string;
  mode: GithubPushMode;
  baseBranch?: string;
  branchName?: string;
  prTitle?: string;
}

export interface GithubPushResult {
  ok: boolean;
  mode?: GithubPushMode;
  branch?: string;
  commitSha?: string;
  commitUrl?: string;
  fileUrl?: string;
  prNumber?: number;
  prUrl?: string;
  error?: string;
}
