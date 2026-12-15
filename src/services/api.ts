import Papa from 'papaparse';
import type {
  AppConfig,
  AppendRowPayload,
  BriefingRecord,
  ChoUnit,
  CustomMenuDef,
  CustomRecord,
  DashboardDataset,
  DeleteTarget,
  GithubCommitSummary,
  GithubConfigState,
  GithubPushPayload,
  GithubPushResult,
  GithubTreeFile,
  IssueRecord,
  ManagedUser,
  OvertimeRecord,
  PansolRecord,
  PansolStatus,
  UnitAccess,
  UpdateRecordPayload,
  UpsertUserPayload,
  UserRole,
} from '../types/dashboard';
import { parseGoogleSheetRows } from '../utils/csvParser';
import {
  formatDateKey,
  formatFullDate,
  formatIsoDate,
  formatPeriodKey,
  normalizeTimeHhMm,
  parseFlexibleDate,
} from '../utils/dates';
import { calculateOtSchedule, normalizeShiftCode } from '../utils/shifts';

export interface LoginResponse {
  ok: boolean;
  token?: string;
  user?: {
    username: string;
    role: UserRole;
    unitAccess?: UnitAccess;
    allowedMenus?: string[] | null;
  };
  loginAt?: number;
  expiresAt?: number;
  error?: string;
}

export interface ConnectionStatusResponse {
  ok: boolean;
  status?: string;
  version?: string;
  spreadsheet?: string;
  tabs?: {
    overtime: number;
    briefing: number;
    issue: number;
  };
  error?: string;
}

interface RawGasOvertime {
  id?: string;
  tanggal?: string;
  nama?: string;
  shiftCode?: string;
  shiftTime?: string;
  durasi?: number | string;
  reasonCategory?: string;
  reasonDetail?: string;
  createdAt?: string;
}

interface RawGasBriefing {
  id?: string;
  tanggal?: string;
  kategori?: string;
  materi?: string;
  pic?: string;
  fotoUrl?: string;
  createdAt?: string;
}

interface RawGasIssue {
  id?: string;
  tanggal?: string;
  aplikasi?: string;
  jamMulai?: string;
  downtime?: number | string;
  rootCause?: string;
  createdAt?: string;
}

interface RawGasPansol {
  id?: string;
  tanggal?: string;
  jamUpload?: string;
  creator?: string;
  judul?: string;
  pdfFileName?: string;
  pdfUrl?: string;
  status?: string;
  replacedById?: string;
  replacedByJudul?: string;
  createdAt?: string;
}

interface RawGasCustomRecord {
  id?: string;
  menuId?: string;
  tanggal?: string;
  values?: Record<string, string>;
  createdAt?: string;
  createdBy?: string;
}

async function postGasJson<T>(url: string, body: unknown): Promise<T> {
  if (!url) {
    throw new Error('URL Google Apps Script (/exec) belum dikonfigurasi.');
  }

  const response = await fetch(url, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: gagal menghubungi server Apps Script.`);
  }

  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Respons server bukan JSON valid. Pastikan Apps Script di-deploy sebagai Web App.');
  }
}

export async function loginLiveApi(
  config: AppConfig,
  username: string,
  password: string,
  unit: ChoUnit = 'fixed'
): Promise<LoginResponse> {
  return postGasJson<LoginResponse>(config.webhookUrl, {
    action: 'login',
    username,
    password,
    unit,
  });
}

export async function logoutLiveApi(config: AppConfig, token: string): Promise<void> {
  if (!config.webhookUrl || !token) return;
  try {
    await postGasJson(config.webhookUrl, { action: 'logout', token });
  } catch {
    // Best-effort server revocation
  }
}

export async function testConnectionApi(
  config: AppConfig
): Promise<ConnectionStatusResponse> {
  if (config.dataMode === 'live-csv') {
    if (!config.csvUrl) {
      return { ok: false, error: 'URL CSV belum diisi.' };
    }
    const separator = config.csvUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${config.csvUrl}${separator}_t=${Date.now()}`);
    if (!res.ok) {
      return { ok: false, error: `Gagal mengunduh CSV (HTTP ${res.status}).` };
    }
    const txt = await res.text();
    const parsed = Papa.parse<string[]>(txt, { header: false, skipEmptyLines: true });
    return {
      ok: true,
      status: 'ok',
      spreadsheet: 'Google Sheets Published CSV',
      tabs: {
        overtime: parsed.data.length,
        briefing: 0,
        issue: 0,
      },
    };
  }

  if (!config.webhookUrl) {
    return { ok: false, error: 'URL Google Apps Script (/exec) belum diisi.' };
  }

  const separator = config.webhookUrl.includes('?') ? '&' : '?';
  const res = await fetch(`${config.webhookUrl}${separator}action=status&_t=${Date.now()}`, {
    method: 'GET',
    redirect: 'follow',
  });
  if (!res.ok) {
    return { ok: false, error: `HTTP ${res.status} dari Apps Script.` };
  }
  return (await res.json()) as ConnectionStatusResponse;
}

