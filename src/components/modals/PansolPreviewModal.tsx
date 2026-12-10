import { Clock3, Download, ExternalLink, FileText, User, X } from 'lucide-react';
import type { PansolRecord } from '../../types/dashboard';
import { getPansolDownloadUrl } from '../PansolSection';

interface PansolPreviewModalProps {
  record: PansolRecord | null;
  onClose: () => void;
}

function getEmbedPreviewUrl(pdfUrl: string): string {
  if (!pdfUrl) return '';
  const m1 = pdfUrl.match(/\/file\/d\/([^/]+)/);
  if (m1) return `https://drive.google.com/file/d/${m1[1]}/preview`;
  const m2 = pdfUrl.match(/[?&]id=([^&]+)/);
  if (m2) return `https://drive.google.com/file/d/${m2[1]}/preview`;
  return pdfUrl;
}

export function PansolPreviewModal({ record, onClose }: PansolPreviewModalProps) {
  if (!record) return null;

  const embedUrl = getEmbedPreviewUrl(record.pdfUrl);
  const downloadUrl = getPansolDownloadUrl(record.pdfUrl);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091836]/75 backdrop-blur-sm flex items-center justify-center p-4 no-print"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl border border-[#DCE6F5] shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bola-hero px-5 py-3.5 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold">
                <FileText className="w-3 h-3" />
                Pansol PDF
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-blue-100">
                <Clock3 className="w-3 h-3" />
                {record.fullDate} • {record.jamUpload} WIB
              </span>
            </div>
            <h3 className="font-extrabold text-sm sm:text-base mt-1 truncate">
              {record.judul}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Tutup pratinjau Pansol"
            onClick={onClose}
            className="p-1.5 rounded-full text-blue-100 hover:text-white hover:bg-white/15 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 bg-[#F8FBFF] border-b border-[#DCE6F5] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-slate-600">
            <span className="inline-flex items-center gap-1">
              <User className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Creator: <strong className="text-[#0F1F3D]">{record.creator}</strong>
            </span>
            <span className="text-slate-400">•</span>
            <span className="font-medium text-slate-700 truncate max-w-[260px]">
              {record.pdfFileName}
            </span>
          </div>

          {record.pdfUrl && (
            <div className="flex items-center gap-2">
              <a
                href={record.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-[#D5E1F2] hover:border-[#3B82F6] text-[#1D4ED8] font-bold text-[11px] transition"
              >
                <ExternalLink className="w-3 h-3" />
                Buka Tab Baru
              </a>
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={record.pdfFileName}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bola-btn-primary font-bold text-[11px] shadow-sm transition"
              >
                <Download className="w-3 h-3" />
                Download PDF
              </a>
            </div>
          )}
        </div>

        <div className="flex-1 bg-slate-100 min-h-[420px] flex items-center justify-center overflow-hidden">
          {embedUrl ? (
            <iframe
              title={record.judul}
              src={embedUrl}
              className="w-full h-[540px] max-h-[68vh] border-0 bg-white"
            />
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              File PDF tidak tersedia untuk dokumen ini.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
