import { useEffect, useMemo, useState } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import { useToast } from '../context/ToastContext';
import type { IssueRecord } from '../types/dashboard';
import { computeDowntimeByApp, filterDatasetByPeriod } from '../utils/analytics';
import {
  compareRecordsNewestFirst,
  formatDateKey,
  formatDayNameId,
  parseFlexibleDate,
} from '../utils/dates';
import { downloadXlsx } from '../utils/excelExport';
import { UNIT_META } from '../utils/units';
import { DowntimeBarChart } from './charts/DowntimeBarChart';
import {
  type PageSizeOption,
  paginateItems,
  TablePaginationFooter,
  TableToolbar,
} from './TableControls';

interface IssuesSectionProps {
  onEditIssue: (item: IssueRecord) => void;
  onDeleteIssue: (item: IssueRecord) => void;
}

export function IssuesSection({
  onEditIssue,
  onDeleteIssue,
}: IssuesSectionProps) {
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

  const periodIssues = useMemo(() => {
    const byPeriod = filterDatasetByPeriod(dataset, selectedPeriod).issues;
    if (!selectedDate) return byPeriod;
    return byPeriod.filter((i) => i.isoDate === selectedDate);
  }, [dataset, selectedPeriod, selectedDate]);

  const downtimeItems = useMemo(
    () => computeDowntimeByApp(periodIssues),
    [periodIssues]
  );

  const totalDowntimeMinutes = downtimeItems.reduce(
    (sum, item) => sum + item.totalMinutes,
    0
  );

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...periodIssues]
      .filter((i) => {
        if (!q) return true;
        return (
          i.aplikasi.toLowerCase().includes(q) ||
          i.rootCause.toLowerCase().includes(q) ||
          i.fullDate.toLowerCase().includes(q)
        );
      })
      .sort(compareRecordsNewestFirst);
  }, [periodIssues, searchQuery]);

  const pagination = useMemo(
    () => paginateItems(filteredIssues, pageSize, currentPage),
    [filteredIssues, pageSize, currentPage]
  );

  const filteredDowntimeSum = filteredIssues.reduce(
    (sum, i) => sum + i.downtime,
    0
  );

  const handleExportExcel = () => {
    if (filteredIssues.length === 0) return;
    const scopeTag = selectedDate || selectedPeriod || 'ALL';
    const unitMeta = UNIT_META[activeUnit];
    downloadXlsx(
      `BOLA_${unitMeta.filePrefix}_Log_Gangguan_${scopeTag}.xlsx`,
      `Log Gangguan ${unitMeta.shortLabel}`,
      [
        'Tanggal',
        'Hari',
        'Jam Mulai',
        'Aplikasi / Sistem',
        'Downtime (Menit)',
        'Root Cause & Dampak',
      ],
      filteredIssues.map((item) => [
        item.fullDate,
        formatDayNameId(item.dateObj),
        item.jamMulai,
        item.aplikasi,
        item.downtime,
        item.rootCause,
      ])
    );
    showToast(
      `File Excel Log Gangguan (${filteredIssues.length} baris) diunduh.`,
      'success'
    );
  };

  const activeDateObj = selectedDate ? parseFlexibleDate(selectedDate) : null;

  const footerSummary =
    pagination.totalItems === 0
      ? 'Total 0 kejadian · 0 menit downtime'
      : pageSize === 'ALL' || pagination.totalPages <= 1
      ? `Total ${pagination.totalItems} kejadian · ${filteredDowntimeSum} menit downtime`
      : `Menampilkan ${pagination.startIndex}–${pagination.endIndex} dari ${pagination.totalItems} kejadian · ${filteredDowntimeSum} menit downtime`;

  return (
    <section className="space-y-4">
      {/* Top Downtime Card */}
      <div className="bola-card bola-card-accent p-3.5 sm:p-4 print-shadow-none page-break-inside-avoid">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div>
            <h2 className="text-xs sm:text-sm font-extrabold text-[#0F1F3D]">
              Downtime per aplikasi
            </h2>
            <p className="text-[10.5px] text-slate-500 mt-0.5">
              Total durasi gangguan dalam menit
            </p>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#E0ECFF] text-[#1D4ED8] text-[10.5px] font-bold">
            Total: {totalDowntimeMinutes} menit
          </span>
        </div>

        <DowntimeBarChart items={downtimeItems} />
      </div>

      {/* Bottom Table Section */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-extrabold text-[#0F1F3D]">
              Daftar log gangguan aplikasi
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#DCE9FE] text-[#1D4ED8] text-[10.5px] font-bold">
              {filteredIssues.length} kejadian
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

          <TableToolbar
            idPrefix="issue"
            pageSize={pageSize}
            onPageSizeChange={setPageSize}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari aplikasi atau kendala"
            onExportExcel={handleExportExcel}
            exportDisabled={filteredIssues.length === 0}
          />
        </div>

        <div className="bola-card overflow-hidden print-shadow-none">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="bola-table-head text-[10.5px] font-bold">
                <tr>
                  <th className="py-2 px-3.5 w-36">Tanggal</th>
                  <th className="py-2 px-3.5 w-32">Aplikasi / Sistem</th>
                  <th className="py-2 px-3.5 w-28">Downtime</th>
                  <th className="py-2 px-3.5">Root Cause &amp; Dampak</th>
                  {showActions && (
                    <th className="py-2 px-3.5 text-right w-20 no-print">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11.5px]">
                {pagination.visibleItems.length === 0 ? (
                  <tr>
                    <td colSpan={showActions ? 5 : 4} className="py-7 text-center text-slate-400">
                      Tidak ada log gangguan pada filter ini.
                    </td>
                  </tr>
                ) : (
                  pagination.visibleItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F5F9FF] transition">
                      <td className="py-2 px-3.5 whitespace-nowrap align-top">
                        <div className="font-bold text-[#0F1F3D]">
                          {item.fullDate}
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          {formatDayNameId(item.dateObj)} · {item.jamMulai} WIB
                        </div>
                      </td>
                      <td className="py-2 px-3.5 whitespace-nowrap align-top">
                        <span className="inline-flex px-2 py-0.5 rounded-full bg-[#E0ECFF] text-[#1D4ED8] text-[10.5px] font-bold">
                          {item.aplikasi}
                        </span>
                      </td>
                      <td className="py-2 px-3.5 whitespace-nowrap font-extrabold text-[#1D4ED8] align-top">
                        {item.downtime} menit
                      </td>
                      <td className="py-2 px-3.5 text-slate-700 align-top leading-relaxed whitespace-pre-line break-words">
                        {item.rootCause}
                      </td>
                      {showActions && (
                        <td className="py-2 px-3.5 text-right whitespace-nowrap align-top no-print">
                          <div className="inline-flex items-center justify-end gap-0.5">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => onEditIssue(item)}
                                title={`Edit log gangguan ${item.aplikasi}`}
                                className="p-1 rounded-full text-slate-400 hover:text-[#1D4ED8] hover:bg-[#E0ECFF] transition"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => onDeleteIssue(item)}
                                title={`Hapus log gangguan ${item.aplikasi}`}
                                className="p-1 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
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
      </div>
    </section>
  );
}
