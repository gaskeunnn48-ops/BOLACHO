import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import {
  formatDateKey,
  formatPeriodLabel,
  MONTHS_ID_FULL,
  MONTHS_ID_SHORT,
  parseFlexibleDate,
} from '../utils/dates';

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;

export function PeriodCalendarPicker() {
  const {
    dataset,
    availablePeriods,
    selectedPeriod,
    setSelectedPeriod,
    selectedDate,
    setSelectedDate,
  } = useDashboard();

  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'calendar' | 'months'>('calendar');
  const containerRef = useRef<HTMLDivElement>(null);

  const initialAnchor = useMemo(() => {
    const src =
      selectedDate ||
      (selectedPeriod !== 'ALL' ? `${selectedPeriod}-01` : '') ||
      (availablePeriods[0] ? `${availablePeriods[0]}-01` : '');
    const match = src.match(/^(\d{4})-(\d{2})/);
    if (match) {
      return { year: Number(match[1]), month: Number(match[2]) - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [selectedDate, selectedPeriod, availablePeriods]);

  const [viewYear, setViewYear] = useState(initialAnchor.year);
  const [viewMonth, setViewMonth] = useState(initialAnchor.month);

  useEffect(() => {
    if (open) {
      setViewYear(initialAnchor.year);
      setViewMonth(initialAnchor.month);
    }
  }, [open, initialAnchor.year, initialAnchor.month]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Build sets of months & dates that contain data for quick visual dots
  const { activeMonths, activeDates } = useMemo(() => {
    const months = new Set<string>();
    const dates = new Set<string>();
    dataset.overtime.forEach((r) => {
      months.add(r.periodKey);
      dates.add(r.isoDate);
    });
    dataset.briefing.forEach((r) => {
      months.add(r.periodKey);
      dates.add(r.isoDate);
    });
    dataset.issues.forEach((r) => {
      months.add(r.periodKey);
      dates.add(r.isoDate);
    });
    (dataset.pansol || []).forEach((r) => {
      months.add(r.periodKey);
      dates.add(r.isoDate);
    });
    Object.values(dataset.customRecords || {}).forEach((list) => {
      list.forEach((r) => {
        months.add(r.periodKey);
        dates.add(r.isoDate);
      });
    });
    return { activeMonths: months, activeDates: dates };
  }, [dataset]);

  const periodOptions = ['ALL', ...availablePeriods];
  const currentPeriodIdx = Math.max(0, periodOptions.indexOf(selectedPeriod));

  const goPrevPeriod = () => {
    if (currentPeriodIdx < periodOptions.length - 1) {
      setSelectedPeriod(periodOptions[currentPeriodIdx + 1]);
    }
  };

  const goNextPeriod = () => {
    if (currentPeriodIdx > 0) {
      setSelectedPeriod(periodOptions[currentPeriodIdx - 1]);
    }
  };

  const pillLabel = useMemo(() => {
    if (selectedDate) {
      const dt = parseFlexibleDate(selectedDate);
      if (dt) return `${formatDateKey(dt)} ${dt.getFullYear()}`;
    }
    return formatPeriodLabel(selectedPeriod);
  }, [selectedDate, selectedPeriod]);

  // Calendar grid cells for (viewYear, viewMonth) starting Monday
  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Convert JS getDay() (0=Sun..6=Sat) -> Mon=0..Sun=6
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{ day: number | null; iso: string }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, iso: `pad-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(viewMonth + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ day: d, iso: `${viewYear}-${mm}-${dd}` });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const shiftViewMonth = (delta: number) => {
    let nextM = viewMonth + delta;
    let nextY = viewYear;
    if (nextM < 0) {
      nextM = 11;
      nextY -= 1;
    } else if (nextM > 11) {
      nextM = 0;
      nextY += 1;
    }
    setViewMonth(nextM);
    setViewYear(nextY);
  };

  const handlePickMonth = (monthIdx: number) => {
    const periodKey = `${viewYear}-${String(monthIdx + 1).padStart(2, '0')}`;
    setViewMonth(monthIdx);
    setSelectedPeriod(periodKey);
    setViewMode('calendar');
  };

  const handlePickDate = (iso: string) => {
    if (selectedDate === iso) {
      setSelectedDate('');
    } else {
      setSelectedDate(iso);
      setOpen(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <div className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm">
        <button
          type="button"
          aria-label="Periode sebelumnya"
          onClick={goPrevPeriod}
          disabled={currentPeriodIdx >= periodOptions.length - 1}
          className="w-6 h-6 rounded-full flex items-center justify-center text-white/85 hover:bg-white/15 disabled:opacity-30 transition"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          aria-expanded={open}
          aria-label="Pilih bulan atau tanggal kalender"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 bg-white hover:bg-blue-50 text-[#0F1F3D] rounded-full px-3 py-1 shadow-sm text-xs font-bold transition"
        >
          <Calendar className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
          <span className="whitespace-nowrap">{pillLabel}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        <button
          type="button"
          aria-label="Periode berikutnya"
          onClick={goNextPeriod}
          disabled={currentPeriodIdx <= 0}
          className="w-6 h-6 rounded-full flex items-center justify-center text-white/85 hover:bg-white/15 disabled:opacity-30 transition"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Calendar & Month Popover */}
      {open && (
        <div className="absolute left-0 lg:left-auto lg:right-0 mt-2 w-72 rounded-2xl bg-white text-[#0F1F3D] border border-[#DCE6F5] shadow-2xl p-3.5 z-50 space-y-3">
          {/* Quick Mode & All Periods Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-full bg-[#EDF4FE] border border-[#D5E1F2] text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`px-2.5 py-1 rounded-full transition ${
                  viewMode === 'calendar'
                    ? 'bg-[#1D4ED8] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0F1F3D]'
                }`}
              >
                Kalender
              </button>
              <button
                type="button"
                onClick={() => setViewMode('months')}
                className={`px-2.5 py-1 rounded-full transition ${
                  viewMode === 'months'
                    ? 'bg-[#1D4ED8] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0F1F3D]'
                }`}
              >
                Bulan
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedPeriod('ALL');
                setOpen(false);
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                selectedPeriod === 'ALL'
                  ? 'bg-[#091836] text-white border-[#091836]'
                  : 'bg-white text-[#1D4ED8] border-[#D5E1F2] hover:bg-[#EDF4FE]'
              }`}
            >
              Semua Periode
            </button>
          </div>

          {viewMode === 'calendar' ? (
            <div className="space-y-2.5">
              {/* Month/Year Header */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Bulan sebelumnya"
                  onClick={() => shiftViewMonth(-1)}
                  className="p-1 rounded-full hover:bg-[#EDF4FE] text-slate-600"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('months')}
                  className="text-xs font-extrabold text-[#0F1F3D] hover:text-[#1D4ED8] px-2 py-0.5 rounded-lg hover:bg-[#EDF4FE]"
                >
                  {MONTHS_ID_FULL[viewMonth]} {viewYear}
                </button>
                <button
                  type="button"
                  aria-label="Bulan berikutnya"
                  onClick={() => shiftViewMonth(1)}
                  className="p-1 rounded-full hover:bg-[#EDF4FE] text-slate-600"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
                {WEEKDAYS_ID.map((w) => (
                  <div key={w} className="py-0.5">
                    {w}
                  </div>
                ))}
              </div>

              {/* Days Grid */}
              <div className="grid grid-cols-7 gap-1 text-center">
                {calendarDays.map((cell) => {
                  if (cell.day === null) {
                    return <div key={cell.iso} className="h-7" />;
                  }
                  const hasData = activeDates.has(cell.iso);
                  const isSelected = selectedDate === cell.iso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => handlePickDate(cell.iso)}
                      className={`relative h-7 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center transition ${
                        isSelected
                          ? 'bg-[#1D4ED8] text-white font-extrabold shadow-sm'
                          : hasData
                          ? 'bg-[#EDF4FE] text-[#0F1F3D] hover:bg-[#DCE9FE] font-bold'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <span>{cell.day}</span>
                      {hasData && (
                        <span
                          className={`w-1 h-1 rounded-full -mt-0.5 ${
                            isSelected ? 'bg-white' : 'bg-[#2563EB]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const ym = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
                    setSelectedPeriod(ym);
                    setOpen(false);
                  }}
                  className="font-bold text-[#1D4ED8] hover:underline"
                >
                  Pilih 1 Bulan ({MONTHS_ID_SHORT[viewMonth]} {viewYear})
                </button>
                {selectedDate && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate('')}
                    className="font-semibold text-slate-500 hover:text-rose-600"
                  >
                    Reset Tgl
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Year Switcher */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Tahun sebelumnya"
                  onClick={() => setViewYear((y) => y - 1)}
                  className="p-1 rounded-full hover:bg-[#EDF4FE] text-slate-600"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-extrabold text-[#0F1F3D]">
                  {viewYear}
                </span>
                <button
                  type="button"
                  aria-label="Tahun berikutnya"
                  onClick={() => setViewYear((y) => y + 1)}
                  className="p-1 rounded-full hover:bg-[#EDF4FE] text-slate-600"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* 4x3 Month Grid */}
              <div className="grid grid-cols-4 gap-1.5">
                {MONTHS_ID_SHORT.map((mName, idx) => {
                  const periodKey = `${viewYear}-${String(idx + 1).padStart(2, '0')}`;
                  const hasData = activeMonths.has(periodKey);
                  const isActive = selectedPeriod === periodKey;
                  return (
                    <button
                      key={mName}
                      type="button"
                      onClick={() => handlePickMonth(idx)}
                      className={`py-2 rounded-xl text-[11px] font-bold flex flex-col items-center gap-0.5 border transition ${
                        isActive
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-sm'
                          : hasData
                          ? 'bg-[#EDF4FE] text-[#0F1F3D] border-[#D5E1F2] hover:border-[#3B82F6]'
                          : 'bg-white text-slate-400 border-slate-100 hover:bg-slate-50'
                      }`}
                    >
                      <span>{mName}</span>
                      {hasData && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isActive ? 'bg-white' : 'bg-[#2563EB]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
