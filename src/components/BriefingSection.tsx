import { useEffect, useMemo, useState } from 'react';
import { Eye, Image as ImageIcon, Pencil, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import { useToast } from '../context/ToastContext';
import type { BriefingRecord } from '../types/dashboard';
import { filterDatasetByPeriod } from '../utils/analytics';
import { extractBriefingPreview } from '../utils/briefingFormat';
import { formatDateKey, formatDayNameId, parseFlexibleDate } from '../utils/dates';
import { downloadXlsx } from '../utils/excelExport';
import { BRIEFING_CATEGORIES } from '../utils/shifts';
import { UNIT_META } from '../utils/units';
import {
  type PageSizeOption,
  paginateItems,
  TablePaginationFooter,
  TableToolbar,
} from './TableControls';

interface BriefingSectionProps {
  onPreviewBriefing: (record: BriefingRecord) => void;
  onEditBriefing: (record: BriefingRecord) => void;
  onDeleteBriefing: (record: BriefingRecord) => void;
}

export function BriefingSection({
  onPreviewBriefing,
  onEditBriefing,
  onDeleteBriefing,
}: BriefingSectionProps) {
  const { canEdit, canDelete } = useAuth();
  const { activeUnit, dataset, selectedPeriod, selectedDate, setSelectedDate } =
    useDashboard();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedPeriod, selectedDate, searchQuery, pageSize]);

  const periodBriefings = useMemo(() => {
    const byPeriod = filterDatasetByPeriod(dataset, selectedPeriod).briefing;
    if (!selectedDate) return byPeriod;
    return byPeriod.filter((b) => b.isoDate === selectedDate);
  }, [dataset, selectedPeriod, selectedDate]);

  const categoryRows = useMemo(() => {
    const counts = new Map<string, number>();
    BRIEFING_CATEGORIES.forEach((c) => counts.set(c, 0));
    periodBriefings.forEach((b) => {
      counts.set(b.kategori, (counts.get(b.kategori) ?? 0) + 1);
    });
    const list = Array.from(counts.entries()).map(([category, count]) => ({
      category,
      count,
    }));
    const maxCount = Math.max(1, ...list.map((item) => item.count));
    return { list, maxCount };
  }, [periodBriefings]);

  const recentBriefings = useMemo(
    () =>
      [...periodBriefings]
        .sort((a, b) => b.isoDate.localeCompare(a.isoDate))
        .slice(0, 4),
    [periodBriefings]
  );

  const filteredTableLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...periodBriefings]
      .filter((b) => {
        if (!q) return true;
        return (
          b.kategori.toLowerCase().includes(q) ||
          b.materi.toLowerCase().includes(q) ||
          b.pic.toLowerCase().includes(q) ||
          b.fullDate.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.isoDate.localeCompare(a.isoDate));
  }, [periodBriefings, searchQuery]);

  const pagination = useMemo(
    () => paginateItems(filteredTableLogs, pageSize, currentPage),
    [filteredTableLogs, pageSize, currentPage]
  );

  const handleExportExcel = () => {
    if (filteredTableLogs.length === 0) return;
    const scopeTag = selectedDate || selectedPeriod || 'ALL';
    const unitMeta = UNIT_META[activeUnit];
    downloadXlsx(
      `BOLA_${unitMeta.filePrefix}_Briefing_${scopeTag}.xlsx`,
      `Briefing ${unitMeta.shortLabel}`,
      ['Tanggal', 'Hari', 'Kategori', 'Materi Briefing', 'PIC', 'Foto URL'],
      filteredTableLogs.map((item) => [
        item.fullDate,
        formatDayNameId(item.dateObj),
        item.kategori,
        item.materi,
        item.pic,
        item.fotoUrl || '',
      ])
    );
    showToast(
      `File Excel Briefing (${filteredTableLogs.length} baris) diunduh.`,
      'success'
    );
  };

  const activeDateObj = selectedDate ? parseFlexibleDate(selectedDate) : null;

  const footerSummary =
    pagination.totalItems === 0
      ? 'Total 0 materi'
      : pageSize === 'ALL' || pagination.totalPages <= 1
      ? `Total ${pagination.totalItems} materi`
      : `Menampilkan ${pagination.startIndex}–${pagination.endIndex} dari ${pagination.totalItems} materi`;

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Materi briefing */}
        <div className="bola-card bola-card-accent p-3.5 sm:p-4 print-shadow-none page-break-inside-avoid">
          <div>
            <h2 className="text-xs sm:text-sm font-extrabold text-[#0F1F3D]">
              Materi briefing
            </h2>
            <p className="text-[10.5px] text-slate-500 mt-0.5">
              Jumlah sesi per kategori
            </p>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {categoryRows.list.map((item) => {
              const pct =
                item.count === 0
                  ? 0
                  : Math.max(8, Math.round((item.count / categoryRows.maxCount) * 100));
              return (
                <div
                  key={item.category}
                  className="grid grid-cols-[112px_1fr_22px] sm:grid-cols-[124px_1fr_26px] items-center gap-2.5 text-[11px]"
                >
                  <span className="font-medium text-slate-600 truncate">
                    {item.category}
                  </span>
                  <div className="h-2 w-full rounded-full bg-[#EAF0F8] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#091836] via-[#1B49AC] to-[#3B82F6] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-right font-extrabold text-[#0F1F3D]">
                    {item.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Briefing terbaru */}
        <div className="bola-card bola-card-accent p-3.5 sm:p-4 print-shadow-none page-break-inside-avoid">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs sm:text-sm font-extrabold text-[#0F1F3D]">
                Briefing terbaru
              </h2>
              <p className="text-[10.5px] text-slate-500 mt-0.5">
                Urut dari yang paling baru · klik untuk detail lengkap
              </p>
            </div>
            {recentBriefings.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#EDF4FE] text-[#1D4ED8] text-[10px] font-bold">
                Top {recentBriefings.length}
              </span>
            )}
          </div>

          <div className="mt-2.5 divide-y divide-slate-100">
            {recentBriefings.length === 0 ? (
              <div className="py-5 text-center text-[11px] text-slate-400">
                Belum ada catatan briefing pada filter ini.
              </div>
            ) : (
              recentBriefings.map((item, idx) => {
                const { headline, snippet } = extractBriefingPreview(item.materi);
                const badgeNum = String(idx + 1).padStart(2, '0');
                const isLatest = idx === 0;
                return (
                  <div
                    key={item.id}
                    onClick={() => onPreviewBriefing(item)}
                    className="py-2.5 first:pt-1 last:pb-1 cursor-pointer group flex items-start gap-2.5"
                  >
                    <span
                      className={`w-6 h-6 rounded-lg shrink-0 mt-0.5 flex items-center justify-center text-[10px] font-extrabold ${
                        isLatest
                          ? 'bg-gradient-to-br from-[#102B63] to-[#2563EB] text-white shadow-sm'
                          : 'bg-[#E0ECFF] text-[#1D4ED8]'
                      }`}
                    >
                      {badgeNum}
                    </span>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="font-bold text-xs text-[#0F1F3D] group-hover:text-[#1D4ED8] transition truncate">
                            {headline}
                          </span>
                          {isLatest && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#1D4ED8] text-white text-[9px] font-bold uppercase tracking-wide">
                              Terbaru
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 text-[10px] font-semibold text-slate-400 group-hover:text-[#1D4ED8] whitespace-nowrap transition">
                          {item.dateKey} · Detail →
                        </span>
                      </div>

                      {snippet && (
                        <div className="mt-1 bg-[#F8FBFF] border border-[#E6EEF8] rounded-lg px-2.5 py-1.5">
                          <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                            {snippet}
                          </p>
                        </div>
                      )}

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                        <span className="px-2 py-0.5 rounded-full bg-[#E0ECFF] text-[#1D4ED8] font-semibold">
                          {item.kategori}
                        </span>
                        <span className="text-slate-500">
                          PIC: <strong className="text-slate-700">{item.pic}</strong>
                        </span>
                        {item.fotoUrl && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-sky-50 text-[#1D4ED8] border border-blue-200 text-[10px] font-semibold">
                            <ImageIcon className="w-2.5 h-2.5" />
                            Foto
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Daftar materi briefing */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-extrabold text-[#0F1F3D]">
              Daftar materi briefing
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#DCE9FE] text-[#1D4ED8] text-[10.5px] font-bold">
              {filteredTableLogs.length} materi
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
            idPrefix="briefing"
            pageSize={pageSize}
            onPageSizeChange={setPageSize}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari materi, kategori, atau PIC"
            onExportExcel={handleExportExcel}
            exportDisabled={filteredTableLogs.length === 0}
          />
        </div>

        <div className="bola-card overflow-hidden print-shadow-none">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="bola-table-head text-[10.5px] font-bold">
                <tr>
                  <th className="py-2 px-3.5 w-32">Tanggal</th>
                  <th className="py-2 px-3.5">Materi briefing</th>
                  <th className="py-2 px-3.5 w-36">Kategori</th>
                  <th className="py-2 px-3.5 w-48">PIC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11.5px]">
                {pagination.visibleItems.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-7 text-center text-slate-400">
                      Tidak ada materi briefing yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  pagination.visibleItems.map((item) => {
                    const { headline, snippet } = extractBriefingPreview(item.materi);
                    return (
                      <tr
                        key={item.id}
                        onClick={() => onPreviewBriefing(item)}
                        className="hover:bg-[#F5F9FF] cursor-pointer transition"
                      >
                        <td className="py-2 px-3.5 whitespace-nowrap align-top">
                          <div className="font-bold text-[#0F1F3D]">
                            {item.fullDate}
                          </div>
                          <div className="text-[10.5px] text-slate-500">
                            {formatDayNameId(item.dateObj)}
                          </div>
                        </td>
                        <td className="py-2 px-3.5 align-top">
                          <div className="font-bold text-[#0F1F3D] leading-snug">
                            {headline}
                          </div>
                          {snippet && (
                            <div className="mt-0.5 text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                              {snippet}
                            </div>
                          )}
                          {item.fotoUrl && (
                            <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EDF4FE] text-[#1D4ED8] text-[10px] font-semibold">
                              <ImageIcon className="w-2.5 h-2.5" />
                              Lampiran foto
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3.5 whitespace-nowrap align-top">
                          <span className="inline-flex px-2 py-0.5 rounded-full bg-[#E0ECFF] text-[#1D4ED8] text-[10.5px] font-semibold">
                            {item.kategori}
                          </span>
                        </td>
                        <td className="py-2 px-3.5 align-top">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-700">
                              {item.pic}
                            </span>
                            <div className="inline-flex items-center gap-0.5 no-print">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPreviewBriefing(item);
                                }}
                                title="Lihat detail & foto briefing"
                                className="p-1 rounded-full text-slate-400 hover:text-[#1D4ED8] hover:bg-[#E0ECFF] transition"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEditBriefing(item);
                                  }}
                                  title="Edit materi briefing"
                                  className="p-1 rounded-full text-slate-400 hover:text-[#1D4ED8] hover:bg-[#E0ECFF] transition"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteBriefing(item);
                                  }}
                                  title="Hapus materi briefing"
                                  className="p-1 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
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
      </div>
    </section>
  );
}
