import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AppConfig,
  AppendBriefingPayload,
  AppendCustomPayload,
  AppendIssuePayload,
  AppendOvertimePayload,
  AppendPansolPayload,
  AppendRowPayload,
  BriefingRecord,
  ChoUnit,
  CustomMenuDef,
  CustomRecord,
  DashboardDataset,
  DeleteTarget,
  IssueRecord,
  OvertimeRecord,
  PansolRecord,
  PansolStatus,
  PendingQueueItem,
  SyncStatus,
  UpdateRecordPayload,
} from '../types/dashboard';
import {
  appendRowsApi,
  deleteCustomMenuApi,
  deleteRecordApi,
  fetchLiveDashboardData,
  saveCustomMenuApi,
  updatePansolStatusApi,
  updateRecordApi,
} from '../services/api';
import {
  loadConfig,
  loadCustomLogo,
  loadDemoDataset,
  loadPendingQueue,
  loadSelectedUnit,
  resetDemoDataset,
  saveConfigToStorage,
  saveCustomLogo,
  saveDemoDataset,
  savePendingQueue,
  saveSelectedUnit,
} from '../services/storage';
import { UNIT_META, canAccessUnit, getAllowedUnits } from '../utils/units';
import { canRoleAccessMenu } from '../utils/menuAccess';
import { getAvailablePeriods } from '../utils/analytics';
import {
  formatDateKey,
  formatFullDate,
  formatIsoDate,
  formatPeriodKey,
  parseFlexibleDate,
} from '../utils/dates';
import {
  type DashboardNotification,
  detectNewRecordNotifications,
  detectPansolStatusChangeNotifications,
  extractAllRecordIds,
  extractPansolStatusMap,
  extractPayloadTrackingKeys,
  loadNotifSoundEnabled,
  loadPansolStatusMap,
  loadSeenRecordIds,
  loadStoredNotifications,
  playNotificationChime,
  saveNotifSoundEnabled,
  savePansolStatusMap,
  saveSeenRecordIds,
  saveStoredNotifications,
} from '../utils/notifications';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

interface DashboardContextValue {
  activeUnit: ChoUnit;
  setActiveUnit: (unit: ChoUnit) => void;
  dataset: DashboardDataset;
  customMenus: CustomMenuDef[];
  config: AppConfig;
  availablePeriods: string[];
  selectedPeriod: string;
  setSelectedPeriod: (period: string) => void;
  selectedDate: string;
  setSelectedDate: (isoDate: string) => void;
  syncStatus: SyncStatus;
  lastSyncedAt: Date | null;
  pendingQueue: PendingQueueItem[];
  customLogo: string | null;
  updateCustomLogo: (dataUrl: string | null) => void;
  notifications: DashboardNotification[];
  unreadNotificationCount: number;
  soundEnabled: boolean;
  toggleSoundEnabled: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  syncData: (manual?: boolean) => Promise<void>;
  saveConfig: (next: AppConfig) => void;
  addOvertimeRows: (rows: AppendOvertimePayload[]) => Promise<void>;
  addBriefingRow: (row: AppendBriefingPayload) => Promise<void>;
  addIssueRow: (row: AppendIssuePayload) => Promise<void>;
  addPansolRow: (row: AppendPansolPayload) => Promise<void>;
  addCustomRow: (row: AppendCustomPayload, menuName?: string) => Promise<void>;
  updatePansolStatus: (
    record: PansolRecord,
    next: { status: PansolStatus; replacedById?: string; replacedByJudul?: string }
  ) => Promise<void>;
  saveCustomMenu: (menu: CustomMenuDef) => Promise<CustomMenuDef[]>;
  deleteCustomMenu: (menuId: string, deleteSheet?: boolean) => Promise<CustomMenuDef[]>;
  updateRecord: (payload: UpdateRecordPayload) => Promise<void>;
  deleteRecord: (target: DeleteTarget) => Promise<void>;
  retryPendingQueue: () => Promise<void>;
  resetDemoData: () => void;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

function toOvertimeRecord(row: AppendOvertimePayload): OvertimeRecord {
  const dt = parseFlexibleDate(row.tanggal) ?? new Date();
  return {
    id: row.id,
    isoDate: formatIsoDate(dt),
    dateObj: dt,
    dateKey: formatDateKey(dt),
    fullDate: formatFullDate(dt),
    periodKey: formatPeriodKey(dt),
    nama: row.nama.trim().toUpperCase(),
    shiftCode: row.shiftCode,
    shiftTime: row.shiftTime,
    durasi: row.durasi,
    reasonCategory: row.reasonCategory,
    reasonDetail: row.reasonDetail,
    createdAt: new Date().toISOString(),
    rowOrder: Date.now(),
  };
}

function toBriefingRecord(row: AppendBriefingPayload): BriefingRecord {
  const dt = parseFlexibleDate(row.tanggal) ?? new Date();
  return {
    id: row.id,
    isoDate: formatIsoDate(dt),
    dateObj: dt,
    dateKey: formatDateKey(dt),
    fullDate: formatFullDate(dt),
    periodKey: formatPeriodKey(dt),
    kategori: row.kategori,
    materi: row.materi,
    pic: row.pic.trim().toUpperCase(),
    fotoUrl: row.fotoBase64 || undefined,
    createdAt: new Date().toISOString(),
    rowOrder: Date.now(),
  };
}

function toIssueRecord(row: AppendIssuePayload): IssueRecord {
  const dt = parseFlexibleDate(row.tanggal) ?? new Date();
  return {
    id: row.id,
    isoDate: formatIsoDate(dt),
    dateObj: dt,
    dateKey: formatDateKey(dt),
    fullDate: formatFullDate(dt),
    periodKey: formatPeriodKey(dt),
    aplikasi: row.aplikasi.trim().toUpperCase(),
    jamMulai: row.jamMulai,
    downtime: row.downtime,
    rootCause: row.rootCause,
    createdAt: new Date().toISOString(),
    rowOrder: Date.now(),
  };
}

function toPansolRecord(row: AppendPansolPayload): PansolRecord {
  const dt = parseFlexibleDate(row.tanggal) ?? new Date();
  return {
    id: row.id,
    isoDate: formatIsoDate(dt),
    dateObj: dt,
    dateKey: formatDateKey(dt),
    fullDate: formatFullDate(dt),
    periodKey: formatPeriodKey(dt),
    jamUpload: row.jamUpload,
    creator: row.creator.trim().toUpperCase(),
    judul: row.judul.trim(),
    pdfFileName: row.pdfFileName,
    pdfUrl: row.pdfBase64,
    status: 'active',
    replacedById: '',
    replacedByJudul: '',
    createdAt: new Date().toISOString(),
    rowOrder: Date.now(),
  };
}

function toCustomRecord(row: AppendCustomPayload): CustomRecord {
  const dt = parseFlexibleDate(row.tanggal) ?? new Date();
  const mergedValues: Record<string, string> = { ...(row.values || {}) };
  if (row.files) {
    Object.keys(row.files).forEach((fieldKey) => {
      const uploaded = row.files?.[fieldKey];
      if (uploaded?.base64) {
        mergedValues[fieldKey] = uploaded.base64;
      }
    });
  }
  return {
    id: row.id,
    menuId: row.menuId,
    isoDate: formatIsoDate(dt),
    dateObj: dt,
    dateKey: formatDateKey(dt),
    fullDate: formatFullDate(dt),
    periodKey: formatPeriodKey(dt),
    values: mergedValues,
    createdAt: new Date().toISOString(),
    rowOrder: Date.now(),
  };
}

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const { session, canInput, canEdit, canDelete, unitAccess, updateSessionAllowedMenus } =
    useAuth();
  const { showToast } = useToast();

