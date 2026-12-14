import type {
  AppConfig,
  AuthSession,
  ChoUnit,
  DashboardDataset,
  DataMode,
  PendingQueueItem,
} from '../types/dashboard';
import { createInitialDemoDataset } from '../data/demoData';
import { parseFlexibleDate } from '../utils/dates';

export const SESSION_STORAGE_KEY = 'cho_session_v2';
export const CONFIG_STORAGE_KEY = 'cho_config_v5';
export const DEMO_DATA_STORAGE_KEY = 'cho_demo_data_v2';
export const PENDING_QUEUE_STORAGE_KEY = 'cho_pending_queue_v2';
export const CUSTOM_LOGO_STORAGE_KEY = 'cho_custom_logo_v2';
export const UNIT_STORAGE_KEY = 'cho_active_unit_v1';

export const SESSION_TIMEOUT_MS = 4 * 60 * 60 * 1000; // 4 hours

export const DEFAULT_LIVE_CSV_URL = '';

export const DEFAULT_LIVE_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbw95iWlkCHpeYdrP_ehwqrFpLaM65hV08xZ9tB6nBK5h4IW2o-wjdlHImHO9KG-vMvl9Q/exec';

export const DEFAULT_LIVE_SPREADSHEET_URL =
  'https://docs.google.com/spreadsheets/d/1mGnZE6piyLV1K-JqZGmPMCy2phWypWd7o8Z0nWBOU3w/edit?gid=1909523920#gid=1909523920';

const LEGACY_KEYS = [
  'cho_local_added',
  'cho_pending_sheet_queue',
  'cho_deleted_overtime_keys',
  'cho_webhook_url',
  'cho_gateway_user',
  'cho_gateway_login_at',
  'cho_gateway_multi_session_v1',
  'cho_config_v2',
  'cho_config_v3',
  'cho_config_v4',
];

export function cleanupLegacyStorage(): void {
  try {
    LEGACY_KEYS.forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
  } catch {
    // Ignore storage access errors in restricted embeds
  }
}

export function getDefaultConfig(): AppConfig {
  const envMode = String(import.meta.env.VITE_DATA_MODE || 'live-gas') as DataMode;
  const validMode: DataMode =
    envMode === 'live-gas' || envMode === 'live-csv' || envMode === 'demo'
      ? envMode
      : 'live-gas';

  return {
    dataMode: validMode,
    webhookUrl:
      String(import.meta.env.VITE_APPS_SCRIPT_URL || '').trim() ||
      DEFAULT_LIVE_WEBHOOK_URL,
    csvUrl:
      String(import.meta.env.VITE_CSV_URL || '').trim() || DEFAULT_LIVE_CSV_URL,
    spreadsheetUrl:
      String(import.meta.env.VITE_SPREADSHEET_URL || '').trim() ||
      DEFAULT_LIVE_SPREADSHEET_URL,
  };
}

export function loadConfig(): AppConfig {
  const defaults = getDefaultConfig();
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppConfig>;
    return {
      dataMode:
        parsed.dataMode === 'live-gas' ||
        parsed.dataMode === 'live-csv' ||
        parsed.dataMode === 'demo'
          ? parsed.dataMode
          : defaults.dataMode,
      webhookUrl:
        typeof parsed.webhookUrl === 'string' && parsed.webhookUrl.trim()
          ? parsed.webhookUrl
          : defaults.webhookUrl,
      csvUrl:
        typeof parsed.csvUrl === 'string' && parsed.csvUrl.trim()
          ? parsed.csvUrl
          : defaults.csvUrl,
      spreadsheetUrl:
        typeof parsed.spreadsheetUrl === 'string' && parsed.spreadsheetUrl.trim()
          ? parsed.spreadsheetUrl
          : defaults.spreadsheetUrl,
    };
  } catch {
    return defaults;
  }
}

export function saveConfigToStorage(config: AppConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore quota errors
  }
}

