import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock3,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Maximize2,
  Minimize2,
  User,
  X,
} from 'lucide-react';
import type { PansolRecord } from '../../types/dashboard';
import { sanitizeEmbedPdfUrl, sanitizeSafeUrl } from '../../utils/security';
import { getPansolDownloadUrl } from '../PansolSection';

interface PansolPreviewModalProps {
  record: PansolRecord | null;
  replacementRecord?: PansolRecord | null;
  onSwitchRecord?: (record: PansolRecord) => void;
  onClose: () => void;
}

function getEmbedPreviewUrl(pdfUrl: string): string {
  if (!pdfUrl) return '';
  const m1 = pdfUrl.match(/\/file\/d\/([^/]+)/);
  if (m1) return sanitizeEmbedPdfUrl(`https://drive.google.com/file/d/${m1[1]}/preview`);
  const m2 = pdfUrl.match(/[?&]id=([^&]+)/);
  if (m2) return sanitizeEmbedPdfUrl(`https://drive.google.com/file/d/${m2[1]}/preview`);
  return sanitizeEmbedPdfUrl(pdfUrl);
}

export function PansolPreviewModal({
  record,
  replacementRecord,
  onSwitchRecord,
  onClose,
}: PansolPreviewModalProps) {
  const modalCardRef = useRef<HTMLDivElement>(null);
  const [blobUrl, setBlobUrl] = useState<string>('');
  const [frameLoading, setFrameLoading] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const rawUrl = record?.pdfUrl || '';
  const isDataUrl = rawUrl.startsWith('data:');

  useEffect(() => {
    if (!isDataUrl || !rawUrl) {
      setBlobUrl('');
      return;
    }

    let createdUrl = '';
    try {
      const base64Part = rawUrl.split('base64,')[1] || '';
      const binary = window.atob(base64Part);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'application/pdf' });
      createdUrl = URL.createObjectURL(blob);
      setBlobUrl(createdUrl);
    } catch {
      setBlobUrl('');
    }

    return () => {
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [isDataUrl, rawUrl]);

  const embedUrl = isDataUrl ? sanitizeEmbedPdfUrl(blobUrl) : getEmbedPreviewUrl(rawUrl);
  const openUrl = isDataUrl ? sanitizeSafeUrl(blobUrl) : sanitizeSafeUrl(rawUrl);
  const downloadUrl = isDataUrl ? sanitizeSafeUrl(blobUrl) : getPansolDownloadUrl(rawUrl);

  useEffect(() => {
    if (record && embedUrl) {
      setFrameLoading(true);
    } else {
      setFrameLoading(false);
    }
  }, [record, embedUrl]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      } else if (document.fullscreenElement === modalCardRef.current) {
        setIsFullscreen(true);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!record) {
      setIsFullscreen(false);
      if (document.fullscreenElement === modalCardRef.current) {
        void document.exitFullscreen?.().catch(() => undefined);
      }
    }
  }, [record]);

  if (!record) return null;

  const handleClose = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => undefined);
    }
    setIsFullscreen(false);
    onClose();
  };

  const handleToggleFullscreen = async () => {
    if (isFullscreen) {
      setIsFullscreen(false);
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen?.();
        } catch {
          // Abaikan jika browser/iframe tidak mendukung exitFullscreen
        }
      }
      return;
    }

    setIsFullscreen(true);
    try {
      await modalCardRef.current?.requestFullscreen?.();
    } catch {
      // Fallback ke full-viewport CSS bila native fullscreen diblokir
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#091836]/75 backdrop-blur-sm flex items-center justify-center no-print ${
        isFullscreen ? 'p-0' : 'p-4'
      }`}
      onClick={handleClose}
    >
      <div
        ref={modalCardRef}
        className={`bg-white flex flex-col overflow-hidden transition-all duration-200 ${
          isFullscreen
            ? 'w-screen h-screen max-w-none max-h-none rounded-none border-0 shadow-none'
            : 'rounded-3xl border border-[#DCE6F5] shadow-2xl max-w-4xl w-full max-h-[92vh]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bola-hero px-5 py-3.5 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold">
                <FileText className="w-3 h-3" />
                Preview PDF Pansol
              </span>
              {record.status === 'expired' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/90 text-white text-[10px] font-extrabold uppercase">
                  <AlertTriangle className="w-3 h-3" />
                  Konten Expired
                </span>
              )}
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
            onClick={handleClose}
            className="p-1.5 rounded-full text-blue-100 hover:text-white hover:bg-white/15 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {record.status === 'expired' && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2.5 text-xs shrink-0">
            <div className="flex items-start gap-2 text-amber-950 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="leading-snug">
                <strong>Perhatian: Konten "{record.judul}" sudah EXPIRED.</strong>{' '}
                {record.replacedByJudul || replacementRecord?.judul ? (
                  <span>
                    Konten ini sudah berubah / terupdate menjadi{' '}
                    <strong className="text-[#1D4ED8]">
                      "{replacementRecord?.judul || record.replacedByJudul}"
                    </strong>
                    .
                  </span>
                ) : (
                  <span>Silakan cek pembaruan Pansol terbaru di daftar dokumen.</span>
                )}
              </div>
            </div>
            {replacementRecord && onSwitchRecord && (
              <button
                type="button"
                onClick={() => onSwitchRecord(replacementRecord)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-[11px] shadow-sm transition shrink-0"
              >
                <span>Buka Konten Terbaru</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="px-5 py-2.5 bg-[#F8FBFF] border-b border-[#DCE6F5] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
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

          <div className="flex flex-wrap items-center gap-2">
            {embedUrl && (
              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-[#D5E1F2] hover:border-[#3B82F6] text-[#0F1F3D] hover:text-[#1D4ED8] font-bold text-[11px] transition"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-3 h-3" />
                    Keluar Fullscreen
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3 h-3" />
                    Fullscreen
                  </>
                )}
              </button>
            )}
            {openUrl && (
              <a
                href={openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-[#D5E1F2] hover:border-[#3B82F6] text-[#1D4ED8] font-bold text-[11px] transition"
              >
                <ExternalLink className="w-3 h-3" />
                Buka Tab Baru
              </a>
            )}
            {downloadUrl && (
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
            )}
          </div>
        </div>

        <div className="relative flex-1 bg-slate-100 min-h-[460px] flex flex-col overflow-hidden">
          {embedUrl ? (
            <>
              {frameLoading && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-100/90 text-[#0F1F3D]">
                  <Loader2 className="w-6 h-6 text-[#1D4ED8] animate-spin" />
                  <span className="text-xs font-semibold text-slate-600">
                    Memuat pratinjau dokumen PDF...
                  </span>
                </div>
              )}
              <iframe
                key={embedUrl}
                title={record.judul}
                src={embedUrl}
                allow="autoplay"
                allowFullScreen
                onLoad={() => setFrameLoading(false)}
                className={`w-full border-0 bg-white ${
                  isFullscreen ? 'flex-1 h-full' : 'h-[72vh] min-h-[460px]'
                }`}
              />
            </>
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
