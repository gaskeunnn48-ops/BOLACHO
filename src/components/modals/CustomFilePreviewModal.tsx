import { useEffect, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import {
  getDriveFileDownloadUrl,
  getDriveFilePreviewUrl,
  getDriveImageDisplayUrl,
} from '../../utils/customMenus';
import { sanitizeEmbedPdfUrl, sanitizeSafeUrl } from '../../utils/security';

export interface CustomFilePreviewTarget {
  menuName: string;
  fieldLabel: string;
  fieldType: 'pdf' | 'image';
  url: string;
  dateLabel: string;
  subtitle?: string;
}

interface CustomFilePreviewModalProps {
  target: CustomFilePreviewTarget | null;
  onClose: () => void;
}

export function CustomFilePreviewModal({
  target,
  onClose,
}: CustomFilePreviewModalProps) {
  const modalCardRef = useRef<HTMLDivElement>(null);
  const [blobUrl, setBlobUrl] = useState<string>('');
  const [frameLoading, setFrameLoading] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const rawUrl = target?.url || '';
  const isDataUrl = rawUrl.startsWith('data:');
  const isPdf = target?.fieldType === 'pdf';

  useEffect(() => {
    if (!isDataUrl || !rawUrl || !isPdf) {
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
  }, [isDataUrl, rawUrl, isPdf]);

  const pdfEmbedUrl = isPdf
    ? isDataUrl
      ? sanitizeEmbedPdfUrl(blobUrl)
      : getDriveFilePreviewUrl(rawUrl)
    : '';
  const imageSrc = !isPdf
    ? isDataUrl
      ? sanitizeSafeUrl(rawUrl)
      : getDriveImageDisplayUrl(rawUrl)
    : '';
  const openUrl = isPdf && isDataUrl ? sanitizeSafeUrl(blobUrl) : sanitizeSafeUrl(rawUrl);
  const downloadUrl =
    isPdf && isDataUrl ? sanitizeSafeUrl(blobUrl) : getDriveFileDownloadUrl(rawUrl);

  useEffect(() => {
    if (target && isPdf && pdfEmbedUrl) {
      setFrameLoading(true);
    } else {
      setFrameLoading(false);
    }
  }, [target, isPdf, pdfEmbedUrl]);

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
    if (!target) {
      setIsFullscreen(false);
      if (document.fullscreenElement === modalCardRef.current) {
        void document.exitFullscreen?.().catch(() => undefined);
      }
    }
  }, [target]);

  if (!target) return null;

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
          // Abaikan jika browser memblokir
        }
      }
      return;
    }

    setIsFullscreen(true);
    try {
      await modalCardRef.current?.requestFullscreen?.();
    } catch {
      // Fallback CSS full-viewport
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
                {isPdf ? (
                  <FileText className="w-3 h-3" />
                ) : (
                  <ImageIcon className="w-3 h-3" />
                )}
                {target.menuName} • {target.fieldLabel}
              </span>
              <span className="text-[11px] text-blue-100">
                {target.dateLabel}
              </span>
            </div>
            {target.subtitle && (
              <h3 className="font-extrabold text-sm sm:text-base mt-1 truncate">
                {target.subtitle}
              </h3>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              title={isFullscreen ? 'Keluar layar penuh' : 'Tampilan layar penuh'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-blue-100 hover:text-white text-[11px] font-bold transition"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Perkecil</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Layar Penuh</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Tutup preview"
              className="p-1.5 rounded-full text-blue-100 hover:text-white hover:bg-white/15"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 py-2.5 bg-[#F8FBFF] border-b border-[#DCE6F5] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="text-slate-600 font-semibold truncate">
            {isPdf ? 'Dokumen PDF' : 'Foto / Lampiran Gambar'}
          </div>
          <div className="flex items-center gap-2">
            {openUrl && (
              <a
                href={openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-[#D5E1F2] hover:bg-[#EDF4FE] text-[#1D4ED8] font-bold transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Buka Tab Baru
              </a>
            )}
            {downloadUrl && (
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={isPdf ? `${target.fieldLabel}.pdf` : `${target.fieldLabel}.jpg`}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold shadow-sm transition"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
            )}
          </div>
        </div>

        <div
          className={`flex-1 bg-slate-100 overflow-auto relative flex items-center justify-center ${
            isFullscreen ? 'min-h-0' : 'min-h-[60vh]'
          }`}
        >
          {isPdf ? (
            pdfEmbedUrl ? (
              <>
                {frameLoading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100/90 z-10 gap-2 text-slate-600">
                    <Loader2 className="w-7 h-7 animate-spin text-[#1D4ED8]" />
                    <span className="text-xs font-semibold">
                      Memuat pratinjau dokumen PDF...
                    </span>
                  </div>
                )}
                <iframe
                  title={`Preview ${target.fieldLabel}`}
                  src={pdfEmbedUrl}
                  onLoad={() => setFrameLoading(false)}
                  className={`w-full border-0 ${
                    isFullscreen ? 'h-full min-h-0' : 'h-[70vh]'
                  }`}
                />
              </>
            ) : (
              <div className="p-8 text-center text-xs text-slate-500">
                File PDF tidak tersedia untuk pratinjau.
              </div>
            )
          ) : imageSrc ? (
            <div className="p-4 flex items-center justify-center w-full h-full">
              <img
                src={imageSrc}
                alt={target.fieldLabel}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[75vh] object-contain rounded-xl shadow-md bg-white"
              />
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              Gambar tidak tersedia untuk pratinjau.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