function hydrateGasDataset(raw: {
  overtime?: RawGasOvertime[];
  briefing?: RawGasBriefing[];
  issues?: RawGasIssue[];
  pansol?: RawGasPansol[];
  customMenus?: CustomMenuDef[];
  customRecords?: Record<string, RawGasCustomRecord[]>;
}): DashboardDataset {
  const overtime: OvertimeRecord[] = [];
  (raw.overtime || []).forEach((item, idx) => {
    const dt = parseFlexibleDate(item.tanggal || '');
    if (!dt || !item.nama) return;
    const shiftCode = normalizeShiftCode(item.shiftCode || 'REG');
    const durasi = Number(item.durasi) || 0;
    overtime.push({
      id: item.id || `gas-ot-${idx}`,
      isoDate: formatIsoDate(dt),
      dateObj: dt,
      dateKey: formatDateKey(dt),
      fullDate: formatFullDate(dt),
      periodKey: formatPeriodKey(dt),
      nama: String(item.nama).trim().toUpperCase(),
      shiftCode,
      shiftTime: String(item.shiftTime || '').trim() || calculateOtSchedule(shiftCode, durasi),
      durasi,
      reasonCategory: String(item.reasonCategory || 'Lain Lain'),
      reasonDetail: String(item.reasonDetail || ''),
      createdAt: item.createdAt ? String(item.createdAt) : undefined,
      rowOrder: idx,
    });
  });

  const briefing: BriefingRecord[] = [];
  (raw.briefing || []).forEach((item, idx) => {
    const dt = parseFlexibleDate(item.tanggal || '');
    if (!dt) return;
    briefing.push({
      id: item.id || `gas-br-${idx}`,
      isoDate: formatIsoDate(dt),
      dateObj: dt,
      dateKey: formatDateKey(dt),
      fullDate: formatFullDate(dt),
      periodKey: formatPeriodKey(dt),
      kategori: String(item.kategori || 'Lain Lain'),
      materi: String(item.materi || ''),
      pic: String(item.pic || 'CHO TEAM').toUpperCase(),
      fotoUrl: item.fotoUrl ? String(item.fotoUrl) : undefined,
      createdAt: item.createdAt ? String(item.createdAt) : undefined,
      rowOrder: idx,
    });
  });

  const issues: IssueRecord[] = [];
  (raw.issues || []).forEach((item, idx) => {
    const dt = parseFlexibleDate(item.tanggal || '');
    if (!dt) return;
    issues.push({
      id: item.id || `gas-is-${idx}`,
      isoDate: formatIsoDate(dt),
      dateObj: dt,
      dateKey: formatDateKey(dt),
      fullDate: formatFullDate(dt),
      periodKey: formatPeriodKey(dt),
      aplikasi: String(item.aplikasi || 'LAIN - LAIN').toUpperCase(),
      jamMulai: normalizeTimeHhMm(item.jamMulai, '00:00'),
      downtime: parseInt(String(item.downtime || 0), 10) || 0,
      rootCause: String(item.rootCause || ''),
      createdAt: item.createdAt ? String(item.createdAt) : undefined,
      rowOrder: idx,
    });
  });

  const pansol: PansolRecord[] = [];
  (raw.pansol || []).forEach((item, idx) => {
    const dt = parseFlexibleDate(item.tanggal || '');
    if (!dt) return;
    pansol.push({
      id: item.id || `gas-pa-${idx}`,
      isoDate: formatIsoDate(dt),
      dateObj: dt,
      dateKey: formatDateKey(dt),
      fullDate: formatFullDate(dt),
      periodKey: formatPeriodKey(dt),
      jamUpload: normalizeTimeHhMm(item.jamUpload, '00:00'),
      creator: String(item.creator || 'CHO TEAM').trim().toUpperCase(),
      judul: String(item.judul || ''),
      pdfFileName: String(item.pdfFileName || 'dokumen.pdf'),
      pdfUrl: item.pdfUrl ? String(item.pdfUrl) : '',
      status:
        String(item.status || '').trim().toLowerCase() === 'expired'
          ? 'expired'
          : 'active',
      replacedById: item.replacedById ? String(item.replacedById).trim() : '',
      replacedByJudul: item.replacedByJudul
        ? String(item.replacedByJudul).trim()
        : '',
      createdAt: item.createdAt ? String(item.createdAt) : undefined,
      rowOrder: idx,
    });
  });

  const customMenus: CustomMenuDef[] = Array.isArray(raw.customMenus)
    ? raw.customMenus
    : [];
  const customRecords: Record<string, CustomRecord[]> = {};
  const rawCustomRecords = raw.customRecords || {};

  customMenus.forEach((menu) => {
    const list = Array.isArray(rawCustomRecords[menu.id])
      ? rawCustomRecords[menu.id]
      : [];
    const hydratedList: CustomRecord[] = [];
    list.forEach((item, idx) => {
      const dt = parseFlexibleDate(item.tanggal || '');
      if (!dt) return;
      const normalizedValues: Record<string, string> = { ...(item.values || {}) };
      menu.fields.forEach((f) => {
        if ((f.type === 'time' || f.type === 'auto_time') && normalizedValues[f.key]) {
          normalizedValues[f.key] = normalizeTimeHhMm(normalizedValues[f.key], '');
        }
      });
      hydratedList.push({
        id: item.id || `gas-cm-${menu.id}-${idx}`,
        menuId: menu.id,
        isoDate: formatIsoDate(dt),
        dateObj: dt,
        dateKey: formatDateKey(dt),
        fullDate: formatFullDate(dt),
        periodKey: formatPeriodKey(dt),
        values: normalizedValues,
        createdAt: item.createdAt,
        createdBy: item.createdBy,
        rowOrder: idx,
      });
    });
    customRecords[menu.id] = hydratedList;
  });

  return { overtime, briefing, issues, pansol, customMenus, customRecords };
}

