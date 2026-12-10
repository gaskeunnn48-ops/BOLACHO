import { CalendarDays, Clock, X } from 'lucide-react';
import type { SelectedPersonSummary } from '../utils/analytics';
import { formatHoursId } from '../utils/dates';
import { getInitials, SHIFT_CATALOG } from '../utils/shifts';

interface SelectedPersonPanelProps {
  summary: SelectedPersonSummary;
  selectedDateFilter: string;
  onSelectDate: (isoDate: string) => void;
  onClearSearch: () => void;
}

export function SelectedPersonPanel({
  summary,
  selectedDateFilter,
  onSelectDate,
  onClearSearch,
}: SelectedPersonPanelProps) {
  return (
    <aside className="bola-card bola-card-accent p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#E0ECFF] border border-[#BFD4F2] text-[#1D4ED8] flex items-center justify-center font-extrabold text-[11px]">
            {getInitials(summary.nama)}
          </div>
          <div>
            <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
              Ringkasan CHO Terpilih
            </div>
            <h4 className="font-extrabold text-xs text-[#0F1F3D]">
              {summary.nama}
            </h4>
          </div>
        </div>
        <button
          type="button"
          onClick={onClearSearch}
          title="Tutup panel ringkasan"
          className="p-1 rounded-full text-slate-400 hover:text-[#0F1F3D] hover:bg-[#EDF4FE] transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-xl bg-[#EDF4FE] border border-[#D5E1F2]">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
            <Clock className="w-3 h-3 text-[#1D4ED8]" />
            Total Jam OT
          </div>
          <div className="mt-0.5 text-base font-extrabold text-[#0F1F3D]">
            {formatHoursId(summary.totalHours)}{' '}
            <span className="text-[10.5px] font-semibold text-slate-500">jam</span>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-[#EDF4FE] border border-[#D5E1F2]">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
            <CalendarDays className="w-3 h-3 text-[#1D4ED8]" />
            Hari / Sesi
          </div>
          <div className="mt-0.5 text-base font-extrabold text-[#0F1F3D]">
            {summary.uniqueDays}{' '}
            <span className="text-[10.5px] font-semibold text-slate-500">
              hr ({summary.totalSessions}x)
            </span>
          </div>
        </div>
      </div>

      <div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
          Tanggal Overtime
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Array.from(new Set(summary.records.map((r) => r.isoDate))).map((iso) => {
            const rec = summary.records.find((r) => r.isoDate === iso);
            const active = selectedDateFilter === iso;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => onSelectDate(iso)}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition ${
                  active
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-white text-slate-700 border-[#D5E1F2] hover:border-[#3B82F6]'
                }`}
              >
                {rec?.dateKey ?? iso}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar pr-1">
        {summary.records.map((rec) => {
          const shiftDef = SHIFT_CATALOG[rec.shiftCode] ?? SHIFT_CATALOG.REG;
          return (
            <div
              key={rec.id}
              className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#E1EAF6] space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#0F1F3D]">
                  {rec.fullDate}
                </span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${shiftDef.badgeClass}`}
                  >
                    {rec.shiftCode}
                  </span>
                  <span className="text-[11px] font-extrabold text-[#1D4ED8]">
                    {formatHoursId(rec.durasi)}j
                  </span>
                </div>
              </div>
              <div className="text-[11px] font-semibold text-slate-700">
                {rec.reasonCategory}
              </div>
              {rec.reasonDetail && (
                <div className="text-[10px] text-slate-500">
                  {rec.reasonDetail}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