  const [activeUnit, setActiveUnitState] = useState<ChoUnit>(() => loadSelectedUnit());
  const activeUnitRef = useRef<ChoUnit>(activeUnit);
  activeUnitRef.current = activeUnit;

  const [config, setConfig] = useState<AppConfig>(() => loadConfig());
  const [dataset, setDataset] = useState<DashboardDataset>(() => {
    const initialCfg = loadConfig();
    const initialUnit = loadSelectedUnit();
    if (initialCfg.dataMode === 'demo') {
      return loadDemoDataset(initialUnit);
    }
    return { overtime: [], briefing: [], issues: [], pansol: [], customMenus: [], customRecords: {} };
  });
  const [selectedPeriod, setSelectedPeriodState] = useState<string>(() => {
    const initialCfg = loadConfig();
    const initialUnit = loadSelectedUnit();
    if (initialCfg.dataMode === 'demo') {
      const initialPeriods = getAvailablePeriods(loadDemoDataset(initialUnit));
      return initialPeriods[0] ?? 'ALL';
    }
    return '';
  });
  const [selectedDate, setSelectedDateState] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [pendingQueue, setPendingQueue] = useState<PendingQueueItem[]>(() =>
    loadPendingQueue(loadSelectedUnit())
  );
  const [customLogo, setCustomLogo] = useState<string | null>(() => loadCustomLogo());
  const [notifications, setNotifications] = useState<DashboardNotification[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadNotifSoundEnabled()
  );
  const knownIdsRef = useRef<Set<string> | null>(null);
  const knownPansolStatusRef = useRef<Record<string, string> | null>(null);
  const activeNotifUserRef = useRef<string>('');

  const availablePeriods = useMemo(() => getAvailablePeriods(dataset), [dataset]);

  useEffect(() => {
    document.title = `BOLA — ${UNIT_META[activeUnit].subtitle}`;
  }, [activeUnit]);

  const setActiveUnit = useCallback(
    (nextUnit: ChoUnit) => {
      if (session && !canAccessUnit(unitAccess, nextUnit)) {
        showToast(
          `Akun Anda tidak memiliki akses ke ${UNIT_META[nextUnit].shortLabel}.`,
          'error'
        );
        return;
      }
      saveSelectedUnit(nextUnit);
      activeUnitRef.current = nextUnit;
      setActiveUnitState(nextUnit);
      setSelectedDateState('');
      setLastSyncedAt(null);
      setSyncStatus('idle');
      setPendingQueue(loadPendingQueue(nextUnit));
      if (config.dataMode === 'demo') {
        const local = loadDemoDataset(nextUnit);
        setDataset(local);
        const periods = getAvailablePeriods(local);
        setSelectedPeriodState(periods[0] ?? 'ALL');
      } else {
        setDataset({
          overtime: [],
          briefing: [],
          issues: [],
          pansol: [],
          customMenus: [],
          customRecords: {},
        });
        setSelectedPeriodState('');
      }
    },
    [config.dataMode, session, showToast, unitAccess]
  );

