import type { DailyOtPoint } from '../../utils/analytics';
import { formatHoursId } from '../../utils/dates';

interface DailyOtChartProps {
  points: DailyOtPoint[];
  selectedIsoDate: string;
  onSelectDate: (isoDate: string) => void;
}

export function DailyOtChart({
  points,
  selectedIsoDate,
  onSelectDate,
}: DailyOtChartProps) {
  if (points.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-400">
        Belum ada data overtime pada periode ini.
      </div>
    );
  }

  const maxHours = Math.max(...points.map((p) => p.hours), 0);
  const yMax = Math.max(10, Math.ceil(maxHours / 2) * 2);
  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((ratio) =>
    Math.round(yMax * ratio * 10) / 10
  );
  const slaBottomPct = Math.min(100, (8 / yMax) * 100);

  return (
    <div className="w-full select-none pt-1">
      <div className="flex gap-2">
        <div className="h-40 flex flex-col justify-between items-end pr-1 text-[10px] font-medium text-slate-400 shrink-0">
          {yTicks.map((val) => (
            <span key={val} className="leading-none">
              {val}j
            </span>
          ))}
        </div>

        <div className="flex-1 min-w-0">
          <div className="relative h-40 border-b border-[#CBD8EC]">
            {yTicks.map((val, idx) => (
              <div
                key={val}
                className={`absolute left-0 right-0 border-t ${
                  idx === yTicks.length - 1
                    ? 'border-transparent'
                    : 'border-slate-100'
                } pointer-events-none`}
                style={{ top: `${(idx / (yTicks.length - 1)) * 100}%` }}
              />
            ))}

            <div
              className="absolute left-0 right-0 border-t-2 border-dashed border-[#E11D48] pointer-events-none z-10"
              style={{ bottom: `${slaBottomPct}%` }}
            >
              <span className="absolute right-1 -top-4 px-1.5 py-0.5 rounded bg-white/90 text-[9px] font-extrabold text-[#E11D48]">
                Batas SLA 8 Jam
              </span>
            </div>

            <div className="relative z-20 h-full flex items-end justify-between gap-1 sm:gap-1.5 px-1">
              {points.map((pt) => {
                const heightPct = Math.max(
                  3,
                  Math.min(100, (pt.hours / yMax) * 100)
                );
                const dimmed =
                  Boolean(selectedIsoDate) && pt.isoDate !== selectedIsoDate;
                const tooltipText = `${pt.dateKey}: ${formatHoursId(
                  pt.hours
                )} jam | ${pt.uniqueCho} CHO (${pt.sessions} sesi) | Dominan: ${
                  pt.dominantReason
                }`;

                return (
                  <button
                    key={pt.isoDate}
                    type="button"
                    onClick={() => onSelectDate(pt.isoDate)}
                    title={tooltipText}
                    className={`group flex-1 h-full flex flex-col justify-end items-center min-w-0 focus:outline-none transition-opacity ${
                      dimmed ? 'opacity-30 hover:opacity-65' : 'opacity-100'
                    }`}
                  >
                    <span className="mb-0.5 text-[9px] font-bold text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity leading-none whitespace-nowrap">
                      {formatHoursId(pt.hours)}j
                    </span>
                    <div
                      className={`w-full max-w-[28px] rounded-t-md transition-all duration-200 group-hover:brightness-110 ${
                        pt.isSlaBreach
                          ? 'bg-gradient-to-t from-[#BE123C] to-[#F43F5E]'
                          : 'bg-gradient-to-t from-[#102B63] via-[#1D4ED8] to-[#3B82F6]'
                      } ${
                        selectedIsoDate === pt.isoDate
                          ? 'ring-2 ring-offset-1 ring-[#1D4ED8]'
                          : ''
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-1.5 flex items-start justify-between gap-1 sm:gap-1.5 px-1">
            {points.map((pt) => {
              const active = selectedIsoDate === pt.isoDate;
              return (
                <button
                  key={pt.isoDate}
                  type="button"
                  onClick={() => onSelectDate(pt.isoDate)}
                  className={`flex-1 min-w-0 text-center text-[10px] leading-tight truncate transition ${
                    active
                      ? 'font-extrabold text-[#1D4ED8]'
                      : 'font-semibold text-slate-500 hover:text-[#0F1F3D]'
                  }`}
                >
                  {pt.dateKey}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