export async function fetchCsvDataset(csvUrl: string): Promise<DashboardDataset> {
  if (!csvUrl) {
    throw new Error('URL Google Sheets CSV belum dikonfigurasi.');
  }
  const separator = csvUrl.includes('?') ? '&' : '?';
  const response = await fetch(`${csvUrl}${separator}_t=${Date.now()}`);
  if (!response.ok) {
    throw new Error(`Gagal memuat CSV Google Sheets (HTTP ${response.status}).`);
  }
  const csvText = await response.text();
  const parsed = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: true,
  });
  return parseGoogleSheetRows(parsed.data);
}

export async function fetchLiveDashboardData(
  config: AppConfig,
  token: string,
  unit: ChoUnit = 'fixed',
  onPermissionsSync?: (allowedMenus: string[] | null) => void
): Promise<DashboardDataset> {
  if (config.dataMode === 'live-csv') {
    return fetchCsvDataset(config.csvUrl);
  }

  if (config.webhookUrl && token && token !== 'legacy-csv-session') {
    const res = await postGasJson<{
      ok: boolean;
      unit?: ChoUnit;
      allowedMenus?: string[] | null;
      data?: {
        overtime?: RawGasOvertime[];
        briefing?: RawGasBriefing[];
        issues?: RawGasIssue[];
        pansol?: RawGasPansol[];
        customMenus?: CustomMenuDef[];
        customRecords?: Record<string, RawGasCustomRecord[]>;
      };
      error?: string;
    }>(config.webhookUrl, {
      action: 'getData',
      token,
      unit,
    });

    if (res.ok && res.data) {
      if (unit === 'mobile' && res.unit !== 'mobile') {
        throw new Error(
          'Backend Google Apps Script belum mendukung unit CHO Mobile (butuh Code.gs v2.9). Silakan salin Code.gs v2.9 ke Apps Script Editor lalu Deploy → Manage deployments → Edit → New version.'
        );
      }
      if (res.allowedMenus !== undefined) {
        onPermissionsSync?.(res.allowedMenus);
      }
      return hydrateGasDataset(res.data);
    }

    if (config.csvUrl) {
      return fetchCsvDataset(config.csvUrl);
    }
    throw new Error(res.error || 'Gagal memuat data dari Apps Script.');
  }

  if (config.csvUrl) {
    return fetchCsvDataset(config.csvUrl);
  }

  throw new Error('Belum ada endpoint Apps Script atau URL CSV yang dikonfigurasi.');
}

