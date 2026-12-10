import type { AppDowntimeItem } from '../../utils/analytics';

interface DowntimeBarChartProps {
  items: AppDowntimeItem[];
}

export function DowntimeBarChart({ items }: DowntimeBarChartProps) {
  if (items.length === 0) {
    return (
      <div className="h-40 flex items-center justify-center text-xs text-slate-400">
        Tidak ada downtime tercatat pada periode ini.
      </div>
    );
  }

  const maxMinutes = Math.max(...items.map((i) => i.totalMinutes), 0);
  const yMax = Math.max(20, Math.ceil(maxMinutes / 10) * 10);
  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((ratio) =>
    Math.round(yMax * ratio)
  );

  return (
    <div className="w-full select-none pt-1">
      <div className="flex gap-2">
        <div className="h-36 flex flex-col justify-between items-end pr-1 text-[10px] font-medium text-slate-400 shrink-0">
          {yTicks.map((val) => (
            <span key={val} className="leading-none">
              {val}m
            </span>
          ))}
        </div>

        <div className="flex-1 min-w-0">
          <div className="relative h-36 border-b border-[#CBD8EC]">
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

            <div className="relative z-10 h-full flex items-end justify-around gap-3 px-2">
              {items.map((item) => {
                const heightPct = Math.max(
                  4,
                  Math.min(100, (item.totalMinutes / yMax) * 100)
                );
                return (
                  <div
                    key={item.aplikasi}
                    title={`${item.aplikasi}: ${item.totalMinutes} menit (${item.incidents} kejadian)`}
                    className="group flex-1 h-full flex flex-col justify-end items-center min-w-0"
                  >
                    <span className="mb-1 text-[10px] font-bold text-[#1D4ED8] leading-none">
                      {item.totalMinutes}m
                    </span>
                    <div
                      className="w-full max-w-[44px] rounded-t-md bg-gradient-to-t from-[#102B63] via-[#1D4ED8] to-[#3B82F6] group-hover:brightness-110 transition-all duration-200 shadow-sm"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-2 flex items-start justify-around gap-3 px-2">
            {items.map((item) => (
              <div
                key={item.aplikasi}
                className="flex-1 text-center text-[10px] font-extrabold text-[#0F1F3D] truncate"
              >
                {item.aplikasi}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
