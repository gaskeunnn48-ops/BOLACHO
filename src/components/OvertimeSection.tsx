import { useEffect, useMemo, useState } from 'react';
import { Award, Flame, Pencil, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import { useToast } from '../context/ToastContext';
import type { OvertimeRecord } from '../types/dashboard';
import {
  computeDailyOtSeries,
  computeReasonBreakdown,
  computeSelectedPersonSummary,
  computeTopOtDates,
  computeTopPersonInList,
  filterDatasetByPeriod,
} from '../utils/analytics';
import {
  compareRecordsNewestFirst,
  formatDateKey,
  formatDayNameId,
  formatHoursId,
  parseFlexibleDate,
} from '../utils/dates';
import { downloadXlsx } from '../utils/excelExport';
import { getInitials, SHIFT_CATALOG } from '../utils/shifts';
import { UNIT_META } from '../utils/units';
import { DailyOtChart } from './charts/DailyOtChart';
import { SelectedPersonPanel } from './SelectedPersonPanel';
import {
  type PageSizeOption,
  paginateItems,
  TablePaginationFooter,
  TableToolbar,
} from './TableControls';

interface OvertimeSectionProps {
  onEditRow: (row: OvertimeRecord) => void;
  onRequestDeleteRow: (row: OvertimeRecord) => void;
}

export function OvertimeSection({
  onEditRow,
  onRequestDeleteRow,
}: OvertimeSectionProps) {
  const { canEdit, canDelete } = useAuth();
  const showActions = canEdit || canDelete;
  const { activeUnit, dataset, selectedPeriod, selectedDate, setSelectedDate } =
    useDashboard();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedPeriod, selectedDate, searchQuery, pageSize]);

  const periodRecords = useMemo(
    () => filterDatasetByPeriod(dataset, selectedPeriod).overtime,
    [dataset, selectedPeriod]
  );

  const { points: dailyPoints, peak: peakDay } = useMemo(
    () => computeDailyOtSeries(periodRecords),
    [periodRecords]
  );

  const reasonItems = useMemo(
    () => computeReasonBreakdown(periodRecords),
    [periodRecords]
  );

  const maxReasonHours = Math.max(1, ...reasonItems.map((r) => r.hours));

  const topDates = useMemo(
    () => computeTopOtDates(periodRecords, 3),
    [periodRecords]
  );

  const filteredTableRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodRecords
      .filter((r) => {
        if (selectedDate && r.isoDate !== selectedDate) return false;
        if (!q) return true;
        return (
          r.nama.toLowerCase().includes(q) ||
          r.shiftCode.toLowerCase().includes(q) ||
          r.reasonCategory.toLowerCase().includes(q) ||
          r.reasonDetail.toLowerCase().includes(q)
        );
      })
      .sort(compareRecordsNewestFirst);
  }, [periodRecords, selectedDate, searchQuery]);

  const pagination = useMemo(
    () => paginateItems(filteredTableRows, pageSize, currentPage),
    [filteredTableRows, pageSize, currentPage]
  );

  const topPerson = useMemo(
    () => computeTopPersonInList(periodRecords),
    [periodRecords]
  );

  const selectedPersonSummary = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const q = searchQuery.trim().toLowerCase();
    const matchedBySearch = periodRecords.filter(
      (r) =>
        r.nama.toLowerCase().includes(q) ||
        r.shiftCode.toLowerCase().includes(q) ||
        r.reasonCategory.toLowerCase().includes(q) ||
        r.reasonDetail.toLowerCase().includes(q)
    );
    return computeSelectedPersonSummary(matchedBySearch);
  }, [periodRecords, searchQuery]);

  const totalFilteredHours = filteredTableRows.reduce((s, r) => s + r.durasi, 0);

  const toggleDateFilter = (isoDate: string) => {
    setSelectedDate(selectedDate === isoDate ? '' : isoDate);
  };

  const handleExportExcel = () => {
    if (filteredTableRows.length === 0) return;
    const scopeTag = selectedDate || selectedPeriod || 'ALL';
    const unitMeta = UNIT_META[activeUnit];
    downloadXlsx(
      `BOLA_${unitMeta.filePrefix}_Overtime_${scopeTag}.xlsx`,
      `Overtime ${unitMeta.shortLabel}`,
      [
        'Tanggal',
        'Hari',
        'Nama',
        'Shift',
        'Jadwal OT',
        'Durasi (Jam)',
        'Reason Overtime',
        'Detail',
      ],
      filteredTableRows.map((row) => [
        row.fullDate,
        formatDayNameId(row.dateObj),
        row.nama,
        row.shiftCode,
        row.shiftTime,
        row.durasi,
        row.reasonCategory,
        row.reasonDetail,
      ])
    );
    showToast(`File Excel Overtime (${filteredTableRows.length} baris) diunduh.`, 'success');
  };

  const activeDateObj = selectedDate ? parseFlexibleDate(selectedDate) : null;

  const footerSummary =
    pagination.totalItems === 0
      ? 'Total 0 sesi · 0,0 jam'
      : pageSize === 'ALL' || pagination.totalPages <= 1
      ? `Total ${pagination.totalItems} sesi · ${formatHoursId(totalFilteredHours)} jam`
      : `Menampilkan ${pagination.startIndex}–${pagination.endIndex} dari ${pagination.totalItems} sesi · Total ${formatHoursId(totalFilteredHours)} jam`;

  return (
    <section className="space-y-4">
      {/* Top Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-8 bola-card bola-card-accent p-3.5 sm:p-4 print-shadow-none page-break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div>
              <h2 className="text-xs sm:text-sm font-extrabold text-[#0F1F3D]">
                Overtime harian
              </h2>
              <p className="text-[10.5px] text-slate-500 mt-0.5">
                Klik batang grafik untuk memfilter tabel berdasarkan tanggal
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
              {peakDay && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold">
                  <Flame className="w-3 h-3" />
                  Peak: {formatHoursId(peakDay.hours)}j ({peakDay.dateKey})
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EDF4FE] text-[#1D4ED8] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" /> ≤ 8j
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" /> &gt; 8j
              </span>
            </div>
          </div>

          <DailyOtChart
            points={dailyPoints}
            selectedIsoDate={selectedDate}
            onSelectDate={toggleDateFilter}
          />
        </div>

        <div className="lg:col-span-4 space-y-3.5">
          {/* Reason Overtime */}
          <div className="bola-card bola-card-accent p-3.5 sm:p-4 print-shadow-none page-break-inside-avoid">
            <h2 className="text-xs sm:text-sm font-extrabold text-[#0F1F3D]">
              Reason Overtime
            </h2>
            <p className="text-[10.5px] text-slate-500 mt-0.5 mb-2.5">
              Distribusi jam per kategori
            </p>

            {reasonItems.length === 0 ? (
              <div className="py-4 text-center text-[11px] text-slate-400">
                Belum ada data Reason Overtime.
              </div>
            ) : (
              <div className="space-y-2">
                {reasonItems.map((item) => {
                  const pct = Math.max(
                    10,
                    Math.round((item.hours / maxReasonHours) * 100)
                  );
                  return (
                    <div key={item.category} className="space-y-1">
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="font-semibold text-slate-700">
                          {item.category}
                        </span>
                        <span className="font-extrabold text-[#0F1F3D]">
                          {formatHoursId(item.hours)}j{' '}
                          <span className="text-slate-400 font-medium">
                            ({item.percentage}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#EAF0F8] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#091836] via-[#1B49AC] to-[#3B82F6]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Top 3 OT Dates */}
          <div className="bola-card bola-card-accent p-3.5 sm:p-4 print-shadow-none page-break-inside-avoid">
            <h2 className="text-xs sm:text-sm font-extrabold text-[#0F1F3D] mb-2">
              Tanggal overtime tertinggi
            </h2>
            <div className="space-y-1.5">
              {topDates.length === 0 ? (
                <div className="text-[11px] text-slate-400">Belum ada data.</div>
              ) : (
                topDates.map((d, idx) => {
                  const active = selectedDate === d.isoDate;
                  return (
                    <button
                      key={d.isoDate}
                      type="button"
                      onClick={() => toggleDateFilter(d.isoDate)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-2 transition ${
                        active
                          ? 'bg-[#E0ECFF] border-[#3B82F6]'
                          : 'bg-[#F8FBFF] border-[#E1EAF6] hover:border-[#93C5FD]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-extrabold text-[#1D4ED8]">
                            #{idx + 1}
                          </span>
                          <span className="text-[11px] font-bold text-[#0F1F3D]">
                            {d.dateKey}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            ({d.uniqueCho} CHO)
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {d.dominantReason}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-[10.5px] font-extrabold px-2 py-0.5 rounded-full ${
                          d.isSlaBreach
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-[#E0ECFF] text-[#1D4ED8]'
                        }`}
                      >
                        {formatHoursId(d.hours)}j
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Table Section */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold text-[#0F1F3D]">
                Daftar overtime tim CHO
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-[#DCE9FE] text-[#1D4ED8] text-[10.5px] font-bold">
                {filteredTableRows.length} sesi · {formatHoursId(totalFilteredHours)} jam
              </span>
              {activeDateObj && (
                <button
                  type="button"
                  onClick={() => setSelectedDate('')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#091836] text-white text-[10.5px] font-semibold no-print"
                >
                  Tgl: {formatDateKey(activeDateObj)}
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            {topPerson && (
              <p className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] text-slate-500">
                <Award className="w-3 h-3 text-[#1D4ED8]" />
                Top CHO periode ini:{' '}
                <strong className="text-[#0F1F3D]">{topPerson.nama}</strong> (
                {formatHoursId(topPerson.totalHours)} jam / {topPerson.sessions} sesi)
              </p>
            )}
          </div>

          <TableToolbar
            idPrefix="ot"
            pageSize={pageSize}
            onPageSizeChange={setPageSize}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari nama, shift, atau reason"
            onExportExcel={handleExportExcel}
            exportDisabled={filteredTableRows.length === 0}
          />
        </div>

        <div
          className={`grid grid-cols-1 gap-3.5 ${
            selectedPersonSummary ? 'lg:grid-cols-12' : ''
          }`}
        >
          <div
            className={`${
              selectedPersonSummary ? 'lg:col-span-7' : ''
            } bola-card overflow-hidden print-shadow-none`}
          >
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead className="bola-table-head text-[10.5px] font-bold">
                  <tr>
                    <th className="py-2 px-3">Tanggal</th>
                    <th className="py-2 px-3">Nama</th>
                    <th className="py-2 px-3">Shift</th>
                    <th className="py-2 px-3">Durasi</th>
                    <th className="py-2 px-3">Reason Overtime</th>
                    {showActions && (
                      <th className="py-2 px-3 text-right no-print">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11.5px]">
                  {pagination.visibleItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={showActions ? 6 : 5}
                        className="py-7 text-center text-slate-400"
                      >
                        Tidak ada data overtime yang cocok dengan filter.
                      </td>
                    </tr>
                  ) : (
                    pagination.visibleItems.map((row) => {
                      const shiftDef =
                        SHIFT_CATALOG[row.shiftCode] ?? SHIFT_CATALOG.REG;
                      return (
                        <tr
                          key={row.id}
                          className="hover:bg-[#F5F9FF] transition"
                        >
                          <td className="py-2 px-3 whitespace-nowrap align-top">
                            <div className="font-bold text-[#0F1F3D]">
                              {row.fullDate}
                            </div>
                            <div className="text-[10.5px] text-slate-500">
                              {formatDayNameId(row.dateObj)}
                            </div>
                          </td>
                          <td className="py-2 px-3 align-top">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-[#E0ECFF] text-[#1D4ED8] flex items-center justify-center text-[10px] font-extrabold shrink-0">
                                {getInitials(row.nama)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setSearchQuery(row.nama)}
                                className="font-bold text-[#0F1F3D] hover:text-[#1D4ED8] text-left transition"
                              >
                                {row.nama}
                              </button>
                            </div>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap align-top">
                            <div className="flex flex-col gap-0.5">
                              <span
                                className={`inline-flex w-fit px-2 py-0.5 rounded-full text-[10px] font-bold border ${shiftDef.badgeClass}`}
                              >
                                {row.shiftCode}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {row.shiftTime}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap font-extrabold text-[#1D4ED8] align-top">
                            {formatHoursId(row.durasi)} jam
                          </td>
                          <td className="py-2 px-3 align-top">
                            <div className="font-semibold text-[#0F1F3D]">
                              {row.reasonCategory}
                            </div>
                            {row.reasonDetail && (
                              <div className="text-[10.5px] text-slate-500">
                                {row.reasonDetail}
                              </div>
                            )}
                          </td>
                          {showActions && (
                            <td className="py-2 px-3 text-right whitespace-nowrap align-top no-print">
                              <div className="inline-flex items-center justify-end gap-0.5">
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => onEditRow(row)}
                                    title={`Edit data OT ${row.nama}`}
                                    className="inline-flex items-center justify-center p-1 rounded-full text-slate-400 hover:text-[#1D4ED8] hover:bg-[#E0ECFF] transition"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => onRequestDeleteRow(row)}
                                    title={`Hapus data OT ${row.nama}`}
                                    className="inline-flex items-center justify-center p-1 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <TablePaginationFooter
              summaryText={footerSummary}
              safePage={pagination.safePage}
              totalPages={pagination.totalPages}
              onPageChange={setCurrentPage}
            />
          </div>

          {selectedPersonSummary && (
            <div className="lg:col-span-5">
              <SelectedPersonPanel
                summary={selectedPersonSummary}
                selectedDateFilter={selectedDate}
                onSelectDate={toggleDateFilter}
                onClearSearch={() => setSearchQuery('')}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