export async function appendRowsApi(
  config: AppConfig,
  token: string,
  rows: AppendRowPayload[],
  unit: ChoUnit = 'fixed'
): Promise<{ ok: boolean; inserted?: number; error?: string }> {
  const unitSource =
    unit === 'mobile'
      ? 'Operational Dashboard CHO MOBILE'
      : 'Operational Dashboard CHO FIXED';
  if (config.dataMode === 'live-csv') {
    if (!config.webhookUrl) {
      throw new Error('URL Apps Script (/exec) belum dikonfigurasi.');
    }
    await fetch(config.webhookUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        source: unitSource,
        unit,
        timestamp: new Date().toISOString(),
        rows,
      }),
    });
    return { ok: true, inserted: rows.length };
  }

  return postGasJson<{ ok: boolean; inserted?: number; error?: string }>(
    config.webhookUrl,
    {
      action: 'append',
      token,
      unit,
      source: `${unitSource} v2`,
      timestamp: new Date().toISOString(),
      rows,
    }
  );
}

export async function deleteOvertimeApi(
  config: AppConfig,
  token: string,
  target: OvertimeRecord,
  unit: ChoUnit = 'fixed'
): Promise<{ ok: boolean; deleted?: number; error?: string }> {
  const unitSource =
    unit === 'mobile'
      ? 'Operational Dashboard CHO MOBILE'
      : 'Operational Dashboard CHO FIXED';
  if (config.dataMode === 'live-csv') {
    if (!config.webhookUrl) {
      throw new Error('URL Apps Script (/exec) belum dikonfigurasi.');
    }
    await fetch(config.webhookUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'delete',
        unit,
        source: unitSource,
        timestamp: new Date().toISOString(),
        target: {
          id: target.id,
          nama: target.nama,
          tanggal: target.isoDate,
          fullDate: target.fullDate,
          shiftCode: target.shiftCode,
          durasi: target.durasi,
          reasonCategory: target.reasonCategory,
        },
      }),
    });
    return { ok: true, deleted: 1 };
  }

  return postGasJson<{ ok: boolean; deleted?: number; error?: string }>(
    config.webhookUrl,
    {
      action: 'deleteOvertime',
      token,
      unit,
      source: `${unitSource} v2`,
      timestamp: new Date().toISOString(),
      target: {
        id: target.id,
        nama: target.nama,
        tanggal: target.isoDate,
        fullDate: target.fullDate,
        shiftCode: target.shiftCode,
        durasi: target.durasi,
        reasonCategory: target.reasonCategory,
      },
    }
  );
}