export function loadSession(): AuthSession | null {
  try {
    const storages: Array<{ store: Storage }> = [
      { store: sessionStorage },
      { store: localStorage },
    ];
    for (const { store } of storages) {
      const raw = store.getItem(SESSION_STORAGE_KEY);
      if (!raw) continue;
      const session = JSON.parse(raw) as AuthSession;
      if (!session || !session.role || !session.expiresAt) {
        store.removeItem(SESSION_STORAGE_KEY);
        continue;
      }
      if (Date.now() > session.expiresAt) {
        store.removeItem(SESSION_STORAGE_KEY);
        continue;
      }
      return session;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(
  session: AuthSession | null,
  remember = true
): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    if (session) {
      const target = remember ? localStorage : sessionStorage;
      target.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore quota errors
  }
}

function rehydrateDates(raw: DashboardDataset): DashboardDataset {
  const rawCustomRecords = raw.customRecords || {};
  const customRecords: NonNullable<DashboardDataset['customRecords']> = {};
  Object.keys(rawCustomRecords).forEach((menuId) => {
    customRecords[menuId] = (rawCustomRecords[menuId] || []).map((r) => ({
      ...r,
      dateObj: parseFlexibleDate(r.isoDate) ?? new Date(r.dateObj),
    }));
  });

  return {
    overtime: (raw.overtime || []).map((r) => ({
      ...r,
      dateObj: parseFlexibleDate(r.isoDate) ?? new Date(r.dateObj),
    })),
    briefing: (raw.briefing || []).map((r) => ({
      ...r,
      dateObj: parseFlexibleDate(r.isoDate) ?? new Date(r.dateObj),
    })),
    issues: (raw.issues || []).map((r) => ({
      ...r,
      dateObj: parseFlexibleDate(r.isoDate) ?? new Date(r.dateObj),
    })),
    pansol: (raw.pansol || []).map((r) => ({
      ...r,
      dateObj: parseFlexibleDate(r.isoDate) ?? new Date(r.dateObj),
    })),
    customMenus: Array.isArray(raw.customMenus) ? raw.customMenus : [],
    customRecords,
  };
}

function getUnitDemoKey(unit: ChoUnit = 'fixed'): string {
  return unit === 'mobile' ? `${DEMO_DATA_STORAGE_KEY}_mobile` : DEMO_DATA_STORAGE_KEY;
}

function getUnitQueueKey(unit: ChoUnit = 'fixed'): string {
  return unit === 'mobile'
    ? `${PENDING_QUEUE_STORAGE_KEY}_mobile`
    : PENDING_QUEUE_STORAGE_KEY;
}

function createUnitDemoSeed(unit: ChoUnit = 'fixed'): DashboardDataset {
  if (unit === 'mobile') {
    return {
      overtime: [],
      briefing: [],
      issues: [],
      pansol: [],
      customMenus: [],
      customRecords: {},
    };
  }
  return createInitialDemoDataset();
}

export function loadSelectedUnit(): ChoUnit {
  try {
    const raw = localStorage.getItem(UNIT_STORAGE_KEY);
    return raw === 'mobile' ? 'mobile' : 'fixed';
  } catch {
    return 'fixed';
  }
}

export function saveSelectedUnit(unit: ChoUnit): void {
  try {
    localStorage.setItem(UNIT_STORAGE_KEY, unit);
  } catch {
    // Ignore quota errors
  }
}

export function loadDemoDataset(unit: ChoUnit = 'fixed'): DashboardDataset {
  try {
    const raw = localStorage.getItem(getUnitDemoKey(unit));
    if (!raw) {
      const seed = createUnitDemoSeed(unit);
      saveDemoDataset(seed, unit);
      return seed;
    }
    const parsed = JSON.parse(raw) as DashboardDataset;
    return rehydrateDates(parsed);
  } catch {
    return createUnitDemoSeed(unit);
  }
}

export function saveDemoDataset(
  dataset: DashboardDataset,
  unit: ChoUnit = 'fixed'
): void {
  try {
    localStorage.setItem(getUnitDemoKey(unit), JSON.stringify(dataset));
  } catch {
    // Ignore quota errors
  }
}

export function resetDemoDataset(unit: ChoUnit = 'fixed'): DashboardDataset {
  const seed = createUnitDemoSeed(unit);
  saveDemoDataset(seed, unit);
  return seed;
}

export function loadPendingQueue(unit: ChoUnit = 'fixed'): PendingQueueItem[] {
  try {
    const raw = localStorage.getItem(getUnitQueueKey(unit));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePendingQueue(
  items: PendingQueueItem[],
  unit: ChoUnit = 'fixed'
): void {
  try {
    localStorage.setItem(getUnitQueueKey(unit), JSON.stringify(items));
  } catch {
    // Ignore quota errors
  }
}

export function loadCustomLogo(): string | null {
  try {
    return localStorage.getItem(CUSTOM_LOGO_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveCustomLogo(dataUrl: string | null): void {
  try {
    if (!dataUrl) {
      localStorage.removeItem(CUSTOM_LOGO_STORAGE_KEY);
    } else {
      localStorage.setItem(CUSTOM_LOGO_STORAGE_KEY, dataUrl);
    }
  } catch {
    // Ignore quota errors
  }
}
