import { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import type { DeleteTarget } from '../../types/dashboard';
import { extractBriefingPreview } from '../../utils/briefingFormat';
import { formatHoursId } from '../../utils/dates';

interface DeleteConfirmModalProps {
  target: DeleteTarget | null;
  onClose: () => void;
  onConfirm: (target: DeleteTarget) => Promise<void>;
}

export function DeleteConfirmModal({
  target,
  onClose,
  onConfirm,
}: DeleteConfirmModalProps) {
  const [deleting, setDeleting] = useState(false);

  if (!target) return null;

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm(target);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  const titleByType = {
    overtime: 'Konfirmasi Hapus Overtime',
    briefing: 'Konfirmasi Hapus Briefing',
    issue: 'Konfirmasi Hapus Log Gangguan',
    pansol: 'Konfirmasi Hapus Dokumen Pansol',
    custom:
      target.tipe === 'custom'
        ? `Konfirmasi Hapus ${target.menu.name}`
        : 'Konfirmasi Hapus Data',
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#091836]/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-2xl border border-[#DCE6F5] shadow-2xl max-w-md w-full overflow-hidden">
        <div className="bola-hero px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-blue-200" />
            <h3 className="font-extrabold text-sm">{titleByType[target.tipe]}</h3>
          </div>
          <button
            type="button"
            aria-label="Tutup konfirmasi hapus"
            onClick={onClose}
            className="p-1 rounded-full text-blue-100 hover:text-white hover:bg-white/15"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2.5 text-xs text-slate-600">
          <p>Apakah Anda yakin ingin menghapus data berikut dari database?</p>

          {target.tipe === 'overtime' && (
            <div className="p-3 rounded-xl bg-[#EDF4FE] border border-[#BFD4F2] space-y-1">
              <div className="font-extrabold text-xs sm:text-sm text-[#0F1F3D]">
                {target.record.nama}
              </div>
              <div className="text-slate-700">
                {target.record.fullDate} • Shift{' '}
                <strong>{target.record.shiftCode}</strong> ({target.record.shiftTime}) •{' '}
                <strong className="text-[#1D4ED8]">
                  {formatHoursId(target.record.durasi)} jam
                </strong>
              </div>
              <div className="text-slate-500">
                Reason Overtime: {target.record.reasonCategory}
                {target.record.reasonDetail ? ` — ${target.record.reasonDetail}` : ''}
              </div>
            </div>
          )}

          {target.tipe === 'briefing' && (
            <div className="p-3 rounded-xl bg-[#EDF4FE] border border-[#BFD4F2] space-y-1">
              <div className="font-extrabold text-xs sm:text-sm text-[#0F1F3D]">
                {extractBriefingPreview(target.record.materi).headline}
              </div>
              <div className="text-slate-700">
                {target.record.fullDate} • {target.record.kategori} • PIC:{' '}
                <strong>{target.record.pic}</strong>
              </div>
            </div>
          )}

          {target.tipe === 'issue' && (
            <div className="p-3 rounded-xl bg-[#EDF4FE] border border-[#BFD4F2] space-y-1">
              <div className="font-extrabold text-xs sm:text-sm text-[#0F1F3D]">
                {target.record.aplikasi} — {target.record.downtime} menit
              </div>
              <div className="text-slate-700">
                {target.record.fullDate} • Mulai {target.record.jamMulai}
              </div>
              {target.record.rootCause && (
                <div className="text-slate-500 line-clamp-2">
                  {target.record.rootCause}
                </div>
              )}
            </div>
          )}

          {target.tipe === 'pansol' && (
            <div className="p-3 rounded-xl bg-[#EDF4FE] border border-[#BFD4F2] space-y-1">
              <div className="font-extrabold text-xs sm:text-sm text-[#0F1F3D]">
                {target.record.judul}
              </div>
              <div className="text-slate-700">
                {target.record.fullDate} • {target.record.jamUpload} WIB • Creator:{' '}
                <strong>{target.record.creator}</strong>
              </div>
              <div className="text-slate-500">PDF: {target.record.pdfFileName}</div>
            </div>
          )}

          {target.tipe === 'custom' && (
            <div className="p-3 rounded-xl bg-[#EDF4FE] border border-[#BFD4F2] space-y-1">
              <div className="font-extrabold text-xs sm:text-sm text-[#0F1F3D]">
                {target.menu.name} — {target.record.fullDate}
              </div>
              <div className="text-slate-700 space-y-0.5">
                {target.menu.fields
                  .filter((f) => f.type !== 'pdf' && f.type !== 'image')
                  .slice(0, 3)
                  .map((f) => (
                    <div key={f.key} className="truncate">
                      <span className="font-semibold">{f.label}:</span>{' '}
                      {target.record.values[f.key] || '-'}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-[#F8FBFF] border-t border-[#DCE6F5] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="px-4 py-1.5 rounded-full border border-[#D5E1F2] bg-white hover:bg-slate-50 text-xs font-bold text-slate-600"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold shadow"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {deleting ? 'Menghapus...' : 'Ya, hapus data'}
          </button>
        </div>
      </div>
    </div>
  );
}
