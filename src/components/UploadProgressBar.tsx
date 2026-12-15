import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, UploadCloud } from 'lucide-react';

export interface UploadProgressBarProps {
  visible: boolean;
  progress: number;
  label: string;
  sublabel?: string;
  completed?: boolean;
}

export function UploadProgressBar({
  visible,
  progress,
  label,
  sublabel,
  completed = false,
}: UploadProgressBarProps) {
  if (!visible) return null;

  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-label={label}
      className={`mx-5 mt-3 mb-1 rounded-2xl border px-3.5 py-2.5 shadow-sm transition-colors duration-200 ${
        completed
          ? 'bg-emerald-50 border-emerald-200'
          : 'bg-[#F0F6FF] border-[#CFE0FC]'
      }`}
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {completed ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <div className="relative flex items-center justify-center shrink-0">
              <UploadCloud className="w-4 h-4 text-[#1D4ED8]" />
              <Loader2 className="w-2.5 h-2.5 text-[#2563EB] animate-spin -ml-1 -mt-2" />
            </div>
          )}
          <div className="min-w-0">
            <div
              className={`text-[11.5px] font-extrabold truncate ${
                completed ? 'text-emerald-800' : 'text-[#0F1F3D]'
              }`}
            >
              {label}
            </div>
            {sublabel && (
              <div
                className={`text-[10px] font-medium truncate ${
                  completed ? 'text-emerald-700/80' : 'text-slate-500'
                }`}
              >
                {sublabel}
              </div>
            )}
          </div>
        </div>

        <span
          className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold tabular-nums shrink-0 ${
            completed
              ? 'bg-emerald-600 text-white'
              : 'bg-[#1D4ED8] text-white'
          }`}
        >
          {clamped}%
        </span>
      </div>

      <div
        className={`mt-2 h-2 w-full rounded-full overflow-hidden relative ${
          completed ? 'bg-emerald-200/70' : 'bg-[#DCE8FB]'
        }`}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ease-out relative overflow-hidden ${
            completed
              ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
              : 'bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#3B82F6]'
          }`}
          style={{ width: `${clamped}%` }}
        >
          {!completed && (
            <div className="bola-progress-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
          )}
        </div>
      </div>
    </div>
  );
}

export interface UploadProgressState {
  active: boolean;
  progress: number;
  label: string;
  sublabel?: string;
  completed: boolean;
}

const INITIAL_PROGRESS_STATE: UploadProgressState = {
  active: false,
  progress: 0,
  label: '',
  sublabel: undefined,
  completed: false,
};

export interface RunWithProgressOptions {
  hasAttachment: boolean;
  attachmentKind?: 'foto' | 'pdf' | 'file';
  fileName?: string;
}

export function useUploadProgress() {
  const [state, setState] = useState<UploadProgressState>(INITIAL_PROGRESS_STATE);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  const startFilePrep = useCallback(
    (label: string, fileName?: string) => {
      clearTimer();
      setState({
        active: true,
        progress: 10,
        label,
        sublabel: fileName,
        completed: false,
      });
    },
    [clearTimer]
  );

  const setFilePrepProgress = useCallback((pct: number) => {
    const safePct = Math.max(5, Math.min(98, Math.round(pct)));
    setState((prev) =>
      prev.active
        ? {
            ...prev,
            progress: safePct,
          }
        : prev
    );
  }, []);

  const finishFilePrep = useCallback(() => {
    clearTimer();
    setState(INITIAL_PROGRESS_STATE);
  }, [clearTimer]);

  const runWithProgress = useCallback(
    async <T,>(
      opts: RunWithProgressOptions,
      task: () => Promise<T>
    ): Promise<T> => {
      clearTimer();
      const kindLabel =
        opts.attachmentKind === 'pdf'
          ? 'PDF'
          : opts.attachmentKind === 'foto'
          ? 'foto'
          : 'file';

      const uploadLabel = opts.hasAttachment
        ? `Mengunggah ${kindLabel} ke Google Drive...`
        : 'Mengirim data ke Google Sheet...';

      setState({
        active: true,
        progress: 12,
        label: opts.hasAttachment
          ? `Menyiapkan ${kindLabel} & data...`
          : 'Menyiapkan data...',
        sublabel: opts.fileName || 'Mohon tunggu, jangan tutup jendela ini',
        completed: false,
      });

      timerRef.current = window.setInterval(() => {
        setState((prev) => {
          if (!prev.active || prev.completed) return prev;
          let nextPct = prev.progress;
          let nextLabel = prev.label;

          if (prev.progress < 38) {
            nextPct = prev.progress + 9;
          } else if (prev.progress < 72) {
            nextPct = prev.progress + (opts.hasAttachment ? 6 : 8);
            nextLabel = uploadLabel;
          } else if (prev.progress < 93) {
            nextPct = Math.min(93, prev.progress + Math.max(1, Math.round((93 - prev.progress) * 0.22)));
            nextLabel = 'Menyimpan & menyinkronkan ke Google Sheet...';
          }

          return {
            ...prev,
            progress: Math.min(93, nextPct),
            label: nextLabel,
          };
        });
      }, 180);

      try {
        const result = await task();
        clearTimer();
        setState({
          active: true,
          progress: 100,
          label: 'Upload selesai!',
          sublabel: opts.fileName || 'Data berhasil tersimpan',
          completed: true,
        });
        await new Promise((resolve) => window.setTimeout(resolve, 320));
        return result;
      } finally {
        clearTimer();
        setState(INITIAL_PROGRESS_STATE);
      }
    },
    [clearTimer]
  );

  return {
    state,
    startFilePrep,
    setFilePrepProgress,
    finishFilePrep,
    runWithProgress,
  };
}
