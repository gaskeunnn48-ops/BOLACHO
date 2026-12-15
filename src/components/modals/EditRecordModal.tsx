import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Clock3,
  FileText,
  FileUp,
  ImagePlus,
  Loader2,
  Lock,
  Megaphone,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CustomFileUpload,
  EditTarget,
  PansolStatus,
  ShiftCode,
  UpdateRecordPayload,
} from '../../types/dashboard';
import { getCustomMenuIcon, getDriveImageDisplayUrl } from '../../utils/customMenus';
import { useAuth } from '../../context/AuthContext';
import { useDashboard } from '../../context/DashboardContext';
import { useToast } from '../../context/ToastContext';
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

interface EditRecordModalProps {
  target: EditTarget | null;
  onClose: () => void;
  onSubmit: (payload: UpdateRecordPayload) => Promise<void>;
}

export function EditRecordModal({
  target,
  onClose,
  onSubmit,
}: EditRecordModalProps) {
  const { isAdmin } = useAuth();
  const { customLogo, dataset, updatePansolStatus } = useDashboard();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const {
    state: uploadProgress,
    startFilePrep,
    setFilePrepProgress,
    finishFilePrep,
    runWithProgress,
  } = useUploadProgress();

  // Overtime state
  const [otDate, setOtDate] = useState('');
  const [otNama, setOtNama] = useState('');
  const [otShift, setOtShift] = useState<ShiftCode>('FAG');
  const [otDurasi, setOtDurasi] = useState('2');
  const [otSchedule, setOtSchedule] = useState('');
  const [otReasonCat, setOtReasonCat] = useState<string>(REASON_CATEGORIES[0]);
  const [otReasonDetail, setOtReasonDetail] = useState('');

  // Briefing state
  const [brDate, setBrDate] = useState('');
  const [brPic, setBrPic] = useState('');
  const [brKategori, setBrKategori] = useState<string>(BRIEFING_CATEGORIES[0]);
  const [brMateri, setBrMateri] = useState('');
  const [brClearPhoto, setBrClearPhoto] = useState(false);
  const [brNewPhoto, setBrNewPhoto] = useState<{
    dataUrl: string;
    fileName: string;
    mimeType: string;
  } | null>(null);

  // Issue state
  const [isDate, setIsDate] = useState('');
  const [isJamMulai, setIsJamMulai] = useState('09:00');
  const [isAplikasi, setIsAplikasi] = useState<string>(ISSUE_APPS[0]);
  const [isDowntime, setIsDowntime] = useState('15');
  const [isRootCause, setIsRootCause] = useState('');

  // Pansol state
  const [paDate, setPaDate] = useState('');
  const [paJamUpload, setPaJamUpload] = useState('');
  const [paCreator, setPaCreator] = useState('');
  const [paJudul, setPaJudul] = useState('');
  const [paStatus, setPaStatus] = useState<PansolStatus>('active');
  const [paReplacedById, setPaReplacedById] = useState('');
  const [paNewPdf, setPaNewPdf] = useState<{
    dataUrl: string;
    fileName: string;
    mimeType: string;
  } | null>(null);

  // Custom menu state
  const [cmDate, setCmDate] = useState('');
  const [cmValues, setCmValues] = useState<Record<string, string>>({});
  const [cmNewFiles, setCmNewFiles] = useState<Record<string, CustomFileUpload>>({});

  useEffect(() => {
    if (!target) return;
    if (target.tipe === 'overtime') {
      const r = target.record;
      setOtDate(r.isoDate);
      setOtNama(r.nama);
      setOtShift(r.shiftCode);
      setOtDurasi(String(r.durasi));
      setOtSchedule(r.shiftTime);
      setOtReasonCat(r.reasonCategory);
      setOtReasonDetail(r.reasonDetail);
    } else if (target.tipe === 'briefing') {
      const r = target.record;
      setBrDate(r.isoDate);
      setBrPic(r.pic);
      setBrKategori(r.kategori);
      setBrMateri(r.materi);
      setBrClearPhoto(false);
      setBrNewPhoto(null);
    } else if (target.tipe === 'issue') {
      const r = target.record;
      setIsDate(r.isoDate);
      setIsJamMulai(r.jamMulai);
      setIsAplikasi(r.aplikasi);
      setIsDowntime(String(r.downtime));
      setIsRootCause(r.rootCause);
    } else if (target.tipe === 'pansol') {
      const r = target.record;
      setPaDate(r.isoDate);
      setPaJamUpload(r.jamUpload);
      setPaCreator(r.creator);
      setPaJudul(r.judul);
      setPaStatus(r.status === 'expired' ? 'expired' : 'active');
      setPaReplacedById(r.replacedById || '');
      setPaNewPdf(null);
    } else {
      const r = target.record;
      setCmDate(r.isoDate);
      setCmValues({ ...(r.values || {}) });
      setCmNewFiles({});
    }
  }, [target]);

  const otherPansolCandidates = useMemo(() => {
    if (!target || target.tipe !== 'pansol') return [];
    return [...(dataset.pansol || [])]
      .filter((p) => p.id !== target.record.id)
      .sort((a, b) => {
        const aExp = a.status === 'expired' ? 1 : 0;
        const bExp = b.status === 'expired' ? 1 : 0;
        if (aExp !== bExp) return aExp - bExp;
        return `${b.isoDate} ${b.jamUpload}`.localeCompare(
          `${a.isoDate} ${a.jamUpload}`
        );
      });
  }, [dataset.pansol, target]);

  if (!target) return null;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    startFilePrep('Memproses & mengompresi foto briefing...', file.name);
    try {
      setFilePrepProgress(45);
      const resized = await resizeImageFileToDataUrl(file, 1024, 0.82);
      setFilePrepProgress(95);
      setBrNewPhoto(resized);
      setBrClearPhoto(false);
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

  const handlePansolPdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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
        setPaNewPdf({
          dataUrl,
          fileName: file.name,
          mimeType: 'application/pdf',
        });
      }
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
        setCmNewFiles((prev) => ({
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
    startFilePrep('Memproses & mengompresi foto...', file.name);
    try {
      setFilePrepProgress(45);
      const resized = await resizeImageFileToDataUrl(file, 1024, 0.82);
      setFilePrepProgress(95);
      setCmNewFiles((prev) => ({
        ...prev,
        [fieldKey]: {
          base64: resized.dataUrl,
          fileName: resized.fileName,
          mimeType: resized.mimeType,
        },
      }));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memproses foto.',
        'error'
      );
    } finally {
      finishFilePrep();
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (target.tipe === 'overtime') {
        const dur = parseFloat(otDurasi);
        if (!otDate || !otNama.trim() || !Number.isFinite(dur) || dur <= 0) {
          showToast('Tanggal, nama personel, dan durasi > 0 wajib diisi.', 'error');
          return;
        }
        await runWithProgress(
          { hasAttachment: false, fileName: otNama.trim().toUpperCase() },
          () =>
            onSubmit({
              tipe: 'overtime',
              original: target.record,
              updated: {
                tanggal: otDate,
                nama: otNama.trim().toUpperCase(),
                shiftCode: otShift,
                shiftTime:
                  otSchedule.trim() || calculateOtSchedule(otShift, dur),
                durasi: dur,
                reasonCategory: otReasonCat,
                reasonDetail: otReasonDetail.trim(),
              },
            })
        );
      } else if (target.tipe === 'briefing') {
        if (!brDate || !brMateri.trim()) {
          showToast('Tanggal dan materi briefing wajib diisi.', 'error');
          return;
        }
        await runWithProgress(
          {
            hasAttachment: Boolean(brNewPhoto?.dataUrl),
            attachmentKind: 'foto',
            fileName: brNewPhoto?.fileName,
          },
          () =>
            onSubmit({
              tipe: 'briefing',
              original: target.record,
              updated: {
                tanggal: brDate,
                kategori: brKategori,
                materi: brMateri.trim(),
                pic: brPic.trim().toUpperCase() || 'CHO TEAM',
                fotoUrl: brClearPhoto ? '' : target.record.fotoUrl,
                fotoBase64: brNewPhoto?.dataUrl,
                fotoFileName: brNewPhoto?.fileName,
                fotoMimeType: brNewPhoto?.mimeType,
                clearPhoto: brClearPhoto,
              },
            })
        );
      } else if (target.tipe === 'issue') {
        const dt = parseInt(isDowntime, 10);
        if (!isDate || !isAplikasi.trim() || !Number.isFinite(dt) || dt < 0) {
          showToast('Tanggal, aplikasi, dan durasi downtime wajib diisi.', 'error');
          return;
        }
        await runWithProgress(
          { hasAttachment: false, fileName: isAplikasi.trim().toUpperCase() },
          () =>
            onSubmit({
              tipe: 'issue',
              original: target.record,
              updated: {
                tanggal: isDate,
                aplikasi: isAplikasi.trim().toUpperCase(),
                jamMulai: isJamMulai || '00:00',
                downtime: dt,
                rootCause: isRootCause.trim(),
              },
            })
        );
      } else if (target.tipe === 'pansol') {
        const selectedRepl = otherPansolCandidates.find(
          (p) => p.id === paReplacedById
        );
        const resolvedReplacedById =
          paStatus === 'expired' ? paReplacedById.trim() : '';
        const resolvedReplacedByJudul =
          paStatus === 'expired'
            ? selectedRepl?.judul ||
              (paReplacedById === target.record.replacedById
                ? target.record.replacedByJudul || ''
                : '')
            : '';

        if (!isAdmin) {
          await runWithProgress(
            { hasAttachment: false, fileName: target.record.judul },
            () =>
              updatePansolStatus(target.record, {
                status: paStatus,
                replacedById: resolvedReplacedById,
                replacedByJudul: resolvedReplacedByJudul,
              })
          );
        } else {
          if (!paDate || !paCreator.trim() || !paJudul.trim()) {
            showToast('Tgl Upload, Creator, dan Judul Pansol wajib diisi.', 'error');
            return;
          }
          await runWithProgress(
            {
              hasAttachment: Boolean(paNewPdf?.dataUrl),
              attachmentKind: 'pdf',
              fileName: paNewPdf?.fileName || paJudul.trim(),
            },
            () =>
              onSubmit({
                tipe: 'pansol',
                original: target.record,
                updated: {
                  tanggal: paDate,
                  jamUpload: target.record.jamUpload,
                  creator: paCreator.trim().toUpperCase(),
                  judul: paJudul.trim(),
                  pdfFileName: paNewPdf?.fileName || target.record.pdfFileName,
                  pdfUrl: target.record.pdfUrl,
                  pdfBase64: paNewPdf?.dataUrl,
                  pdfMimeType: paNewPdf?.mimeType,
                  status: paStatus,
                  replacedById: resolvedReplacedById,
                  replacedByJudul: resolvedReplacedByJudul,
                },
              })
          );
        }
      } else {
        if (!cmDate) {
          showToast('Tanggal wajib diisi.', 'error');
          return;
        }
        const cleanedValues: Record<string, string> = {};
        for (const f of target.menu.fields) {
          if (f.type === 'auto_time') {
            cleanedValues[f.key] = target.record.values[f.key] || '';
          } else if (f.type === 'pdf' || f.type === 'image') {
            cleanedValues[f.key] =
              cmNewFiles[f.key]?.base64 || target.record.values[f.key] || '';
          } else {
            const val = String(cmValues[f.key] ?? '').trim();
            if (f.required && !val) {
              showToast(`Kolom "${f.label}" wajib diisi.`, 'error');
              return;
            }
            cleanedValues[f.key] = val;
          }
        }
        const newFiles = Object.values(cmNewFiles);
        const firstNewFile = newFiles[0];
        const kind: 'pdf' | 'foto' | 'file' =
          firstNewFile?.mimeType === 'application/pdf'
            ? 'pdf'
            : firstNewFile?.mimeType?.startsWith('image/')
            ? 'foto'
            : 'file';

        await runWithProgress(
          {
            hasAttachment: newFiles.length > 0,
            attachmentKind: kind,
            fileName: firstNewFile?.fileName || target.menu.name,
          },
          () =>
            onSubmit({
              tipe: 'custom',
              menuId: target.menu.id,
              original: target.record,
              updated: {
                tanggal: cmDate,
                values: cleanedValues,
                files: newFiles.length > 0 ? cmNewFiles : undefined,
              },
            })
        );
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const titleMap = {
    overtime: 'Edit Data Overtime',
    briefing: 'Edit Materi Briefing',
    issue: 'Edit Log Gangguan Aplikasi',
    pansol: 'Edit Dokumen Pansol',
    custom: target.tipe === 'custom' ? `Edit ${target.menu.name}` : 'Edit Data',
  };

  const Icon =
    target.tipe === 'overtime'
      ? Clock3
      : target.tipe === 'briefing'
      ? Megaphone
      : target.tipe === 'issue'
      ? AlertTriangle
      : target.tipe === 'pansol'
      ? FileText
      : getCustomMenuIcon(target.menu.icon);

  const existingBriefingPhoto =
    target.tipe === 'briefing' && !brClearPhoto
      ? brNewPhoto?.dataUrl || target.record.fotoUrl
      : brNewPhoto?.dataUrl;

  return (
    <div className="fixed inset-0 z-50 bg-[#091836]/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-3xl border border-[#DCE6F5] shadow-2xl max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bola-hero px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BolaLogo size="sm" customLogo={customLogo} />
            <div>
              <div className="flex items-center gap-1.5">
                <Icon className="w-4 h-4 text-blue-200" />
                <h3 className="font-extrabold text-sm">{titleMap[target.tipe]}</h3>
              </div>
              <p className="text-[11px] text-blue-100/85">
                Perubahan akan langsung disinkronkan ke Google Sheet
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup form edit"
            onClick={onClose}
            disabled={saving}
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

        <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-3.5 text-xs">
          {target.tipe === 'overtime' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Tanggal overtime</label>
                  <input
                    type="date"
                    value={otDate}
                    onChange={(e) => setOtDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Nama personel CHO</label>
                  <input
                    type="text"
                    value={otNama}
                    onChange={(e) => setOtNama(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white uppercase focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Shift</label>
                  <select
                    value={otShift}
                    onChange={(e) => {
                      const nextShift = e.target.value as ShiftCode;
                      setOtShift(nextShift);
                      setOtSchedule(
                        calculateOtSchedule(nextShift, parseFloat(otDurasi) || 0)
                      );
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    {SELECTABLE_SHIFTS.map((code) => (
                      <option key={code} value={code}>
                        {SHIFT_CATALOG[code].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Durasi (jam)</label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={otDurasi}
                    onChange={(e) => {
                      setOtDurasi(e.target.value);
                      const d = parseFloat(e.target.value);
                      if (Number.isFinite(d) && d > 0) {
                        setOtSchedule(calculateOtSchedule(otShift, d));
                      }
                    }}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Jadwal OT</label>
                  <input
                    type="text"
                    value={otSchedule}
                    onChange={(e) => setOtSchedule(e.target.value)}
                    placeholder="16:00 - 18:00"
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Kategori Reason Overtime</label>
                  <select
                    value={otReasonCat}
                    onChange={(e) => setOtReasonCat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    {REASON_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Detail Reason Overtime</label>
                  <input
                    type="text"
                    value={otReasonDetail}
                    onChange={(e) => setOtReasonDetail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          {target.tipe === 'briefing' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Tanggal briefing</label>
                  <input
                    type="date"
                    value={brDate}
                    onChange={(e) => setBrDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">PIC penyampai</label>
                  <input
                    type="text"
                    value={brPic}
                    onChange={(e) => setBrPic(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white uppercase focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#0F1F3D] mb-1">Kategori materi</label>
                <select
                  value={brKategori}
                  onChange={(e) => setBrKategori(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                >
                  {BRIEFING_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0F1F3D] mb-1">Materi / poin briefing</label>
                <textarea
                  rows={6}
                  value={brMateri}
                  onChange={(e) => setBrMateri(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none leading-relaxed"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0F1F3D] mb-1">Foto dokumentasi (opsional)</label>
                {existingBriefingPhoto && (
                  <div className="mb-2 flex items-center justify-between gap-2 p-2 rounded-xl bg-[#EDF4FE] border border-[#DCE6F5]">
                    <img
                      src={getDriveImageDisplayUrl(existingBriefingPhoto)}
                      alt="Lampiran briefing"
                      referrerPolicy="no-referrer"
                      className="h-14 w-20 rounded-lg object-cover border border-white shadow-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setBrNewPhoto(null);
                        setBrClearPhoto(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 text-[11px] font-bold"
                    >
                      <Trash2 className="w-3 h-3" />
                      Hapus foto
                    </button>
                  </div>
                )}
                <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-[#93C5FD] bg-[#F8FBFF] hover:bg-[#EDF4FE] text-[#1D4ED8] font-semibold cursor-pointer transition">
                  <ImagePlus className="w-4 h-4" />
                  <span>{existingBriefingPhoto ? 'Ganti foto dokumentasi' : 'Unggah foto dokumentasi'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
              </div>
            </>
          )}

          {target.tipe === 'issue' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Tanggal kejadian</label>
                  <input
                    type="date"
                    value={isDate}
                    onChange={(e) => setIsDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Jam mulai</label>
                  <input
                    type="time"
                    value={isJamMulai}
                    onChange={(e) => setIsJamMulai(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Aplikasi / sistem</label>
                  <select
                    value={ISSUE_APPS.includes(isAplikasi as (typeof ISSUE_APPS)[number]) ? isAplikasi : ISSUE_APPS[0]}
                    onChange={(e) => setIsAplikasi(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    {ISSUE_APPS.map((app) => (
                      <option key={app} value={app}>
                        {app}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Durasi downtime (menit)</label>
                  <input
                    type="number"
                    min="0"
                    value={isDowntime}
                    onChange={(e) => setIsDowntime(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#0F1F3D] mb-1">Root cause &amp; dampak</label>
                <textarea
                  rows={4}
                  value={isRootCause}
                  onChange={(e) => setIsRootCause(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none leading-relaxed"
                />
              </div>
            </>
          )}

          {target.tipe === 'pansol' && (
            <>
              {isAdmin ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#0F1F3D] mb-1">Tgl Upload</label>
                      <input
                        type="date"
                        value={paDate}
                        onChange={(e) => setPaDate(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#0F1F3D] mb-1">Jam Upload (terkunci)</label>
                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 text-[#1D4ED8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          readOnly
                          value={`${paJamUpload} WIB`}
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DCE6F5] bg-[#EEF3FA] font-bold text-slate-600 cursor-not-allowed"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#0F1F3D] mb-1">Creator</label>
                      <input
                        type="text"
                        value={paCreator}
                        onChange={(e) => setPaCreator(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white uppercase focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#0F1F3D] mb-1">Judul Pansol</label>
                      <input
                        type="text"
                        value={paJudul}
                        onChange={(e) => setPaJudul(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F1F3D] mb-1">
                      File PDF ({paNewPdf?.fileName || target.record.pdfFileName})
                    </label>
                    <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-[#93C5FD] bg-[#F8FBFF] hover:bg-[#EDF4FE] text-[#1D4ED8] font-semibold cursor-pointer transition">
                      <FileUp className="w-4 h-4" />
                      <span>{paNewPdf ? `PDF baru: ${paNewPdf.fileName}` : 'Ganti file PDF (opsional)'}</span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={handlePansolPdfChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                </>
              ) : (
                <div className="p-3 rounded-2xl bg-[#F8FBFF] border border-[#DCE6F5] space-y-1.5">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wide text-[#1D4ED8]">
                    Ringkasan Dokumen (Mode Inputer)
                  </div>
                  <div className="font-extrabold text-sm text-[#0F1F3D]">
                    {target.record.judul}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {target.record.fullDate} • {target.record.jamUpload} WIB • Creator:{' '}
                    <strong className="text-[#0F1F3D]">{target.record.creator}</strong>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    File: {target.record.pdfFileName}
                  </div>
                </div>
              )}

              {/* Status Aktif / Expired & Pengganti Konten (Bisa diakses Admin & Inputer) */}
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950">
                  <ArrowRightLeft className="w-4 h-4 text-amber-700" />
                  <span>Status Masa Berlaku &amp; Pengganti Konten</span>
                </div>

                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">
                    Status Dokumen Pansol
                  </label>
                  <select
                    value={paStatus}
                    onChange={(e) => {
                      const next = e.target.value as PansolStatus;
                      setPaStatus(next);
                      if (next === 'active') setPaReplacedById('');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white font-semibold focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="active">Aktif (Masih Berlaku)</option>
                    <option value="expired">Konten Expired (Sudah Tidak Berlaku)</option>
                  </select>
                </div>

                {paStatus === 'expired' && (
                  <div>
                    <label className="block font-bold text-[#0F1F3D] mb-1">
                      Digantikan Oleh Konten Terbaru (Opsional)
                    </label>
                    <select
                      value={paReplacedById}
                      onChange={(e) => setPaReplacedById(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white focus:border-[#3B82F6] focus:outline-none"
                    >
                      <option value="">
                        — Tandai Expired saja (belum ada pengganti) —
                      </option>
                      {otherPansolCandidates.map((cand) => (
                        <option key={cand.id} value={cand.id}>
                          {cand.judul} ({cand.fullDate} · {cand.creator}
                          {cand.status === 'expired' ? ' · Expired' : ''})
                        </option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-[11px] text-amber-900 leading-relaxed">
                      Semua user akan melihat tanda <strong>EXPIRED</strong> dan
                      pemberitahuan bahwa konten ini sudah berubah / terupdate ke
                      dokumen pengganti tersebut.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}

          {target.tipe === 'custom' && (
            <>
              <div>
                <label className="block font-bold text-[#0F1F3D] mb-1">Tanggal</label>
                <input
                  type="date"
                  value={cmDate}
                  onChange={(e) => setCmDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              {target.menu.fields.map((f) => {
                const val = cmValues[f.key] ?? '';
                const newFile = cmNewFiles[f.key];

                if (f.type === 'auto_time') {
                  return (
                    <div key={f.key}>
                      <label className="block font-bold text-[#0F1F3D] mb-1">
                        {f.label} (terkunci)
                      </label>
                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 text-[#1D4ED8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          readOnly
                          value={`${val || '-'} WIB`}
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DCE6F5] bg-[#EEF3FA] font-bold text-slate-600 cursor-not-allowed"
                        />
                      </div>
                    </div>
                  );
                }

                if (f.type === 'textarea') {
                  return (
                    <div key={f.key}>
                      <label className="block font-bold text-[#0F1F3D] mb-1">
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
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                  );
                }

                if (f.type === 'select') {
                  return (
                    <div key={f.key}>
                      <label className="block font-bold text-[#0F1F3D] mb-1">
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
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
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
                      <label className="block font-bold text-[#0F1F3D] mb-1">
                        {f.label}
                      </label>
                      <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-[#93C5FD] bg-[#F8FBFF] hover:bg-[#EDF4FE] text-[#1D4ED8] font-semibold cursor-pointer transition">
                        <FileUp className="w-4 h-4" />
                        <span>
                          {newFile
                            ? `PDF baru: ${newFile.fileName}`
                            : val
                            ? 'Ganti file PDF (opsional)'
                            : 'Pilih file PDF (.pdf)'}
                        </span>
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          onChange={(e) => handleCustomPdfChange(f.key, e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  );
                }

                if (f.type === 'image') {
                  return (
                    <div key={f.key} className="space-y-2">
                      <label className="block font-bold text-[#0F1F3D]">
                        {f.label}
                      </label>
                      {(newFile?.base64 || val) && (
                        <img
                          src={newFile?.base64 || val}
                          alt={f.label}
                          className="max-h-36 rounded-xl border border-[#DCE6F5] object-contain"
                        />
                      )}
                      <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-dashed border-[#93C5FD] bg-[#F8FBFF] hover:bg-[#EDF4FE] text-[#1D4ED8] font-semibold cursor-pointer transition">
                        <ImagePlus className="w-4 h-4" />
                        <span>
                          {newFile
                            ? `Foto baru: ${newFile.fileName}`
                            : 'Ganti foto / gambar (opsional)'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleCustomImageChange(f.key, e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  );
                }

                return (
                  <div key={f.key}>
                    <label className="block font-bold text-[#0F1F3D] mb-1">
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
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                    />
                  </div>
                );
              })}
            </>
          )}

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-1.5 rounded-full border border-[#D5E1F2] bg-white hover:bg-slate-50 font-bold text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-1.5 rounded-full bola-btn-primary bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#2563EB] hover:from-[#16387D] hover:to-[#1D4ED8] text-white font-bold shadow-md disabled:opacity-60 transition"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {saving
                ? brNewPhoto || paNewPdf || Object.keys(cmNewFiles).length > 0
                  ? 'Mengunggah...'
                  : 'Menyimpan...'
                : 'Simpan perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