function serializeRecordSummary(target: DeleteTarget | UpdateRecordPayload) {
  if (target.tipe === 'overtime') {
    const r = 'record' in target ? target.record : target.original;
    return {
      id: r.id,
      nama: r.nama,
      tanggal: r.isoDate,
      shiftCode: r.shiftCode,
      durasi: r.durasi,
      reasonCategory: r.reasonCategory,
    };
  }
  if (target.tipe === 'briefing') {
    const r = 'record' in target ? target.record : target.original;
    return {
      id: r.id,
      tanggal: r.isoDate,
      kategori: r.kategori,
      pic: r.pic,
      materi: r.materi,
    };
  }
  if (target.tipe === 'issue') {
    const r = 'record' in target ? target.record : target.original;
    return {
      id: r.id,
      tanggal: r.isoDate,
      aplikasi: r.aplikasi,
      downtime: r.downtime,
      rootCause: r.rootCause,
    };
  }
  if (target.tipe === 'pansol') {
    const r = 'record' in target ? target.record : target.original;
    return {
      id: r.id,
      tanggal: r.isoDate,
      creator: r.creator,
      judul: r.judul,
    };
  }
  const r = 'record' in target ? target.record : target.original;
  return {
    id: r.id,
    menuId: r.menuId,
    tanggal: r.isoDate,
  };
}

export async function updateRecordApi(
  config: AppConfig,
  token: string,
  payload: UpdateRecordPayload,
  unit: ChoUnit = 'fixed'
): Promise<{ ok: boolean; updated?: number; error?: string }> {
  return postGasJson<{ ok: boolean; updated?: number; error?: string }>(
    config.webhookUrl,
    {
      action: 'updateRecord',
      token,
      unit,
      tipe: payload.tipe,
      menuId: payload.tipe === 'custom' ? payload.menuId : undefined,
      id: payload.original.id,
      original: serializeRecordSummary(payload),
      record: payload.updated,
    }
  );
}

export async function deleteRecordApi(
  config: AppConfig,
  token: string,
  target: DeleteTarget,
  unit: ChoUnit = 'fixed'
): Promise<{ ok: boolean; deleted?: number; error?: string }> {
  if (config.dataMode === 'live-csv' && target.tipe === 'overtime') {
    return deleteOvertimeApi(config, token, target.record, unit);
  }
  return postGasJson<{ ok: boolean; deleted?: number; error?: string }>(
    config.webhookUrl,
    {
      action: 'deleteRecord',
      token,
      unit,
      tipe: target.tipe,
      menuId: target.tipe === 'custom' ? target.menu.id : undefined,
      target: serializeRecordSummary(target),
    }
  );
}

export interface UsersResponse {
  ok: boolean;
  users?: ManagedUser[];
  error?: string;
}

export async function listUsersApi(
  config: AppConfig,
  token: string
): Promise<UsersResponse> {
  return postGasJson<UsersResponse>(config.webhookUrl, {
    action: 'listUsers',
    token,
  });
}

export async function upsertUserApi(
  config: AppConfig,
  token: string,
  payload: UpsertUserPayload
): Promise<UsersResponse> {
  return postGasJson<UsersResponse>(config.webhookUrl, {
    action: 'upsertUser',
    token,
    ...payload,
  });
}

export async function deleteUserApi(
  config: AppConfig,
  token: string,
  username: string
): Promise<UsersResponse> {
  return postGasJson<UsersResponse>(config.webhookUrl, {
    action: 'deleteUser',
    token,
    username,
  });
}

export interface GithubConfigResponse {
  ok: boolean;
  config?: GithubConfigState;
  error?: string;
}

export async function getGithubConfigApi(
  config: AppConfig,
  token: string
): Promise<GithubConfigResponse> {
  return postGasJson<GithubConfigResponse>(config.webhookUrl, {
    action: 'getGithubConfig',
    token,
  });
}

