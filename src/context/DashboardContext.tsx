import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  AppConfig,
  AppendBriefingPayload,
  AppendIssuePayload,
  AppendOvertimePayload,
  AppendPansolPayload,
  AppendRowPayload,
  BriefingRecord,
  DashboardDataset,
  DeleteTarget,
  IssueRecord,
  OvertimeRecord,
  PansolRecord,
  PendingQueueItem,
  SyncStatus,
  UpdateRecordPayload,
} from '../types/dashboard';
import {
  appendRowsApi,
  deleteRecordApi,
  fetchLiveDashboardData,
  updateRecordApi,
} from '../services/api';
import {
  loadConfig,
  loadCustomLogo,
  loadDemoDataset,
  loadPendingQueue,
  resetDemoDataset,
  saveConfigToStorage,
  saveCustomLogo,
  saveDemoDataset,
  savePendingQueue,
} from '../services/storage';
import { getAvailablePeriods } from '../utils/analytics';
import {
  formatDateKey,
  formatFullDate,
  formatIsoDate,
  formatPeriodKey,
  parseFlexibleDate,
} from '../utils/dates';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

interface DashboardContextValue {
  dataset: DashboardDataset;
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
  syncData: (manual?: boolean) => Promise<void>;
  saveConfig: (next: AppConfig) => void;
  addOvertimeRows: (rows: AppendOvertimePayload[]) => Promise<void>;
  addBriefingRow: (row: AppendBriefingPayload) => Promise<void>;
  addIssueRow: (row: AppendIssuePayload) => Promise<void>;
  addPansolRow: (row: AppendPansolPayload) => Promise<void>;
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
  };
}

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const { session, canInput, canEdit, canDelete } = useAuth();
  const { showToast } = useToast();

  const [config, setConfig] = useState<AppConfig>(() => loadConfig());
  const [dataset, setDataset] = useState<DashboardDataset>(() => {
    const initialCfg = loadConfig();
    if (initialCfg.dataMode === 'demo') {
      return loadDemoDataset();
    }
    return { overtime: [], briefing: [], issues: [], pansol: [] };
  });
  const [selectedPeriod, setSelectedPeriodState] = useState<string>(() => {
    const initialCfg = loadConfig();
    if (initialCfg.dataMode === 'demo') {
      const initialPeriods = getAvailablePeriods(loadDemoDataset());
      return initialPeriods[0] ?? 'ALL';
    }
    return '';
  });
  const [selectedDate, setSelectedDateState] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [pendingQueue, setPendingQueue] = useState<PendingQueueItem[]>(() =>
    loadPendingQueue()
  );
  const [customLogo, setCustomLogo] = useState<string | null>(() => loadCustomLogo());

  const availablePeriods = useMemo(() => getAvailablePeriods(dataset), [dataset]);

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
      if (config.dataMode === 'demo') {
        const local = loadDemoDataset();
        setDataset(local);
        setSyncStatus('synced');
        setLastSyncedAt(new Date());
        if (manual) {
          showToast('Data Demo Lokal diperbarui.', 'success');
        }
        return;
      }

      if (!session) return;
      setSyncStatus('syncing');
      try {
        const remote = await fetchLiveDashboardData(config, session.token);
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
          showToast('Sinkronisasi dengan Google Sheet berhasil.', 'success');
        }
      } catch (err) {
        setSyncStatus('error');
        if (manual) {
          showToast(
            err instanceof Error ? err.message : 'Gagal sinkronisasi data.',
            'error'
          );
        }
      }
    },
    [config, session, showToast]
  );

  useEffect(() => {
    if (!session) return;
    void syncData(false);

    if (config.dataMode === 'demo') return;
    const interval = window.setInterval(() => {
      void syncData(false);
    }, 60000);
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

  const enqueuePending = useCallback((rows: AppendRowPayload[]) => {
    setPendingQueue((prev) => {
      const next: PendingQueueItem[] = [
        ...prev,
        { id: `q-${Date.now()}`, createdAt: Date.now(), rows },
      ];
      savePendingQueue(next);
      return next;
    });
  }, []);

  const submitRows = useCallback(
    async (rows: AppendRowPayload[], label: string) => {
      if (!canInput) {
        throw new Error('Role Anda tidak memiliki izin input data.');
      }

      setDataset((prev) => {
        const next: DashboardDataset = {
          overtime: [...prev.overtime],
          briefing: [...prev.briefing],
          issues: [...prev.issues],
          pansol: [...(prev.pansol || [])],
        };
        rows.forEach((r) => {
          if (r.tipe === 'overtime') {
            next.overtime.unshift(toOvertimeRecord(r));
          } else if (r.tipe === 'briefing') {
            next.briefing.unshift(toBriefingRecord(r));
          } else if (r.tipe === 'issue') {
            next.issues.unshift(toIssueRecord(r));
          } else if (r.tipe === 'pansol') {
            next.pansol.unshift(toPansolRecord(r));
          }
        });
        if (config.dataMode === 'demo') {
          saveDemoDataset(next);
        }
        return next;
      });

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
        const res = await appendRowsApi(config, session?.token ?? '', rows);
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

  const updateRecord = useCallback(
    async (payload: UpdateRecordPayload) => {
      if (!canEdit) {
        throw new Error('Hanya Administrator yang dapat mengubah data.');
      }

      setDataset((prev) => {
        const next: DashboardDataset = {
          overtime: [...prev.overtime],
          briefing: [...prev.briefing],
          issues: [...prev.issues],
          pansol: [...(prev.pansol || [])],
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
        } else {
          const dt = parseFlexibleDate(payload.updated.tanggal) ?? payload.original.dateObj;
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
          };
          next.pansol = next.pansol.map((r) =>
            r.id === payload.original.id ? updatedItem : r
          );
        }

        if (config.dataMode === 'demo') {
          saveDemoDataset(next);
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
          : 'Dokumen Pansol';

      if (config.dataMode === 'demo') {
        showToast(`${moduleLabel} berhasil diperbarui (Demo Lokal).`, 'success');
        return;
      }

      if (!session?.token || !config.webhookUrl) {
        showToast('Harus login mode Apps Script untuk menyimpan perubahan.', 'error');
        return;
      }

      try {
        const res = await updateRecordApi(config, session.token, payload);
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
        };
        if (config.dataMode === 'demo') {
          saveDemoDataset(next);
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
          : `Pansol ${target.record.judul}`;

      if (config.dataMode === 'demo') {
        showToast(`${label} dihapus.`, 'success');
        return;
      }

      if ((!session?.token && config.dataMode !== 'live-csv') || !config.webhookUrl) {
        showToast('Data dihapus secara lokal (belum terhubung ke Apps Script).', 'info');
        return;
      }

      try {
        const res = await deleteRecordApi(config, session?.token ?? '', target);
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
        const res = await appendRowsApi(config, session.token, item.rows);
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
    savePendingQueue(remaining);

    if (sentCount > 0) {
      showToast(`${sentCount} baris dari antrean berhasil disinkronkan.`, 'success');
      void syncData(false);
    } else {
      showToast('Gagal mengirim ulang antrean. Periksa koneksi / URL Apps Script.', 'error');
    }
  }, [config, pendingQueue, session, showToast, syncData]);

  const resetDemoData = useCallback(() => {
    const fresh = resetDemoDataset();
    setDataset(fresh);
    const periods = getAvailablePeriods(fresh);
    setSelectedPeriodState(periods[0] ?? 'ALL');
    setSelectedDateState('');
    showToast('Dataset Demo dikembalikan ke kondisi awal.', 'success');
  }, [showToast]);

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

  return (
    <DashboardContext.Provider
      value={{
        dataset,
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
        syncData,
        saveConfig,
        addOvertimeRows,
        addBriefingRow,
        addIssueRow,
        addPansolRow,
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
