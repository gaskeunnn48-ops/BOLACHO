import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ClipboardPaste,
  Clock3,
  FileText,
  FileUp,
  ImagePlus,
  Loader2,
  Lock,
  Megaphone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDashboard } from '../../context/DashboardContext';
import { useToast } from '../../context/ToastContext';
import type { CustomFileUpload, DashboardTab, ShiftCode } from '../../types/dashboard';
import { parseBulkOvertimeText } from '../../utils/bulkPaste';
import { getCustomMenuIcon, getCustomMenuIdFromTab, isCustomTab } from '../../utils/customMenus';
import { formatHoursId, formatIsoDate } from '../../utils/dates';
import { resizeImageFileToDataUrl } from '../../utils/imageResize';
import {
  BRIEFING_CATEGORIES,
  calculateOtSchedule,
  ISSUE_APPS,
  REASON_CATEGORIES,
  SELECTABLE_SHIFTS,
  SHIFT_CATALOG,
} from '../../utils/shifts';
import { BolaLogo } from '../BolaLogo';
import { UploadProgressBar, useUploadProgress } from '../UploadProgressBar';

export type InputTab = DashboardTab;

function getCurrentHhMm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface InputDataModalProps {
  open: boolean;
  initialTab?: InputTab;
  onClose: () => void;
}