  useEffect(() => {
    if (!session) return;
    if (!canAccessUnit(unitAccess, activeUnit)) {
      const fallback = getAllowedUnits(unitAccess)[0];
      if (fallback && fallback !== activeUnit) {
        setActiveUnit(fallback);
      }
    }
  }, [session, unitAccess, activeUnit, setActiveUnit]);

  useEffect(() => {
    const username = session?.username?.trim() || '';
    activeNotifUserRef.current = username;
    if (!username) {
      knownIdsRef.current = null;
      knownPansolStatusRef.current = null;
      setNotifications([]);
      return;
    }
    knownIdsRef.current = loadSeenRecordIds(username, activeUnit);
    knownPansolStatusRef.current = loadPansolStatusMap(username, activeUnit);
    setNotifications(loadStoredNotifications(username, activeUnit));
  }, [session?.username, activeUnit]);

  useEffect(() => {
    if (selectedPeriod !== 'ALL' && !availablePeriods.includes(selectedPeriod)) {
      setSelectedPeriodState(availablePeriods[0] ?? 'ALL');
      setSelectedDateState('');
    }
  }, [availablePeriods, selectedPeriod]);

  const setSelectedPeriod = useCallback((period: string) => {
    setSelectedPeriodState(period);
    setSelectedDateState('');
  }, []);

