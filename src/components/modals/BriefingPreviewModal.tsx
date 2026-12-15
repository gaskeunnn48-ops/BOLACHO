import { useEffect, useState } from 'react';
import { Calendar, ExternalLink, Image as ImageIcon, User, X } from 'lucide-react';
import type { BriefingRecord } from '../../types/dashboard';
import { getDriveImageDisplayUrl } from '../../utils/customMenus';
import { formatDayNameId } from '../../utils/dates';
import { sanitizeSafeUrl } from '../../utils/security';

interface BriefingPreviewModalProps {
  record: BriefingRecord | null;
  onClose: () => void;
}

export function BriefingPreviewModal({
  record,
  onClose,
}: BriefingPreviewModalProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [record?.id, record?.fotoUrl]);

  if (!record) return null;

  const displayPhotoUrl = record.fotoUrl
    ? getDriveImageDisplayUrl(record.fotoUrl)
    : '';
  const safeOriginalUrl = record.fotoUrl ? sanitizeSafeUrl(record.fotoUrl) : '';
  const isRemoteHttpUrl = safeOriginalUrl.startsWith('https://');

  return (
    <div className="fixed inset-0 z-50 bg-[#091836]/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-2xl border border-[#DCE6F5] shadow-2xl max-w-xl w-full overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bola-hero px-5 py-3.5 text-white flex items-center justify-between gap-3">
          <div>
            <span className="inline-flex px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold text-blue-100">
              {record.kategori}
            </span>
            <h3 className="font-extrabold text-sm sm:text-base mt-1">
              Detail Dokumentasi Briefing
            </h3>
          </div>
          <button
            type="button"
            aria-label="Tutup pratinjau briefing"
            onClick={onClose}
            className="p-1.5 rounded-full text-blue-100 hover:text-white hover:bg-white/15 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 overflow-y-auto custom-scrollbar">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF4FE] text-[#0F1F3D] font-bold">
              <Calendar className="w-3 h-3 text-[#1D4ED8]" />
              {record.fullDate} ({formatDayNameId(record.dateObj)})
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF4FE] text-[#0F1F3D] font-bold">
              <User className="w-3 h-3 text-[#1D4ED8]" />
              PIC: {record.pic}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8FBFF] border border-[#DCE6F5]">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#1D4ED8] mb-1">
              Materi Briefing
            </div>
            <p className="text-xs sm:text-[13px] text-[#0F1F3D] leading-relaxed whitespace-pre-wrap">
              {record.materi}
            </p>
          </div>

          {displayPhotoUrl ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                  <ImageIcon className="w-3 h-3" />
                  Lampiran Foto Briefing
                </div>
                {isRemoteHttpUrl && (
                  <a
                    href={safeOriginalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#1D4ED8] hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Buka ukuran penuh
                  </a>
                )}
              </div>
              <div className="rounded-xl overflow-hidden border border-[#DCE6F5] bg-[#EDF4FE] p-2">
                {!imgError ? (
                  <img
                    src={displayPhotoUrl}
                    alt={`Foto Briefing ${record.fullDate}`}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full max-h-72 object-contain mx-auto rounded-lg"
                  />
                ) : (
                  <div className="p-4 text-center text-xs text-slate-500 space-y-2">
                    <p>Gambar tidak dapat dimuat langsung di browser.</p>
                    {isRemoteHttpUrl && (
                      <a
                        href={safeOriginalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-[#D5E1F2] text-[#1D4ED8] font-bold hover:bg-[#F8FBFF]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Buka di Google Drive
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[#F8FBFF] border border-dashed border-[#BFD4F2] text-xs text-slate-400 text-center">
              Tidak ada lampiran foto pada briefing ini.
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-[#EDF4FE] border-t border-[#DCE6F5] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#102B63] to-[#2563EB] text-white text-xs font-bold shadow"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
