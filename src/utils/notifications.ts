import type { ChoUnit, DashboardDataset, DashboardTab } from '../types/dashboard';
import { extractBriefingPreview } from './briefingFormat';

export interface DashboardNotification {
  id: string;
  recordId: string;
  tab: DashboardTab;
  moduleLabel: string;
  title: string;
  subtitle: string;
  periodKey: string;
  detectedAt: number;
  read: boolean;
}

const SEEN_IDS_KEY_PREFIX = 'cho_seen_record_ids_v1_';
const PANSOL_STATUS_KEY_PREFIX = 'cho_pansol_status_v1_';
const NOTIFS_KEY_PREFIX = 'cho_notifications_v1_';
const SOUND_PREF_KEY = 'cho_notif_sound_v1';
const MAX_STORED_SEEN_IDS = 1500;
const MAX_STORED_NOTIFICATIONS = 30;

function normalizeUserKey(username: string): string {
  const cleaned = String(username || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_');
  return cleaned || 'anon';
}

function getScopedUserKey(username: string, unit: ChoUnit = 'fixed'): string {
  const userKey = normalizeUserKey(username);
  return unit === 'fixed' ? userKey : `${userKey}_${unit}`;
}

export function extractAllRecordIds(dataset: DashboardDataset): Set<string> {
  const ids = new Set<string>();
  dataset.briefing.forEach((r) => {
    if (r.id) ids.add(`briefing:${r.id}`);
  });
  dataset.overtime.forEach((r) => {
    if (r.id) ids.add(`overtime:${r.id}`);
  });
  dataset.issues.forEach((r) => {
    if (r.id) ids.add(`issue:${r.id}`);
  });
  (dataset.pansol || []).forEach((r) => {
    if (r.id) ids.add(`pansol:${r.id}`);
  });
  Object.entries(dataset.customRecords || {}).forEach(([menuId, list]) => {
    (list || []).forEach((r) => {
      if (r.id) ids.add(`custom:${menuId}:${r.id}`);
    });
  });
  return ids;
}

export function extractPayloadTrackingKeys(
  rows: Array<{ id: string; tipe: string; menuId?: string }>
): string[] {
  return rows
    .filter((r) => Boolean(r.id))
    .map((r) =>
      r.tipe === 'custom' && r.menuId
        ? `custom:${r.menuId}:${r.id}`
        : `${r.tipe}:${r.id}`
    );
}

export function detectNewRecordNotifications(
  dataset: DashboardDataset,
  seenIds: Set<string>,
  detectedAt = Date.now()
): DashboardNotification[] {
  const created: Array<DashboardNotification & { sortKey: string }> = [];

  dataset.briefing.forEach((b) => {
    const key = `briefing:${b.id}`;
    if (!b.id || seenIds.has(key)) return;
    const preview = extractBriefingPreview(b.materi);
    created.push({
      id: `notif-${key}-${detectedAt}`,
      recordId: key,
      tab: 'briefing',
      moduleLabel: 'Briefing',
      title: preview.headline || `Briefing ${b.fullDate}`,
      subtitle: `${b.fullDate} · ${b.kategori} · PIC: ${b.pic}`,
      periodKey: b.periodKey,
      detectedAt,
      read: false,
      sortKey: `${b.isoDate} 23:59`,
    });
  });

  dataset.overtime.forEach((o) => {
    const key = `overtime:${o.id}`;
    if (!o.id || seenIds.has(key)) return;
    created.push({
      id: `notif-${key}-${detectedAt}`,
      recordId: key,
      tab: 'overtime',
      moduleLabel: 'Overtime',
      title: `${o.nama} • ${o.durasi} jam`,
      subtitle: `${o.fullDate} · Shift ${o.shiftCode} · ${o.reasonCategory}`,
      periodKey: o.periodKey,
      detectedAt,
      read: false,
      sortKey: `${o.isoDate} 12:00`,
    });
  });

  dataset.issues.forEach((iss) => {
    const key = `issue:${iss.id}`;
    if (!iss.id || seenIds.has(key)) return;
    created.push({
      id: `notif-${key}-${detectedAt}`,
      recordId: key,
      tab: 'issue',
      moduleLabel: 'Log Gangguan',
      title: `${iss.aplikasi} — ${iss.downtime} menit`,
      subtitle: `${iss.fullDate} · ${iss.jamMulai}${
        iss.rootCause ? ` · ${iss.rootCause}` : ''
      }`,
      periodKey: iss.periodKey,
      detectedAt,
      read: false,
      sortKey: `${iss.isoDate} ${iss.jamMulai || '00:00'}`,
    });
  });

  (dataset.pansol || []).forEach((p) => {
    const key = `pansol:${p.id}`;
    if (!p.id || seenIds.has(key)) return;
    created.push({
      id: `notif-${key}-${detectedAt}`,
      recordId: key,
      tab: 'pansol',
      moduleLabel: 'Pansol',
      title: p.judul || p.pdfFileName,
      subtitle: `${p.fullDate} · ${p.jamUpload} WIB · Creator: ${p.creator}`,
      periodKey: p.periodKey,
      detectedAt,
      read: false,
      sortKey: `${p.isoDate} ${p.jamUpload || '00:00'}`,
    });
  });

  const menus = dataset.customMenus || [];
  const customRecords = dataset.customRecords || {};
  menus.forEach((menu) => {
    const list = customRecords[menu.id] || [];
    const primaryField = menu.fields.find(
      (f) => f.type !== 'pdf' && f.type !== 'image' && f.type !== 'auto_time'
    );
    list.forEach((rec) => {
      const key = `custom:${menu.id}:${rec.id}`;
      if (!rec.id || seenIds.has(key)) return;
      const headline =
        (primaryField && rec.values[primaryField.key]) ||
        `${menu.name} (${rec.fullDate})`;
      created.push({
        id: `notif-${key}-${detectedAt}`,
        recordId: key,
        tab: `custom:${menu.id}`,
        moduleLabel: menu.name,
        title: String(headline),
        subtitle: `${rec.fullDate}${rec.createdBy ? ` · Oleh ${rec.createdBy}` : ''}`,
        periodKey: rec.periodKey,
        detectedAt,
        read: false,
        sortKey: `${rec.isoDate} 18:00`,
      });
    });
  });

  return created
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
    .map(({ sortKey: _ignored, ...rest }) => rest);
}

export function extractPansolStatusMap(
  dataset: DashboardDataset
): Record<string, string> {
  const map: Record<string, string> = {};
  (dataset.pansol || []).forEach((p) => {
    if (!p.id) return;
    const status = p.status === 'expired' ? 'expired' : 'active';
    map[p.id] = `${status}|${p.replacedById || ''}|${p.replacedByJudul || ''}`;
  });
  return map;
}

export function detectPansolStatusChangeNotifications(
  dataset: DashboardDataset,
  prevMap: Record<string, string>,
  detectedAt = Date.now()
): DashboardNotification[] {
  const created: DashboardNotification[] = [];
  (dataset.pansol || []).forEach((p) => {
    if (!p.id || p.status !== 'expired') return;
    const currentSig = `${p.status}|${p.replacedById || ''}|${p.replacedByJudul || ''}`;
    if (prevMap[p.id] === currentSig) return;

    const replacementJudul = (p.replacedByJudul || '').trim();
    if (replacementJudul) {
      created.push({
        id: `notif-pansol-upd-${p.id}-${detectedAt}`,
        recordId: `pansol-status:${p.id}:${currentSig}`,
        tab: 'pansol',
        moduleLabel: 'Pansol Terupdate',
        title: `${p.judul} → ${replacementJudul}`,
        subtitle: `Konten "${p.judul}" sudah expired dan digantikan menjadi "${replacementJudul}"`,
        periodKey: p.periodKey,
        detectedAt,
        read: false,
      });
    } else {
      created.push({
        id: `notif-pansol-exp-${p.id}-${detectedAt}`,
        recordId: `pansol-status:${p.id}:${currentSig}`,
        tab: 'pansol',
        moduleLabel: 'Pansol Expired',
        title: `"${p.judul}" ditandai Expired`,
        subtitle: `${p.fullDate} · Creator: ${p.creator}`,
        periodKey: p.periodKey,
        detectedAt,
        read: false,
      });
    }
  });
  return created;
}

export function loadPansolStatusMap(
  username: string,
  unit: ChoUnit = 'fixed'
): Record<string, string> | null {
  try {
    const raw = localStorage.getItem(
      `${PANSOL_STATUS_KEY_PREFIX}${getScopedUserKey(username, unit)}`
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : null;
  } catch {
    return null;
  }
}

export function savePansolStatusMap(
  username: string,
  map: Record<string, string>,
  unit: ChoUnit = 'fixed'
): void {
  try {
    localStorage.setItem(
      `${PANSOL_STATUS_KEY_PREFIX}${getScopedUserKey(username, unit)}`,
      JSON.stringify(map)
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadSeenRecordIds(
  username: string,
  unit: ChoUnit = 'fixed'
): Set<string> | null {
  try {
    const raw = localStorage.getItem(
      `${SEEN_IDS_KEY_PREFIX}${getScopedUserKey(username, unit)}`
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return new Set(parsed.map(String));
  } catch {
    return null;
  }
}

export function saveSeenRecordIds(
  username: string,
  ids: Set<string>,
  unit: ChoUnit = 'fixed'
): void {
  try {
    const list = Array.from(ids).slice(-MAX_STORED_SEEN_IDS);
    localStorage.setItem(
      `${SEEN_IDS_KEY_PREFIX}${getScopedUserKey(username, unit)}`,
      JSON.stringify(list)
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadStoredNotifications(
  username: string,
  unit: ChoUnit = 'fixed'
): DashboardNotification[] {
  try {
    const raw = localStorage.getItem(
      `${NOTIFS_KEY_PREFIX}${getScopedUserKey(username, unit)}`
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DashboardNotification[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredNotifications(
  username: string,
  items: DashboardNotification[],
  unit: ChoUnit = 'fixed'
): void {
  try {
    localStorage.setItem(
      `${NOTIFS_KEY_PREFIX}${getScopedUserKey(username, unit)}`,
      JSON.stringify(items.slice(0, MAX_STORED_NOTIFICATIONS))
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadNotifSoundEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_PREF_KEY);
    return raw !== '0';
  } catch {
    return true;
  }
}

export function saveNotifSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function playNotificationChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.06, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + startOffset + duration
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(659.25, 0, 0.14); // E5
    playTone(880, 0.1, 0.2); // A5

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 600);
  } catch {
    // Ignore autoplay restrictions or unsupported Web Audio
  }
}

export function formatRelativeTimeId(
  timestamp: number,
  now = Date.now()
): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay} hari lalu`;
}