  const setSelectedDate = useCallback((isoDate: string) => {
    setSelectedDateState(isoDate);
    if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      const targetPeriod = isoDate.slice(0, 7);
      setSelectedPeriodState((prev) => (prev === targetPeriod ? prev : targetPeriod));
    }
  }, []);

  const syncData = useCallback(
    async (manual = false) => {
      const unitSnapshot = activeUnit;
      if (config.dataMode === 'demo') {
        const local = loadDemoDataset(unitSnapshot);
        if (unitSnapshot !== activeUnitRef.current) return;
        setDataset(local);
        setSyncStatus('synced');
        setLastSyncedAt(new Date());
        if (manual) {
          showToast(
            `Data Demo ${UNIT_META[unitSnapshot].shortLabel} diperbarui.`,
            'success'
          );
        }
        return;
      }

      if (!session) return;
      if (!canAccessUnit(unitAccess, unitSnapshot)) return;
      setSyncStatus('syncing');
      try {
        let latestAllowed = session.allowedMenus ?? null;
        const remote = await fetchLiveDashboardData(
          config,
          session.token,
          unitSnapshot,
          (nextMenus) => {
            latestAllowed = nextMenus;
            updateSessionAllowedMenus(nextMenus);
          }
        );
        if (unitSnapshot !== activeUnitRef.current) return;
        const username = activeNotifUserRef.current || session.username;
        const allIds = extractAllRecordIds(remote);
        const allStatusMap = extractPansolStatusMap(remote);
        const incomingNotifs: DashboardNotification[] = [];

        if (knownIdsRef.current === null) {
          knownIdsRef.current = allIds;
          saveSeenRecordIds(username, allIds, unitSnapshot);
        } else {
          const incomingNew = detectNewRecordNotifications(
            remote,
            knownIdsRef.current
          );
          allIds.forEach((id) => knownIdsRef.current?.add(id));
          saveSeenRecordIds(username, knownIdsRef.current, unitSnapshot);
          incomingNotifs.push(...incomingNew);
        }

        if (knownPansolStatusRef.current === null) {
          knownPansolStatusRef.current = allStatusMap;
          savePansolStatusMap(username, allStatusMap, unitSnapshot);
        } else {
          const incomingStatusUpdates = detectPansolStatusChangeNotifications(
            remote,
            knownPansolStatusRef.current
          );
          knownPansolStatusRef.current = allStatusMap;
          savePansolStatusMap(username, allStatusMap, unitSnapshot);
          incomingNotifs.push(...incomingStatusUpdates);
        }

        const visibleIncoming = incomingNotifs.filter((n) =>
          canRoleAccessMenu(session.role, latestAllowed, n.tab)
        );

        if (visibleIncoming.length > 0) {
          setNotifications((prev) => {
            const existingRecordIds = new Set(prev.map((n) => n.recordId));
            const fresh = visibleIncoming.filter(
              (n) => !existingRecordIds.has(n.recordId)
            );
            if (fresh.length === 0) return prev;
            const merged = [...fresh, ...prev].slice(0, 30);
            saveStoredNotifications(username, merged, unitSnapshot);
            return merged;
          });

          if (visibleIncoming.length === 1) {
            const item = visibleIncoming[0];
            showToast(
              item.moduleLabel === 'Pansol Terupdate'
                ? item.subtitle
                : `Informasi baru (${item.moduleLabel}): ${item.title}`,
              'info'
            );
          } else {
            showToast(
              `${visibleIncoming.length} pembaruan informasi masuk di dashboard. Klik lonceng notifikasi untuk melihat.`,
              'info'
            );
          }
          if (soundEnabled) {
            playNotificationChime();
          }
        }

        setDataset(remote);
        const remotePeriods = getAvailablePeriods(remote);
        setSelectedPeriodState((prev) => {
          if (!prev || (prev !== 'ALL' && !remotePeriods.includes(prev))) {
            return remotePeriods[0] ?? 'ALL';
          }
          return prev;
        });
        setSyncStatus('synced');
        setLastSyncedAt(new Date());
        if (manual) {
          showToast(
            `Sinkronisasi ${UNIT_META[unitSnapshot].shortLabel} dengan Google Sheet berhasil.`,
            'success'
          );
        }
      } catch (err) {
        if (unitSnapshot !== activeUnitRef.current) return;
        setSyncStatus('error');
        if (manual) {
          showToast(
            err instanceof Error ? err.message : 'Gagal sinkronisasi data.',
            'error'
          );
        }
      }
    },
    [
      activeUnit,
      config,
      session,
      showToast,
      soundEnabled,
      unitAccess,
      updateSessionAllowedMenus,
    ]
  );

  useEffect(() => {
    if (!session) return;
    void syncData(false);

    if (config.dataMode === 'demo') return;
    const interval = window.setInterval(() => {
      void syncData(false);
    }, 30000);
    return () => window.clearInterval(interval);
  }, [session, config.dataMode, syncData]);

  const saveConfig = useCallback(
    (next: AppConfig) => {
      setConfig(next);
      saveConfigToStorage(next);
      showToast('Konfigurasi sumber data disimpan.', 'success');
    },
    [showToast]
  );

  const enqueuePending = useCallback(
    (rows: AppendRowPayload[]) => {
      const unitSnapshot = activeUnitRef.current;
      setPendingQueue((prev) => {
        const next: PendingQueueItem[] = [
          ...prev,
          { id: `q-${Date.now()}`, createdAt: Date.now(), rows },
        ];
        savePendingQueue(next, unitSnapshot);
        return next;
      });
    },
    []
  );

  const submitRows = useCallback(
    async (rows: AppendRowPayload[], label: string) => {
      if (!canInput) {
        throw new Error('Role Anda tidak memiliki izin input data.');
      }

      setDataset((prev) => {
        const nextCustomRecords: Record<string, CustomRecord[]> = {
          ...(prev.customRecords || {}),
        };
        const next: DashboardDataset = {
          overtime: [...prev.overtime],
          briefing: [...prev.briefing],
          issues: [...prev.issues],
          pansol: [...(prev.pansol || [])],
          customMenus: [...(prev.customMenus || [])],
          customRecords: nextCustomRecords,
        };
        rows.forEach((r) => {
          if (r.tipe === 'overtime') {
            next.overtime.unshift(toOvertimeRecord(r));
          } else if (r.tipe === 'briefing') {
            next.briefing.unshift(toBriefingRecord(r));
          } else if (r.tipe === 'issue') {
            next.issues.unshift(toIssueRecord(r));
          } else if (r.tipe === 'pansol') {
            if (r.replacesPansolId) {
              next.pansol = next.pansol.map((item) =>
                item.id === r.replacesPansolId
                  ? {
                      ...item,
                      status: 'expired',
                      replacedById: r.id,
                      replacedByJudul: r.judul.trim(),
                    }
                  : item
              );
              if (activeNotifUserRef.current && knownPansolStatusRef.current) {
                knownPansolStatusRef.current[r.replacesPansolId] =
                  `expired|${r.id}|${r.judul.trim()}`;
                savePansolStatusMap(
                  activeNotifUserRef.current,
                  knownPansolStatusRef.current,
                  activeUnitRef.current
                );
              }
            }
            next.pansol.unshift(toPansolRecord(r));
          } else if (r.tipe === 'custom') {
            const list = [...(nextCustomRecords[r.menuId] || [])];
            list.unshift(toCustomRecord(r));
            nextCustomRecords[r.menuId] = list;
          }
        });
        if (config.dataMode === 'demo') {
          saveDemoDataset(next, activeUnitRef.current);
        }
        return next;
      });

      const submittedKeys = extractPayloadTrackingKeys(
        rows as Array<{ id: string; tipe: string; menuId?: string }>
      );
      if (submittedKeys.length > 0 && activeNotifUserRef.current) {
        const currentKnown = knownIdsRef.current ?? new Set<string>();
        submittedKeys.forEach((k) => currentKnown.add(k));
        knownIdsRef.current = currentKnown;
        saveSeenRecordIds(
          activeNotifUserRef.current,
          currentKnown,
          activeUnitRef.current
        );
      }

      if (config.dataMode === 'demo') {
        showToast(`${label} berhasil disimpan (Demo Lokal).`, 'success');
        return;
      }

      if ((!session?.token && config.dataMode !== 'live-csv') || !config.webhookUrl) {
        enqueuePending(rows);
        showToast(
          `${label} masuk antrean offline (URL Apps Script belum disetel).`,
          'info'
        );
        return;
      }

      try {
        const res = await appendRowsApi(
          config,
          session?.token ?? '',
          rows,
          activeUnit
        );
        if (!res.ok) {
          throw new Error(res.error || 'Apps Script menolak permintaan tulis.');
        }
        showToast(`${label} berhasil disimpan ke Google Sheet.`, 'success');
        window.setTimeout(() => {
          void syncData(false);
        }, 1500);
      } catch (err) {
        enqueuePending(rows);
        showToast(
          `${label} gagal dikirim (${err instanceof Error ? err.message : 'offline'}). Disimpan ke antrean kirim ulang.`,
          'error'
        );
      }
    },
    [canInput, config, enqueuePending, session, showToast, syncData]
  );

  const addOvertimeRows = useCallback(
    async (rows: AppendOvertimePayload[]) => {
      await submitRows(rows, `${rows.length} data Overtime`);
    },
    [submitRows]
  );

  const addBriefingRow = useCallback(
    async (row: AppendBriefingPayload) => {
      await submitRows([row], 'Data Briefing');
    },
    [submitRows]
  );

  const addIssueRow = useCallback(
    async (row: AppendIssuePayload) => {
      await submitRows([row], 'Log Gangguan Sistem');
    },
    [submitRows]
  );

  const addPansolRow = useCallback(
    async (row: AppendPansolPayload) => {
      await submitRows([row], 'Dokumen Pansol');
    },
    [submitRows]
  );

  const addCustomRow = useCallback(
    async (row: AppendCustomPayload, menuName?: string) => {
      await submitRows([row], menuName ? `Data ${menuName}` : 'Data Menu Custom');
    },
    [submitRows]
  );

  const updatePansolStatus = useCallback(
    async (
      record: PansolRecord,
      next: { status: PansolStatus; replacedById?: string; replacedByJudul?: string }
    ) => {
      if (!canInput) {
        throw new Error('Role Anda tidak memiliki izin mengubah status Pansol.');
      }

      const nextStatus: PansolStatus =
        next.status === 'expired' ? 'expired' : 'active';
      const nextReplacedById =
        nextStatus === 'expired' ? (next.replacedById || '').trim() : '';
      const nextReplacedByJudul =
        nextStatus === 'expired' ? (next.replacedByJudul || '').trim() : '';

      setDataset((prev) => {
        const nextPansol = (prev.pansol || []).map((p) =>
          p.id === record.id
            ? {
                ...p,
                status: nextStatus,
                replacedById: nextReplacedById,
                replacedByJudul: nextReplacedByJudul,
              }
            : p
        );
        const updatedDataset: DashboardDataset = {
          ...prev,
          pansol: nextPansol,
        };
        if (config.dataMode === 'demo') {
          saveDemoDataset(updatedDataset, activeUnitRef.current);
        }
        return updatedDataset;
      });

      if (activeNotifUserRef.current && knownPansolStatusRef.current) {
        knownPansolStatusRef.current[record.id] =
          `${nextStatus}|${nextReplacedById}|${nextReplacedByJudul}`;
        savePansolStatusMap(
          activeNotifUserRef.current,
          knownPansolStatusRef.current,
          activeUnitRef.current
        );
      }

      const successMsg =
        nextStatus === 'expired'
          ? nextReplacedByJudul
            ? `Konten "${record.judul}" ditandai Expired & digantikan menjadi "${nextReplacedByJudul}".`
            : `Konten "${record.judul}" ditandai Expired.`
          : `Status konten "${record.judul}" dikembalikan menjadi Aktif.`;

      if (config.dataMode === 'demo') {
        showToast(`${successMsg} (Demo Lokal)`, 'success');
        return;
      }

      if (!session?.token || !config.webhookUrl) {
        showToast('Harus login mode Apps Script untuk memperbarui status Pansol.', 'error');
        return;
      }

      try {
        const res = await updatePansolStatusApi(
          config,
          session.token,
          {
            id: record.id,
            status: nextStatus,
            replacedById: nextReplacedById,
            replacedByJudul: nextReplacedByJudul,
          },
          activeUnit
        );
        if (!res.ok) {
          throw new Error(res.error || 'Gagal memperbarui status Pansol.');
        }
        showToast(successMsg, 'success');
        window.setTimeout(() => {
          void syncData(false);
        }, 1200);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal memperbarui status Pansol.',
          'error'
        );
        void syncData(false);
        throw err;
      }
    },
    [canInput, config, session, showToast, syncData]
  );

  const customMenus = useMemo(
    () => dataset.customMenus || [],
    [dataset.customMenus]
  );

  const saveCustomMenu = useCallback(
    async (menu: CustomMenuDef): Promise<CustomMenuDef[]> => {
      if (!canEdit) {
        throw new Error('Hanya Administrator yang dapat mengelola menu.');
      }

      if (config.dataMode === 'demo') {
        const currentMenus = dataset.customMenus || [];
        const existing = currentMenus.find((m) => m.id === menu.id);
        let maxCol = 5;
        existing?.fields.forEach((f) => {
          if ((f.colIndex || 0) > maxCol) maxCol = f.colIndex || 5;
        });
        menu.fields.forEach((f) => {
          if ((f.colIndex || 0) > maxCol) maxCol = f.colIndex || 5;
        });
        const assignedFields = menu.fields.map((f) => {
          if (f.colIndex && f.colIndex >= 6) return f;
          maxCol += 1;
          return { ...f, colIndex: maxCol };
        });
        const nowIso = new Date().toISOString();
        const finalized: CustomMenuDef = {
          ...menu,
          fields: assignedFields,
          createdAt: existing?.createdAt || nowIso,
          updatedAt: nowIso,
        };
        const nextMenus = existing
          ? currentMenus.map((m) => (m.id === finalized.id ? finalized : m))
          : [...currentMenus, finalized];

        setDataset((prev) => {
          const nextRecords = { ...(prev.customRecords || {}) };
          if (!nextRecords[finalized.id]) {
            nextRecords[finalized.id] = [];
          }
          const next: DashboardDataset = {
            ...prev,
            customMenus: nextMenus,
            customRecords: nextRecords,
          };
          saveDemoDataset(next, activeUnitRef.current);
          return next;
        });
        showToast(`Menu "${finalized.name}" disimpan (Demo Lokal).`, 'success');
        return nextMenus;
      }

      if (!session?.token || !config.webhookUrl) {
        throw new Error('Harus login mode Apps Script untuk menyimpan menu baru.');
      }

      const res = await saveCustomMenuApi(config, session.token, menu, activeUnit);
      if (!res.ok || !res.menus) {
        throw new Error(res.error || 'Gagal menyimpan menu ke Apps Script.');
      }

      const nextMenus = res.menus;
      setDataset((prev) => ({
        ...prev,
        customMenus: nextMenus,
        customRecords: {
          ...(prev.customRecords || {}),
          [menu.id]: (prev.customRecords || {})[menu.id] || [],
        },
      }));
      showToast(
        `Menu "${menu.name}" berhasil disimpan & tab Sheet "${menu.sheetName}" siap digunakan.`,
        'success'
      );
      window.setTimeout(() => {
        void syncData(false);
      }, 1200);
      return nextMenus;
    },
    [canEdit, config, dataset.customMenus, session, showToast, syncData]
  );

  const deleteCustomMenu = useCallback(
    async (menuId: string, deleteSheet = false): Promise<CustomMenuDef[]> => {
      if (!canDelete) {
        throw new Error('Hanya Administrator yang dapat menghapus menu.');
      }

      if (config.dataMode === 'demo') {
        const nextMenus = (dataset.customMenus || []).filter((m) => m.id !== menuId);
        setDataset((prev) => {
          const nextRecords = { ...(prev.customRecords || {}) };
          if (deleteSheet) {
            delete nextRecords[menuId];
          }
          const next: DashboardDataset = {
            ...prev,
            customMenus: nextMenus,
            customRecords: nextRecords,
          };
          saveDemoDataset(next, activeUnitRef.current);
          return next;
        });
        showToast('Menu custom berhasil dihapus (Demo Lokal).', 'success');
        return nextMenus;
      }

      if (!session?.token || !config.webhookUrl) {
        throw new Error('Harus login mode Apps Script untuk menghapus menu.');
      }

      const res = await deleteCustomMenuApi(
        config,
        session.token,
        menuId,
        deleteSheet,
        activeUnit
      );
      if (!res.ok || !res.menus) {
        throw new Error(res.error || 'Gagal menghapus menu dari Apps Script.');
      }

      const nextMenus = res.menus;
      setDataset((prev) => {
        const nextRecords = { ...(prev.customRecords || {}) };
        delete nextRecords[menuId];
        return {
          ...prev,
          customMenus: nextMenus,
          customRecords: nextRecords,
        };
      });
      showToast(
        deleteSheet
          ? 'Menu dan tab Google Sheet berhasil dihapus.'
          : 'Menu dihapus dari dashboard (tab Google Sheet tetap disimpan).',
        'success'
      );
      return nextMenus;
    },
    [canDelete, config, dataset.customMenus, session, showToast]
  );

  const updateRecord = useCallback(
    async (payload: UpdateRecordPayload) => {
      if (!canEdit) {
        throw new Error('Hanya Administrator yang dapat mengubah data.');
      }

      setDataset((prev) => {
        const nextCustomRecords: Record<string, CustomRecord[]> = {
          ...(prev.customRecords || {}),
        };
        const next: DashboardDataset = {
          overtime: [...prev.overtime],
          briefing: [...prev.briefing],
          issues: [...prev.issues],
          pansol: [...(prev.pansol || [])],
          customMenus: [...(prev.customMenus || [])],
          customRecords: nextCustomRecords,
        };

        if (payload.tipe === 'overtime') {
          const dt = parseFlexibleDate(payload.updated.tanggal) ?? payload.original.dateObj;
          const updatedItem: OvertimeRecord = {
            ...payload.original,
            isoDate: formatIsoDate(dt),
            dateObj: dt,
            dateKey: formatDateKey(dt),
            fullDate: formatFullDate(dt),
            periodKey: formatPeriodKey(dt),
            nama: payload.updated.nama.trim().toUpperCase(),
            shiftCode: payload.updated.shiftCode,
            shiftTime: payload.updated.shiftTime,
            durasi: payload.updated.durasi,
            reasonCategory: payload.updated.reasonCategory,
            reasonDetail: payload.updated.reasonDetail,
          };
          next.overtime = next.overtime.map((r) =>
            r.id === payload.original.id ? updatedItem : r
          );
        } else if (payload.tipe === 'briefing') {
          const dt = parseFlexibleDate(payload.updated.tanggal) ?? payload.original.dateObj;
          const nextFoto = payload.updated.fotoBase64
            ? payload.updated.fotoBase64
            : payload.updated.clearPhoto
            ? undefined
            : payload.updated.fotoUrl ?? payload.original.fotoUrl;
          const updatedItem: BriefingRecord = {
            ...payload.original,
            isoDate: formatIsoDate(dt),
            dateObj: dt,
            dateKey: formatDateKey(dt),
            fullDate: formatFullDate(dt),
            periodKey: formatPeriodKey(dt),
            kategori: payload.updated.kategori,
            materi: payload.updated.materi,
            pic: payload.updated.pic.trim().toUpperCase(),
            fotoUrl: nextFoto,
          };
          next.briefing = next.briefing.map((r) =>
            r.id === payload.original.id ? updatedItem : r
          );
        } else if (payload.tipe === 'issue') {
          const dt = parseFlexibleDate(payload.updated.tanggal) ?? payload.original.dateObj;
          const updatedItem: IssueRecord = {
            ...payload.original,
            isoDate: formatIsoDate(dt),
            dateObj: dt,
            dateKey: formatDateKey(dt),
            fullDate: formatFullDate(dt),
            periodKey: formatPeriodKey(dt),
            aplikasi: payload.updated.aplikasi.trim().toUpperCase(),
            jamMulai: payload.updated.jamMulai,
            downtime: payload.updated.downtime,
            rootCause: payload.updated.rootCause,
          };
          next.issues = next.issues.map((r) =>
            r.id === payload.original.id ? updatedItem : r
          );
        } else if (payload.tipe === 'pansol') {
          const dt = parseFlexibleDate(payload.updated.tanggal) ?? payload.original.dateObj;
          const nextStatus: PansolStatus =
            payload.updated.status === 'expired'
              ? 'expired'
              : payload.updated.status === 'active'
              ? 'active'
              : payload.original.status === 'expired'
              ? 'expired'
              : 'active';
          const nextReplacedById =
            nextStatus === 'expired'
              ? payload.updated.replacedById ?? payload.original.replacedById ?? ''
              : '';
          const nextReplacedByJudul =
            nextStatus === 'expired'
              ? payload.updated.replacedByJudul ?? payload.original.replacedByJudul ?? ''
              : '';
          const updatedItem: PansolRecord = {
            ...payload.original,
            isoDate: formatIsoDate(dt),
            dateObj: dt,
            dateKey: formatDateKey(dt),
            fullDate: formatFullDate(dt),
            periodKey: formatPeriodKey(dt),
            jamUpload: payload.original.jamUpload,
            creator: payload.updated.creator.trim().toUpperCase(),
            judul: payload.updated.judul.trim(),
            pdfFileName: payload.updated.pdfFileName,
            pdfUrl: payload.updated.pdfBase64 || payload.updated.pdfUrl || payload.original.pdfUrl,
            status: nextStatus,
            replacedById: nextReplacedById,
            replacedByJudul: nextReplacedByJudul,
          };
          if (activeNotifUserRef.current && knownPansolStatusRef.current) {
            knownPansolStatusRef.current[payload.original.id] =
              `${nextStatus}|${nextReplacedById}|${nextReplacedByJudul}`;
            savePansolStatusMap(
              activeNotifUserRef.current,
              knownPansolStatusRef.current,
              activeUnitRef.current
            );
          }
          next.pansol = next.pansol.map((r) =>
            r.id === payload.original.id ? updatedItem : r
          );
        } else {
          const dt = parseFlexibleDate(payload.updated.tanggal) ?? payload.original.dateObj;
          const mergedValues: Record<string, string> = {
            ...payload.original.values,
            ...payload.updated.values,
          };
          if (payload.updated.files) {
            Object.keys(payload.updated.files).forEach((fieldKey) => {
              const f = payload.updated.files?.[fieldKey];
              if (f?.base64) {
                mergedValues[fieldKey] = f.base64;
              }
            });
          }
          const updatedItem: CustomRecord = {
            ...payload.original,
            isoDate: formatIsoDate(dt),
            dateObj: dt,
            dateKey: formatDateKey(dt),
            fullDate: formatFullDate(dt),
            periodKey: formatPeriodKey(dt),
            values: mergedValues,
          };
          const prevList = nextCustomRecords[payload.menuId] || [];
          nextCustomRecords[payload.menuId] = prevList.map((r) =>
            r.id === payload.original.id ? updatedItem : r
          );
        }

        if (config.dataMode === 'demo') {
          saveDemoDataset(next, activeUnitRef.current);
        }
        return next;
      });

      const moduleLabel =
        payload.tipe === 'overtime'
          ? 'Data Overtime'
          : payload.tipe === 'briefing'
          ? 'Data Briefing'
          : payload.tipe === 'issue'
          ? 'Log Gangguan'
          : payload.tipe === 'pansol'
          ? 'Dokumen Pansol'
          : 'Data Menu Custom';

      if (config.dataMode === 'demo') {
        showToast(`${moduleLabel} berhasil diperbarui (Demo Lokal).`, 'success');
        return;
      }

      if (!session?.token || !config.webhookUrl) {
        showToast('Harus login mode Apps Script untuk menyimpan perubahan.', 'error');
        return;
      }

      try {
        const res = await updateRecordApi(
          config,
          session.token,
          payload,
          activeUnit
        );
        if (!res.ok) {
          throw new Error(res.error || 'Gagal memperbarui data di Apps Script.');
        }
        showToast(`${moduleLabel} berhasil diperbarui di Google Sheet.`, 'success');
        window.setTimeout(() => {
          void syncData(false);
        }, 1500);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal memperbarui data di server.',
          'error'
        );
        void syncData(false);
        throw err;
      }
    },
    [canEdit, config, session, showToast, syncData]
  );

  const deleteRecord = useCallback(
    async (target: DeleteTarget) => {
      if (!canDelete) {
        throw new Error('Hanya Administrator yang memiliki izin hapus data.');
      }

      setDataset((prev) => {
        const nextCustomRecords: Record<string, CustomRecord[]> = {
          ...(prev.customRecords || {}),
        };
        if (target.tipe === 'custom') {
          nextCustomRecords[target.menu.id] = (
            nextCustomRecords[target.menu.id] || []
          ).filter((r) => r.id !== target.record.id);
        }
        const next: DashboardDataset = {
          overtime:
            target.tipe === 'overtime'
              ? prev.overtime.filter((r) => r.id !== target.record.id)
              : prev.overtime,
          briefing:
            target.tipe === 'briefing'
              ? prev.briefing.filter((r) => r.id !== target.record.id)
              : prev.briefing,
          issues:
            target.tipe === 'issue'
              ? prev.issues.filter((r) => r.id !== target.record.id)
              : prev.issues,
          pansol:
            target.tipe === 'pansol'
              ? (prev.pansol || []).filter((r) => r.id !== target.record.id)
              : prev.pansol || [],
          customMenus: prev.customMenus || [],
          customRecords: nextCustomRecords,
        };
        if (config.dataMode === 'demo') {
          saveDemoDataset(next, activeUnitRef.current);
        }
        return next;
      });

      const label =
        target.tipe === 'overtime'
          ? `Data OT ${target.record.nama}`
          : target.tipe === 'briefing'
          ? `Briefing ${target.record.dateKey}`
          : target.tipe === 'issue'
          ? `Log ${target.record.aplikasi}`
          : target.tipe === 'pansol'
          ? `Pansol ${target.record.judul}`
          : `${target.menu.name} (${target.record.dateKey})`;

      if (config.dataMode === 'demo') {
        showToast(`${label} dihapus.`, 'success');
        return;
      }

      if ((!session?.token && config.dataMode !== 'live-csv') || !config.webhookUrl) {
        showToast('Data dihapus secara lokal (belum terhubung ke Apps Script).', 'info');
        return;
      }

      try {
        const res = await deleteRecordApi(
          config,
          session?.token ?? '',
          target,
          activeUnit
        );
        if (!res.ok) {
          throw new Error(res.error || 'Gagal menghapus baris di Apps Script.');
        }
        showToast(
          `${label} berhasil dihapus (${res.deleted ?? 1} baris sheet).`,
          'success'
        );
        window.setTimeout(() => {
          void syncData(false);
        }, 1500);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal menghapus baris di server.',
          'error'
        );
        void syncData(false);
        throw err;
      }
    },
    [canDelete, config, session, showToast, syncData]
  );

  const retryPendingQueue = useCallback(async () => {
    if (pendingQueue.length === 0) return;
    if (!session?.token || !config.webhookUrl) {
      showToast('URL Apps Script belum disetel untuk mengirim antrean.', 'error');
      return;
    }

    const remaining: PendingQueueItem[] = [];
    let sentCount = 0;

    for (const item of pendingQueue) {
      try {
        const res = await appendRowsApi(
          config,
          session.token,
          item.rows,
          activeUnit
        );
        if (res.ok) {
          sentCount += item.rows.length;
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }

    setPendingQueue(remaining);
    savePendingQueue(remaining, activeUnit);

    if (sentCount > 0) {
      showToast(`${sentCount} baris dari antrean berhasil disinkronkan.`, 'success');
      void syncData(false);
    } else {
      showToast('Gagal mengirim ulang antrean. Periksa koneksi / URL Apps Script.', 'error');
    }
  }, [activeUnit, config, pendingQueue, session, showToast, syncData]);

  const resetDemoData = useCallback(() => {
    const fresh = resetDemoDataset(activeUnit);
    setDataset(fresh);
    const periods = getAvailablePeriods(fresh);
    setSelectedPeriodState(periods[0] ?? 'ALL');
    setSelectedDateState('');
    showToast(
      `Dataset Demo ${UNIT_META[activeUnit].shortLabel} dikembalikan ke kondisi awal.`,
      'success'
    );
  }, [activeUnit, showToast]);

  const updateCustomLogo = useCallback(
    (dataUrl: string | null) => {
      setCustomLogo(dataUrl);
      saveCustomLogo(dataUrl);
      showToast(
        dataUrl ? 'Logo header berhasil diperbarui.' : 'Logo header dikembalikan ke default.',
        'success'
      );
    },
    [showToast]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const toggleSoundEnabled = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveNotifSoundEnabled(next);
      showToast(
        next ? 'Suara notifikasi diaktifkan.' : 'Suara notifikasi dimatikan.',
        'info'
      );
      return next;
    });
  }, [showToast]);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
      if (activeNotifUserRef.current) {
        saveStoredNotifications(
          activeNotifUserRef.current,
          next,
          activeUnitRef.current
        );
      }
      return next;
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      if (activeNotifUserRef.current) {
        saveStoredNotifications(
          activeNotifUserRef.current,
          next,
          activeUnitRef.current
        );
      }
      return next;
    });
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    if (activeNotifUserRef.current) {
      saveStoredNotifications(activeNotifUserRef.current, [], activeUnitRef.current);
    }
  }, []);

  return (
    <DashboardContext.Provider
      value={{
        activeUnit,
        setActiveUnit,
        dataset,
        customMenus,
        config,
        availablePeriods,
        selectedPeriod,
        setSelectedPeriod,
        selectedDate,
        setSelectedDate,
        syncStatus,
        lastSyncedAt,
        pendingQueue,
        customLogo,
        updateCustomLogo,
        notifications,
        unreadNotificationCount,
        soundEnabled,
        toggleSoundEnabled,
        markNotificationRead,
        markAllNotificationsRead,
        clearNotifications,
        syncData,
        saveConfig,
        addOvertimeRows,
        addBriefingRow,
        addIssueRow,
        addPansolRow,
        addCustomRow,
        updatePansolStatus,
        saveCustomMenu,
        deleteCustomMenu,
        updateRecord,
        deleteRecord,
        retryPendingQueue,
        resetDemoData,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard(): DashboardContextValue {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error('useDashboard must be used within DashboardProvider');
  }
  return ctx;
}