export function InputDataModal({
  open,
  initialTab = 'briefing',
  onClose,
}: InputDataModalProps) {
  const { canAccessMenu } = useAuth();
  const {
    dataset,
    customMenus,
    addOvertimeRows,
    addBriefingRow,
    addIssueRow,
    addPansolRow,
    addCustomRow,
    customLogo,
  } = useDashboard();
  const { showToast } = useToast();

  const todayIso = formatIsoDate(new Date());
  const [activeTab, setActiveTab] = useState<InputTab>(initialTab);
  const [submitting, setSubmitting] = useState(false);
  const {
    state: uploadProgress,
    startFilePrep,
    setFilePrepProgress,
    finishFilePrep,
    runWithProgress,
  } = useUploadProgress();

  // Overtime state
  const [otDate, setOtDate] = useState(todayIso);
  const [otNames, setOtNames] = useState<string[]>(['']);
  const [otShift, setOtShift] = useState<ShiftCode>('FAG');
  const [otDurasi, setOtDurasi] = useState<string>('2');
  const [otScheduleOverride, setOtScheduleOverride] = useState<string>('');
  const [otReasonCategory, setOtReasonCategory] = useState<string>(
    REASON_CATEGORIES[0]
  );
  const [otReasonDetail, setOtReasonDetail] = useState('');
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkPasteText, setBulkPasteText] = useState('');

  // Briefing state
  const [brDate, setBrDate] = useState(todayIso);
  const [brPic, setBrPic] = useState('');
  const [brKategori, setBrKategori] = useState<string>(BRIEFING_CATEGORIES[0]);
  const [brMateri, setBrMateri] = useState('');
  const [brPhoto, setBrPhoto] = useState<{
    dataUrl: string;
    fileName: string;
    mimeType: string;
  } | null>(null);

  // Issue state
  const [isDate, setIsDate] = useState(todayIso);
  const [isJamMulai, setIsJamMulai] = useState('09:00');
  const [isAplikasi, setIsAplikasi] = useState<string>(ISSUE_APPS[0]);
  const [isDowntime, setIsDowntime] = useState<string>('15');
  const [isRootCause, setIsRootCause] = useState('');

  // Pansol state
  const [paDate, setPaDate] = useState(todayIso);
  const [paJamUpload, setPaJamUpload] = useState(getCurrentHhMm);
  const [paCreator, setPaCreator] = useState('');
  const [paJudul, setPaJudul] = useState('');
  const [paReplacesId, setPaReplacesId] = useState('');
  const [paPdf, setPaPdf] = useState<{
    dataUrl: string;
    fileName: string;
    mimeType: string;
    sizeLabel: string;
  } | null>(null);

  const activePansolOptions = useMemo(
    () =>
      [...(dataset.pansol || [])]
        .filter((p) => p.status !== 'expired')
        .sort((a, b) =>
          `${b.isoDate} ${b.jamUpload}`.localeCompare(`${a.isoDate} ${a.jamUpload}`)
        ),
    [dataset.pansol]
  );

  // Custom menu input state
  const [cmDate, setCmDate] = useState(todayIso);
  const [cmValues, setCmValues] = useState<Record<string, string>>({});
  const [cmFiles, setCmFiles] = useState<Record<string, CustomFileUpload>>({});

  const allowedInputTabs = useMemo<InputTab[]>(() => {
    const base: InputTab[] = (['briefing', 'overtime', 'issue', 'pansol'] as InputTab[]).filter(
      (t) => canAccessMenu(t)
    );
    const custom = customMenus
      .map((m) => `custom:${m.id}` as InputTab)
      .filter((t) => canAccessMenu(t));
    return [...base, ...custom];
  }, [canAccessMenu, customMenus]);

  const activeCustomMenu = useMemo(() => {
    if (!isCustomTab(activeTab)) return null;
    const id = getCustomMenuIdFromTab(activeTab);
    return customMenus.find((m) => m.id === id) ?? null;
  }, [activeTab, customMenus]);

  useEffect(() => {
    if (open) {
      const nextTab = canAccessMenu(initialTab)
        ? initialTab
        : allowedInputTabs[0] ?? initialTab;
      setActiveTab(nextTab);
      setPaJamUpload(getCurrentHhMm());
    }
  }, [open, initialTab, canAccessMenu, allowedInputTabs]);

  useEffect(() => {
    if (open && allowedInputTabs.length > 0 && !canAccessMenu(activeTab)) {
      setActiveTab(allowedInputTabs[0]);
    }
  }, [open, activeTab, canAccessMenu, allowedInputTabs]);

  useEffect(() => {
    if (!activeCustomMenu) return;
    const initialVals: Record<string, string> = {};
    activeCustomMenu.fields.forEach((f) => {
      if (f.type === 'select' && f.options && f.options.length > 0) {
        initialVals[f.key] = f.options[0];
      } else if (f.type === 'auto_time') {
        initialVals[f.key] = getCurrentHhMm();
      } else {
        initialVals[f.key] = '';
      }
    });
    setCmDate(formatIsoDate(new Date()));
    setCmValues(initialVals);
    setCmFiles({});
  }, [activeCustomMenu, open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      setPaJamUpload(getCurrentHhMm());
    }, 15000);
    return () => window.clearInterval(timer);
  }, [open]);

  const parsedDuration = parseFloat(otDurasi) || 0;
  const computedSchedule = calculateOtSchedule(otShift, parsedDuration);
  const effectiveSchedule = otScheduleOverride.trim() || computedSchedule;

  const bulkPreview = useMemo(() => {
    if (!showBulkPaste || !bulkPasteText.trim()) return null;
    return parseBulkOvertimeText(bulkPasteText, otShift, parsedDuration || 2);
  }, [showBulkPaste, bulkPasteText, otShift, parsedDuration]);

  if (!open) return null;

  const handleAddNameField = () => {
    if (otNames.length >= 10) return;
    setOtNames((prev) => [...prev, '']);
  };

  const handleUpdateNameField = (index: number, value: string) => {
    setOtNames((prev) => prev.map((n, i) => (i === index ? value : n)));
  };

  const handleRemoveNameField = (index: number) => {
    if (otNames.length <= 1) return;
    setOtNames((prev) => prev.filter((_, i) => i !== index));
  };

  const handleBriefingPhotoChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    startFilePrep('Memproses & mengompresi foto briefing...', file.name);
    try {
      setFilePrepProgress(45);
      const resized = await resizeImageFileToDataUrl(file, 1024, 0.82);
      setFilePrepProgress(95);
      setBrPhoto(resized);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memproses foto briefing.',
        'error'
      );
    } finally {
      finishFilePrep();
      e.target.value = '';
    }
  };

  const handleOvertimeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let rowsToSubmit = [];

      if (showBulkPaste && bulkPasteText.trim()) {
        const parsed = parseBulkOvertimeText(
          bulkPasteText,
          otShift,
          parsedDuration || 2
        );
        if (parsed.entries.length === 0) {
          showToast('Tidak ada baris nama yang valid pada Bulk Paste.', 'error');
          return;
        }
        rowsToSubmit = parsed.entries.map((entry, idx) => ({
          id: `ot-${Date.now()}-${idx}`,
          tipe: 'overtime' as const,
          tanggal: otDate,
          nama: entry.nama,
          shiftCode: entry.shiftCode,
          shiftTime: entry.shiftTime,
          durasi: entry.durasi,
          reasonCategory: otReasonCategory,
          reasonDetail: otReasonDetail.trim(),
        }));
      } else {
        const cleanNames = otNames
          .map((n) => n.trim().toUpperCase())
          .filter(Boolean);
        if (cleanNames.length === 0) {
          showToast('Minimal isi 1 nama CHO.', 'error');
          return;
        }
        if (parsedDuration <= 0) {
          showToast('Durasi overtime harus lebih dari 0 jam.', 'error');
          return;
        }
        rowsToSubmit = cleanNames.map((nama, idx) => ({
          id: `ot-${Date.now()}-${idx}`,
          tipe: 'overtime' as const,
          tanggal: otDate,
          nama,
          shiftCode: otShift,
          shiftTime: effectiveSchedule,
          durasi: parsedDuration,
          reasonCategory: otReasonCategory,
          reasonDetail: otReasonDetail.trim(),
        }));
      }

      await runWithProgress(
        {
          hasAttachment: false,
          fileName: `${rowsToSubmit.length} data overtime`,
        },
        () => addOvertimeRows(rowsToSubmit)
      );
      setOtNames(['']);
      setBulkPasteText('');
      setShowBulkPaste(false);
      setOtReasonDetail('');
      setOtScheduleOverride('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleBriefingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brPic.trim() || !brMateri.trim()) {
      showToast('PIC dan materi briefing wajib diisi.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await runWithProgress(
        {
          hasAttachment: Boolean(brPhoto?.dataUrl),
          attachmentKind: 'foto',
          fileName: brPhoto?.fileName,
        },
        () =>
          addBriefingRow({
            id: `br-${Date.now()}`,
            tipe: 'briefing',
            tanggal: brDate,
            kategori: brKategori,
            materi: brMateri.trim(),
            pic: brPic.trim().toUpperCase(),
            fotoBase64: brPhoto?.dataUrl,
            fotoFileName: brPhoto?.fileName,
            fotoMimeType: brPhoto?.mimeType,
          })
      );
      setBrPic('');
      setBrMateri('');
      setBrPhoto(null);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const dt = parseInt(isDowntime, 10);
    if (!isRootCause.trim() || !Number.isFinite(dt) || dt < 0) {
      showToast('Downtime dan Root Cause wajib diisi dengan benar.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await runWithProgress(
        {
          hasAttachment: false,
          fileName: `Log gangguan ${isAplikasi}`,
        },
        () =>
          addIssueRow({
            id: `is-${Date.now()}`,
            tipe: 'issue',
            tanggal: isDate,
            aplikasi: isAplikasi,
            jamMulai: isJamMulai,
            downtime: dt,
            rootCause: isRootCause.trim(),
          })
      );
      setIsRootCause('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handlePansolPdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      showToast('Hanya file format PDF (.pdf) yang diperbolehkan.', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Ukuran PDF maksimal 10 MB.', 'error');
      e.target.value = '';
      return;
    }
    startFilePrep('Membaca file PDF...', file.name);
    const reader = new FileReader();
    reader.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        setFilePrepProgress(15 + (ev.loaded / ev.total) * 80);
      }
    };
    reader.onload = () => {
      finishFilePrep();
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        showToast('Gagal membaca file PDF.', 'error');
        return;
      }
      setPaPdf({
        dataUrl,
        fileName: file.name,
        mimeType: 'application/pdf',
        sizeLabel: formatFileSize(file.size),
      });
    };
    reader.onerror = () => {
      finishFilePrep();
      showToast('Gagal membaca file PDF.', 'error');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCustomPdfChange = (
    fieldKey: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      showToast('Hanya file PDF (.pdf) yang diperbolehkan.', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Ukuran PDF maksimal 10 MB.', 'error');
      e.target.value = '';
      return;
    }
    startFilePrep('Membaca file PDF...', file.name);
    const reader = new FileReader();
    reader.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        setFilePrepProgress(15 + (ev.loaded / ev.total) * 80);
      }
    };
    reader.onload = () => {
      finishFilePrep();
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) {
        setCmFiles((prev) => ({
          ...prev,
          [fieldKey]: {
            base64: dataUrl,
            fileName: file.name,
            mimeType: 'application/pdf',
          },
        }));
      }
    };
    reader.onerror = () => {
      finishFilePrep();
      showToast('Gagal membaca file PDF.', 'error');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCustomImageChange = async (
    fieldKey: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    startFilePrep('Memproses & mengompresi gambar...', file.name);
    try {
      setFilePrepProgress(45);
      const resized = await resizeImageFileToDataUrl(file, 1024, 0.82);
      setFilePrepProgress(95);
      setCmFiles((prev) => ({
        ...prev,
        [fieldKey]: {
          base64: resized.dataUrl,
          fileName: resized.fileName,
          mimeType: resized.mimeType,
        },
      }));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memproses gambar.',
        'error'
      );
    } finally {
      finishFilePrep();
      e.target.value = '';
    }
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomMenu) return;

    const lockedTime = getCurrentHhMm();
    const cleanedValues: Record<string, string> = {};

    for (const f of activeCustomMenu.fields) {
      if (f.type === 'auto_time') {
        cleanedValues[f.key] = lockedTime;
        continue;
      }
      if (f.type === 'pdf' || f.type === 'image') {
        if (f.required && !cmFiles[f.key]) {
          showToast(`Kolom "${f.label}" wajib diunggah.`, 'error');
          return;
        }
        cleanedValues[f.key] = cmFiles[f.key]?.base64 || '';
        continue;
      }
      const val = String(cmValues[f.key] ?? '').trim();
      if (f.required && !val) {
        showToast(`Kolom "${f.label}" wajib diisi.`, 'error');
        return;
      }
      cleanedValues[f.key] = val;
    }

    const attachedFiles = Object.values(cmFiles);
    const firstFile = attachedFiles[0];
    const attachmentKind: 'pdf' | 'foto' | 'file' =
      firstFile?.mimeType === 'application/pdf'
        ? 'pdf'
        : firstFile?.mimeType?.startsWith('image/')
        ? 'foto'
        : 'file';

    setSubmitting(true);
    try {
      await runWithProgress(
        {
          hasAttachment: attachedFiles.length > 0,
          attachmentKind,
          fileName: firstFile?.fileName || activeCustomMenu.name,
        },
        () =>
          addCustomRow(
            {
              id: `cm-${activeCustomMenu.id}-${Date.now()}`,
              tipe: 'custom',
              menuId: activeCustomMenu.id,
              tanggal: cmDate,
              values: cleanedValues,
              files: attachedFiles.length > 0 ? cmFiles : undefined,
            },
            activeCustomMenu.name
          )
      );
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handlePansolSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paCreator.trim() || !paJudul.trim()) {
      showToast('Creator dan Judul Pansol wajib diisi.', 'error');
      return;
    }
    if (!paPdf) {
      showToast('File PDF Pansol wajib diunggah.', 'error');
      return;
    }
    const lockedJam = getCurrentHhMm();
    setPaJamUpload(lockedJam);
    setSubmitting(true);
    try {
      await runWithProgress(
        {
          hasAttachment: true,
          attachmentKind: 'pdf',
          fileName: paPdf.fileName,
        },
        () =>
          addPansolRow({
            id: `pa-${Date.now()}`,
            tipe: 'pansol',
            tanggal: paDate,
            jamUpload: lockedJam,
            creator: paCreator.trim().toUpperCase(),
            judul: paJudul.trim(),
            pdfBase64: paPdf.dataUrl,
            pdfFileName: paPdf.fileName,
            pdfMimeType: paPdf.mimeType,
            replacesPansolId: paReplacesId || undefined,
          })
      );
      setPaCreator('');
      setPaJudul('');
      setPaReplacesId('');
      setPaPdf(null);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 rounded-xl bg-white border border-[#D5E1F2] text-xs font-medium text-[#0F1F3D] placeholder-slate-400 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100';

  return (
    <div className="fixed inset-0 z-50 bg-[#091836]/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-2xl border border-[#DCE6F5] shadow-2xl max-w-xl w-full overflow-hidden max-h-[92vh] flex flex-col">
        <div className="bola-hero px-5 py-3.5 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BolaLogo size="sm" customLogo={customLogo} />
            <div>
              <h3 className="font-extrabold text-sm sm:text-base tracking-tight">
                Input data BOLA
              </h3>
              <p className="text-[11px] text-blue-100/80">
                Catat briefing, overtime, log gangguan, atau upload Pansol
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup modal input"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-full text-blue-100 hover:text-white hover:bg-white/15 disabled:opacity-40 disabled:pointer-events-none transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <UploadProgressBar
          visible={uploadProgress.active}
          progress={uploadProgress.progress}
          label={uploadProgress.label}
          sublabel={uploadProgress.sublabel}
          completed={uploadProgress.completed}
        />

        <div className="px-5 pt-3.5 pb-1 bg-white">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#EDF4FE] border border-[#D5E1F2] text-[11px] font-bold">
            {canAccessMenu('briefing') && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setActiveTab('briefing')}
              className={`flex-1 min-w-[90px] py-1.5 px-2.5 rounded-xl inline-flex items-center justify-center gap-1 transition disabled:opacity-60 disabled:pointer-events-none ${
                activeTab === 'briefing'
                  ? 'bg-gradient-to-r from-[#102B63] to-[#2563EB] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0F1F3D]'
              }`}
            >
              <Megaphone className="w-3 h-3" />
              Briefing
            </button>
            )}
            {canAccessMenu('overtime') && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setActiveTab('overtime')}
              className={`flex-1 min-w-[90px] py-1.5 px-2.5 rounded-xl inline-flex items-center justify-center gap-1 transition disabled:opacity-60 disabled:pointer-events-none ${
                activeTab === 'overtime'
                  ? 'bg-gradient-to-r from-[#102B63] to-[#2563EB] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0F1F3D]'
              }`}
            >
              <Clock3 className="w-3 h-3" />
              Overtime
            </button>
            )}
            {canAccessMenu('issue') && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setActiveTab('issue')}
              className={`flex-1 min-w-[105px] py-1.5 px-2.5 rounded-xl inline-flex items-center justify-center gap-1 transition disabled:opacity-60 disabled:pointer-events-none ${
                activeTab === 'issue'
                  ? 'bg-gradient-to-r from-[#102B63] to-[#2563EB] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0F1F3D]'
              }`}
            >
              <AlertTriangle className="w-3 h-3" />
              Log Gangguan
            </button>
            )}
            {canAccessMenu('pansol') && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setActiveTab('pansol')}
              className={`flex-1 min-w-[90px] py-1.5 px-2.5 rounded-xl inline-flex items-center justify-center gap-1 transition disabled:opacity-60 disabled:pointer-events-none ${
                activeTab === 'pansol'
                  ? 'bg-gradient-to-r from-[#102B63] to-[#2563EB] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0F1F3D]'
              }`}
            >
              <FileText className="w-3 h-3" />
              Pansol
            </button>
            )}
            {customMenus
              .filter((menu) => canAccessMenu(`custom:${menu.id}`))
              .map((menu) => {
              const tabKey: DashboardTab = `custom:${menu.id}`;
              const CmIcon = getCustomMenuIcon(menu.icon);
              return (
                <button
                  key={menu.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => setActiveTab(tabKey)}
                  className={`flex-1 min-w-[95px] py-1.5 px-2.5 rounded-xl inline-flex items-center justify-center gap-1 transition disabled:opacity-60 disabled:pointer-events-none ${
                    activeTab === tabKey
                      ? 'bg-gradient-to-r from-[#102B63] to-[#2563EB] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#0F1F3D]'
                  }`}
                >
                  <CmIcon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{menu.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3.5 overflow-y-auto custom-scrollbar">
          {activeTab === 'briefing' && (
            <form onSubmit={handleBriefingSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="briefingDate"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Tanggal briefing
                  </label>
                  <input
                    id="briefingDate"
                    name="briefingDate"
                    type="date"
                    required
                    value={brDate}
                    onChange={(e) => setBrDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="briefingPic"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    PIC penyampai
                  </label>
                  <input
                    id="briefingPic"
                    name="briefingPic"
                    type="text"
                    required
                    value={brPic}
                    onChange={(e) => setBrPic(e.target.value)}
                    placeholder="cth: SPV Moch Fajar Zamar"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="briefingCategory"
                  className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                >
                  Kategori materi
                </label>
                <select
                  id="briefingCategory"
                  name="briefingCategory"
                  value={brKategori}
                  onChange={(e) => setBrKategori(e.target.value)}
                  className={inputClass}
                >
                  {BRIEFING_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="briefingMateri"
                  className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                >
                  Materi / poin briefing
                </label>
                <textarea
                  id="briefingMateri"
                  name="briefingMateri"
                  rows={3}
                  required
                  value={brMateri}
                  onChange={(e) => setBrMateri(e.target.value)}
                  placeholder="Tuliskan ringkasan materi briefing tim CHO..."
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="briefingPhotoInput"
                  className="block text-[11px] font-bold text-[#0F1F3D]"
                >
                  Foto dokumentasi (opsional, maks 1024px)
                </label>

                {brPhoto ? (
                  <div className="rounded-xl overflow-hidden border border-[#D5E1F2] bg-[#EDF4FE] p-2.5">
                    <img
                      src={brPhoto.dataUrl}
                      alt="Preview Foto Briefing"
                      className="max-h-40 mx-auto rounded-lg object-contain"
                    />
                    <div className="mt-2 flex justify-center">
                      <button
                        type="button"
                        onClick={() => setBrPhoto(null)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-rose-600 border border-rose-200 text-[11px] font-bold hover:bg-rose-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        Hapus foto ({brPhoto.fileName})
                      </button>
                    </div>
                  </div>
                ) : (
                  <label
                    htmlFor="briefingPhotoInput"
                    className="flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-[#93C5FD] hover:border-[#2563EB] bg-[#EDF4FE]/70 cursor-pointer text-[11px] font-bold text-[#1D4ED8] transition"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>Pilih foto dokumentasi (JPG / PNG / WebP)</span>
                    <input
                      id="briefingPhotoInput"
                      name="briefingPhotoInput"
                      type="file"
                      accept="image/*"
                      onChange={handleBriefingPhotoChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="px-4 py-2 rounded-full border border-[#D5E1F2] bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#3B82F6] hover:opacity-95 disabled:opacity-60 text-white text-xs font-bold shadow transition"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {submitting
                    ? brPhoto
                      ? 'Mengunggah...'
                      : 'Menyimpan...'
                    : 'Simpan briefing'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'overtime' && (
            <form onSubmit={handleOvertimeSubmit} className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-2.5">
                <div className="flex-1 min-w-[160px]">
                  <label
                    htmlFor="otDateInput"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Tanggal overtime
                  </label>
                  <input
                    id="otDateInput"
                    name="otDateInput"
                    type="date"
                    required
                    value={otDate}
                    onChange={(e) => setOtDate(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowBulkPaste((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[11px] font-bold border transition ${
                    showBulkPaste
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-[#EDF4FE] text-[#1D4ED8] border-[#D5E1F2] hover:border-[#3B82F6]'
                  }`}
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  {showBulkPaste ? 'Kembali ke Input Satuan' : 'Mode Bulk Paste'}
                </button>
              </div>

              {showBulkPaste ? (
                <div className="space-y-2 p-3 rounded-xl bg-[#EDF4FE] border border-[#BFD4F2]">
                  <div className="text-xs font-extrabold text-[#0F1F3D]">
                    Tempel daftar CHO (1 baris per orang)
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Contoh: <code>HENDRA WIJAYA FAG 2</code> atau{' '}
                    <code>DIMAS ANGGARA FBE 2.5</code>
                  </p>
                  <textarea
                    id="bulkPasteTextarea"
                    name="bulkPasteTextarea"
                    rows={4}
                    value={bulkPasteText}
                    onChange={(e) => setBulkPasteText(e.target.value)}
                    placeholder={'HENDRA WIJAYA FAG 2\nDIMAS ANGGARA FBE 2.5'}
                    className="w-full p-2.5 rounded-xl border border-[#BFD4F2] bg-white text-xs font-mono text-[#0F1F3D] focus:outline-none focus:border-[#2563EB]"
                  />
                  {bulkPreview && (
                    <div className="text-[11px] space-y-0.5">
                      <div className="font-bold text-[#1D4ED8]">
                        Terdeteksi {bulkPreview.entries.length} entri valid
                      </div>
                      {bulkPreview.entries.slice(0, 5).map((en, i) => (
                        <div key={i} className="text-slate-700">
                          • <strong>{en.nama}</strong> — {en.shiftCode} ({en.shiftTime}) •{' '}
                          {formatHoursId(en.durasi)} jam
                        </div>
                      ))}
                      {bulkPreview.warnings.map((w, i) => (
                        <div key={i} className="text-rose-600 font-semibold">
                          {w}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="otNameInput-0"
                        className="text-[11px] font-bold text-[#0F1F3D]"
                      >
                        Nama personel CHO ({otNames.length}/10)
                      </label>
                      {otNames.length < 10 && (
                        <button
                          type="button"
                          onClick={handleAddNameField}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EDF4FE] hover:bg-[#DCE9FE] text-[11px] font-bold text-[#1D4ED8] transition"
                        >
                          <Plus className="w-3 h-3" />
                          Tambah nama
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {otNames.map((name, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <input
                            id={`otNameInput-${idx}`}
                            name={`otNameInput-${idx}`}
                            type="text"
                            required={idx === 0}
                            value={name}
                            onChange={(e) =>
                              handleUpdateNameField(idx, e.target.value)
                            }
                            placeholder={`Nama CHO #${idx + 1} (cth: HENDRA WIJAYA)`}
                            className={`${inputClass} uppercase`}
                          />
                          {otNames.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Hapus baris nama #${idx + 1}`}
                              onClick={() => handleRemoveNameField(idx)}
                              className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label
                        htmlFor="otShiftSelect"
                        className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                      >
                        Shift
                      </label>
                      <select
                        id="otShiftSelect"
                        name="otShiftSelect"
                        value={otShift}
                        onChange={(e) => {
                          setOtShift(e.target.value as ShiftCode);
                          setOtScheduleOverride('');
                        }}
                        className={inputClass}
                      >
                        {SELECTABLE_SHIFTS.map((code) => (
                          <option key={code} value={code}>
                            {SHIFT_CATALOG[code].label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="otDurationInput"
                        className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                      >
                        Durasi (jam)
                      </label>
                      <input
                        id="otDurationInput"
                        name="otDurationInput"
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="24"
                        required
                        value={otDurasi}
                        onChange={(e) => {
                          setOtDurasi(e.target.value);
                          setOtScheduleOverride('');
                        }}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="otScheduleInput"
                        className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                      >
                        Jadwal OT (otomatis)
                      </label>
                      <input
                        id="otScheduleInput"
                        name="otScheduleInput"
                        type="text"
                        required
                        value={effectiveSchedule}
                        onChange={(e) => setOtScheduleOverride(e.target.value)}
                        className={`${inputClass} bg-[#EDF4FE]/60`}
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="otReasonCategory"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Kategori Reason Overtime
                  </label>
                  <select
                    id="otReasonCategory"
                    name="otReasonCategory"
                    value={otReasonCategory}
                    onChange={(e) => setOtReasonCategory(e.target.value)}
                    className={inputClass}
                  >
                    {REASON_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="otReasonDetail"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Detail Reason Overtime (opsional)
                  </label>
                  <input
                    id="otReasonDetail"
                    name="otReasonDetail"
                    type="text"
                    value={otReasonDetail}
                    onChange={(e) => setOtReasonDetail(e.target.value)}
                    placeholder="cth: Backlog antrean sore"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="px-4 py-2 rounded-full border border-[#D5E1F2] bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#3B82F6] hover:opacity-95 disabled:opacity-60 text-white text-xs font-bold shadow transition"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {submitting ? 'Menyimpan...' : 'Simpan overtime'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'issue' && (
            <form onSubmit={handleIssueSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="issueDateInput"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Tanggal kejadian
                  </label>
                  <input
                    id="issueDateInput"
                    name="issueDateInput"
                    type="date"
                    required
                    value={isDate}
                    onChange={(e) => setIsDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="issueStartTime"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Jam mulai
                  </label>
                  <input
                    id="issueStartTime"
                    name="issueStartTime"
                    type="time"
                    required
                    value={isJamMulai}
                    onChange={(e) => setIsJamMulai(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="issueAppSelect"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Aplikasi / sistem
                  </label>
                  <select
                    id="issueAppSelect"
                    name="issueAppSelect"
                    value={isAplikasi}
                    onChange={(e) => setIsAplikasi(e.target.value)}
                    className={inputClass}
                  >
                    {ISSUE_APPS.map((app) => (
                      <option key={app} value={app}>
                        {app}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="issueDowntimeInput"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Durasi downtime (menit)
                  </label>
                  <input
                    id="issueDowntimeInput"
                    name="issueDowntimeInput"
                    type="number"
                    min="0"
                    required
                    value={isDowntime}
                    onChange={(e) => setIsDowntime(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="issueRootCause"
                  className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                >
                  Root cause &amp; dampak
                </label>
                <textarea
                  id="issueRootCause"
                  name="issueRootCause"
                  rows={3}
                  required
                  value={isRootCause}
                  onChange={(e) => setIsRootCause(e.target.value)}
                  placeholder="Jelaskan kendala, gejala, dan dampaknya ke tim CHO..."
                  className={inputClass}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="px-4 py-2 rounded-full border border-[#D5E1F2] bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#3B82F6] hover:opacity-95 disabled:opacity-60 text-white text-xs font-bold shadow transition"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {submitting ? 'Menyimpan...' : 'Simpan log gangguan'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'pansol' && (
            <form onSubmit={handlePansolSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="pansolDateInput"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Tgl Upload
                  </label>
                  <input
                    id="pansolDateInput"
                    name="pansolDateInput"
                    type="date"
                    required
                    value={paDate}
                    onChange={(e) => setPaDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="pansolJamLocked"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Jam Upload (otomatis)
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-[#1D4ED8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="pansolJamLocked"
                      name="pansolJamLocked"
                      type="text"
                      readOnly
                      value={`${paJamUpload} WIB`}
                      title="Jam upload dikunci otomatis sesuai waktu submit"
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#EEF3FA] border border-[#D5E1F2] text-xs font-bold text-slate-600 cursor-not-allowed select-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="pansolCreatorInput"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Creator
                  </label>
                  <input
                    id="pansolCreatorInput"
                    name="pansolCreatorInput"
                    type="text"
                    required
                    value={paCreator}
                    onChange={(e) => setPaCreator(e.target.value)}
                    placeholder="cth: CHO / Nama Pembuat"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="pansolJudulInput"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Judul Pansol
                  </label>
                  <input
                    id="pansolJudulInput"
                    name="pansolJudulInput"
                    type="text"
                    required
                    value={paJudul}
                    onChange={(e) => setPaJudul(e.target.value)}
                    placeholder="cth: Panduan Solusi Eskalasi..."
                    className={inputClass}
                  />
                </div>
              </div>

              {activePansolOptions.length > 0 && (
                <div>
                  <label
                    htmlFor="pansolReplacesSelect"
                    className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
                  >
                    Menggantikan Konten Lama / Expired (Opsional)
                  </label>
                  <select
                    id="pansolReplacesSelect"
                    name="pansolReplacesSelect"
                    value={paReplacesId}
                    onChange={(e) => setPaReplacesId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">— Dokumen baru (tidak menggantikan konten lama) —</option>
                    {activePansolOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.judul} ({item.fullDate} · {item.creator})
                      </option>
                    ))}
                  </select>
                  {paReplacesId && (
                    <p className="mt-1 text-[10.5px] font-medium text-amber-800">
                      Konten lama yang dipilih otomatis ditandai{' '}
                      <strong>Expired</strong> dan diberi info bahwa dokumen sudah
                      berubah menjadi konten baru ini.
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-[#0F1F3D] mb-1">
                  Upload PDF (maks. 10 MB)
                </label>
                {paPdf ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#EDF4FE] border border-[#BFD4F2]">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0F1F3D] truncate">
                          {paPdf.fileName}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {paPdf.sizeLabel} • Siap diunggah
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPaPdf(null)}
                      className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                      title="Hapus file PDF"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-1 px-4 py-4 rounded-xl border border-dashed border-[#93C5FD] bg-[#F8FBFF] hover:bg-[#EDF4FE] text-[#1D4ED8] cursor-pointer transition">
                    <FileUp className="w-5 h-5" />
                    <span className="text-xs font-bold">Pilih dokumen PDF (.pdf)</span>
                    <span className="text-[10px] text-slate-500">
                      PDF akan disimpan otomatis ke Google Drive BOLA
                    </span>
                    <input
                      id="pansolPdfInput"
                      name="pansolPdfInput"
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={handlePansolPdfChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="px-4 py-2 rounded-full border border-[#D5E1F2] bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#3B82F6] hover:opacity-95 disabled:opacity-60 text-white text-xs font-bold shadow transition"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {submitting ? 'Mengunggah PDF...' : 'Simpan Pansol'}
                </button>
              </div>
            </form>
          )}

          {activeCustomMenu && (
            <form onSubmit={handleCustomSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#0F1F3D] mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={cmDate}
                  onChange={(e) => setCmDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              {activeCustomMenu.fields.map((f) => {
                const val = cmValues[f.key] ?? '';
                const uploaded = cmFiles[f.key];

                if (f.type === 'auto_time') {
                  return (
                    <div key={f.key}>
                      <label className="block text-[11px] font-bold text-[#0F1F3D] mb-1">
                        {f.label} (terkunci jam submit)
                      </label>
                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 text-[#1D4ED8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          readOnly
                          value={`${paJamUpload} WIB`}
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D5E1F2] bg-[#EEF3FA] text-xs font-bold text-slate-600 cursor-not-allowed"
                        />
                      </div>
                    </div>
                  );
                }

                if (f.type === 'textarea') {
                  return (
                    <div key={f.key}>
                      <label className="block text-[11px] font-bold text-[#0F1F3D] mb-1">
                        {f.label}
                        {f.required ? ' *' : ''}
                      </label>
                      <textarea
                        rows={3}
                        required={f.required}
                        value={val}
                        onChange={(e) =>
                          setCmValues((prev) => ({
                            ...prev,
                            [f.key]: e.target.value,
                          }))
                        }
                        placeholder={f.placeholder || `Masukkan ${f.label.toLowerCase()}...`}
                        className={inputClass}
                      />
                    </div>
                  );
                }

                if (f.type === 'select') {
                  return (
                    <div key={f.key}>
                      <label className="block text-[11px] font-bold text-[#0F1F3D] mb-1">
                        {f.label}
                        {f.required ? ' *' : ''}
                      </label>
                      <select
                        required={f.required}
                        value={val}
                        onChange={(e) =>
                          setCmValues((prev) => ({
                            ...prev,
                            [f.key]: e.target.value,
                          }))
                        }
                        className={inputClass}
                      >
                        {(f.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }

                if (f.type === 'pdf') {
                  return (
                    <div key={f.key}>
                      <label className="block text-[11px] font-bold text-[#0F1F3D] mb-1">
                        {f.label}
                        {f.required ? ' *' : ''} (PDF maks. 10 MB)
                      </label>
                      {uploaded ? (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#EDF4FE] border border-[#BFD4F2]">
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                            <span className="text-xs font-bold text-[#0F1F3D] truncate">
                              {uploaded.fileName}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setCmFiles((prev) => {
                                const next = { ...prev };
                                delete next[f.key];
                                return next;
                              })
                            }
                            className="p-1 rounded-full text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-[#93C5FD] bg-[#F8FBFF] hover:bg-[#EDF4FE] text-[#1D4ED8] text-xs font-bold cursor-pointer transition">
                          <FileUp className="w-4 h-4" />
                          <span>Pilih dokumen PDF (.pdf)</span>
                          <input
                            type="file"
                            accept="application/pdf,.pdf"
                            onChange={(e) => handleCustomPdfChange(f.key, e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  );
                }

                if (f.type === 'image') {
                  return (
                    <div key={f.key}>
                      <label className="block text-[11px] font-bold text-[#0F1F3D] mb-1">
                        {f.label}
                        {f.required ? ' *' : ''}
                      </label>
                      {uploaded ? (
                        <div className="rounded-xl overflow-hidden border border-[#D5E1F2] bg-[#EDF4FE] p-2.5">
                          <img
                            src={uploaded.base64}
                            alt={f.label}
                            className="max-h-36 mx-auto rounded-lg object-contain"
                          />
                          <div className="mt-2 flex justify-center">
                            <button
                              type="button"
                              onClick={() =>
                                setCmFiles((prev) => {
                                  const next = { ...prev };
                                  delete next[f.key];
                                  return next;
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-rose-600 border border-rose-200 text-[11px] font-bold"
                            >
                              <Trash2 className="w-3 h-3" />
                              Hapus ({uploaded.fileName})
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-[#93C5FD] bg-[#EDF4FE]/70 hover:border-[#2563EB] text-[#1D4ED8] text-[11px] font-bold cursor-pointer transition">
                          <ImagePlus className="w-4 h-4" />
                          <span>Pilih foto / gambar (JPG / PNG / WebP)</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleCustomImageChange(f.key, e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  );
                }

                return (
                  <div key={f.key}>
                    <label className="block text-[11px] font-bold text-[#0F1F3D] mb-1">
                      {f.label}
                      {f.required ? ' *' : ''}
                    </label>
                    <input
                      type={
                        f.type === 'number'
                          ? 'number'
                          : f.type === 'time'
                          ? 'time'
                          : 'text'
                      }
                      step={f.type === 'number' ? 'any' : undefined}
                      required={f.required}
                      value={val}
                      onChange={(e) =>
                        setCmValues((prev) => ({
                          ...prev,
                          [f.key]: e.target.value,
                        }))
                      }
                      placeholder={f.placeholder || `Masukkan ${f.label.toLowerCase()}...`}
                      className={inputClass}
                    />
                  </div>
                );
              })}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="px-4 py-2 rounded-full border border-[#D5E1F2] bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#3B82F6] hover:opacity-95 disabled:opacity-60 text-white text-xs font-bold shadow transition"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {submitting
                    ? Object.keys(cmFiles).length > 0
                      ? 'Mengunggah...'
                      : 'Menyimpan...'
                    : `Simpan ${activeCustomMenu.name}`}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