export async function saveGithubConfigApi(
  config: AppConfig,
  token: string,
  payload: {
    owner: string;
    repo: string;
    branch: string;
    githubToken?: string;
    clearToken?: boolean;
  }
): Promise<GithubConfigResponse> {
  return postGasJson<GithubConfigResponse>(config.webhookUrl, {
    action: 'saveGithubConfig',
    token,
    owner: payload.owner,
    repo: payload.repo,
    branch: payload.branch,
    githubToken: payload.githubToken,
    clearToken: payload.clearToken,
  });
}

export interface GithubFilesResponse {
  ok: boolean;
  branch?: string;
  files?: GithubTreeFile[];
  commits?: GithubCommitSummary[];
  error?: string;
}

export async function listGithubFilesApi(
  config: AppConfig,
  token: string,
  branch?: string
): Promise<GithubFilesResponse> {
  return postGasJson<GithubFilesResponse>(config.webhookUrl, {
    action: 'listGithubFiles',
    token,
    branch,
  });
}

export interface GithubFileContentResponse {
  ok: boolean;
  path?: string;
  sha?: string;
  size?: number;
  content?: string;
  isBinary?: boolean;
  htmlUrl?: string;
  error?: string;
}

export async function getGithubFileApi(
  config: AppConfig,
  token: string,
  path: string,
  branch?: string
): Promise<GithubFileContentResponse> {
  return postGasJson<GithubFileContentResponse>(config.webhookUrl, {
    action: 'getGithubFile',
    token,
    path,
    branch,
  });
}

export async function pushGithubCommitApi(
  config: AppConfig,
  token: string,
  payload: GithubPushPayload
): Promise<GithubPushResult> {
  return postGasJson<GithubPushResult>(config.webhookUrl, {
    action: 'pushGithubCommit',
    token,
    ...payload,
  });
}

export interface CustomMenuMutationResponse {
  ok: boolean;
  menu?: CustomMenuDef;
  menus?: CustomMenuDef[];
  error?: string;
}

function translateLegacyAppsScriptError(errorMsg?: string): string | undefined {
  if (!errorMsg) return errorMsg;
  if (errorMsg.includes('Action POST tidak dikenal')) {
    return 'Backend Google Apps Script belum versi terbaru (butuh Code.gs v2.9). Silakan salin Code.gs terbaru ke Apps Script Editor lalu Deploy → Manage deployments → Edit → New version.';
  }
  return errorMsg;
}

export async function updatePansolStatusApi(
  config: AppConfig,
  token: string,
  payload: {
    id: string;
    status: PansolStatus;
    replacedById?: string;
    replacedByJudul?: string;
  },
  unit: ChoUnit = 'fixed'
): Promise<{ ok: boolean; updated?: number; error?: string }> {
  const res = await postGasJson<{ ok: boolean; updated?: number; error?: string }>(
    config.webhookUrl,
    {
      action: 'updatePansolStatus',
      token,
      unit,
      id: payload.id,
      status: payload.status,
      replacedById: payload.replacedById || '',
      replacedByJudul: payload.replacedByJudul || '',
    }
  );
  return {
    ...res,
    error: translateLegacyAppsScriptError(res.error),
  };
}

export async function saveCustomMenuApi(
  config: AppConfig,
  token: string,
  menu: CustomMenuDef,
  unit: ChoUnit = 'fixed'
): Promise<CustomMenuMutationResponse> {
  const res = await postGasJson<CustomMenuMutationResponse>(config.webhookUrl, {
    action: 'saveCustomMenu',
    token,
    unit,
    menu,
  });
  return {
    ...res,
    error: translateLegacyAppsScriptError(res.error),
  };
}

export async function deleteCustomMenuApi(
  config: AppConfig,
  token: string,
  menuId: string,
  deleteSheet = false,
  unit: ChoUnit = 'fixed'
): Promise<CustomMenuMutationResponse> {
  const res = await postGasJson<CustomMenuMutationResponse>(config.webhookUrl, {
    action: 'deleteCustomMenu',
    token,
    unit,
    menuId,
    deleteSheet,
  });
  return {
    ...res,
    error: translateLegacyAppsScriptError(res.error),
  };
}
