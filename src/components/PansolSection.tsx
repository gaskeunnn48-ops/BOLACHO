import { useEffect, useMemo, useState } from 'react';
import {
  Clock3,
  Download,
  Eye,
  FileText,
  Pencil,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import { useToast } from '../context/ToastContext';
import type { PansolRecord } from '../types/dashboard';
import { filterDatasetByPeriod } from '../utils/analytics';
import { formatDateKey, formatDayNameId, parseFlexibleDate } from '../utils/dates';
import { downloadXlsx } from '../utils/excelExport';
import { sanitizeSafeUrl } from '../utils/security';
import {
  type PageSizeOption,
  paginateItems,
  TablePaginationFooter,
  TableToolbar,
} from './TableControls';

interface PansolSectionProps {
  onPreviewPansol: (record: PansolRecord) => void;
  onEditPansol: (record: PansolRecord) => void;
  onDeletePansol: (record: PansolRecord) => void;
}

export function getPansolDownloadUrl(pdfUrl: string): string {
  if (!pdfUrl) return '';
  const m1 = pdfUrl.match(/\/file\/d\/([^/]+)/);
  if (m1) return sanitizeSafeUrl(`https://drive.google.com/uc?export=download&id=${m1[1]}`);
  const m2 = pdfUrl.match(/[?&]id=([^&]+)/);
  if (m2) return sanitizeSafeUrl(`https://drive.google.com/uc?export=download&id=${m2[1]}`);
  return sanitizeSafeUrl(pdfUrl);
}

export function PansolSection({
  onPreviewPansol,
  onEditPansol,
  onDeletePansol,
}: PansolSectionProps) {
  const { canEdit, canDelete } = useAuth();
  const showActions = canEdit || canDelete;
  const { dataset, selectedPeriod, selectedDate, setSelectedDate } =
    useDashboard();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedPeriod, selectedDate, searchQuery, pageSize]);

  const periodPansol = useMemo(() => {
    const byPeriod = filterDatasetByPeriod(dataset, selectedPeriod).pansol || [];
    if (!selectedDate) return byPeriod;
    return byPeriod.filter((p) => p.isoDate === selectedDate);
  }, [dataset, selectedPeriod, selectedDate]);

  const creatorBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    periodPansol.forEach((p) => {
      counts.set(p.creator, (counts.get(p.creator) ?? 0) + 1);
    });
    const list = Array.from(counts.entries())
      .map(([creator, count]) => ({ creator, count }))
      .sort((a, b) => b.count - a.count);
    const maxCount = Math.max(1, ...list.map((c) => c.count));
    return { list, maxCount };
  }, [periodPansol]);

  const recentPansol = useMemo(
    () =>
      [...periodPansol]
        .sort((a, b) =>
          `${b.isoDate} ${b.jamUpload}`.localeCompare(`${a.isoDate} ${a.jamUpload}`)
        )
        .slice(0, 4),
    [periodPansol]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...periodPansol]
      .filter((p) => {
        if (!q) return true;
        return (
          p.judul.toLowerCase().includes(q) ||
          p.creator.toLowerCase().includes(q) ||
          p.pdfFileName.toLowerCase().includes(q) ||
          p.fullDate.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        `${b.isoDate} ${b.jamUpload}`.localeCompare(`${a.isoDate} ${a.jamUpload}`)
      );
  }, [periodPansol, searchQuery]);

  const pagination = useMemo(
    () => paginateItems(filteredRows, pageSize, currentPage),
    [filteredRows, pageSize, currentPage]
  );

  const handleExportExcel = () => {
    if (filteredRows.length === 0) return;
    const scopeTag = selectedDate || selectedPeriod || 'ALL';
    downloadXlsx(
      `BOLA_Pansol_${scopeTag}.xlsx`,
      'Pansol CHO Fixed',
      ['Tgl Upload', 'Hari', 'Jam Upload', 'Creator', 'Judul Pansol', 'Nama File PDF', 'URL PDF'],
      filteredRows.map((item) => [
        item.fullDate,
        formatDayNameId(item.dateObj),
        item.jamUpload,
        item.creator,
        item.judul,
        item.pdfFileName,
        item.pdfUrl,
      ])
    );
    showToast(`File Excel Pansol (${filteredRows.length} baris) diunduh.`, 'success');
  };

  const activeDateObj = selectedDate ? parseFlexibleDate(selectedDate) : null;

  const footerSummary =
    pagination.totalItems === 0
      ? 'Total 0 dokumen Pansol'
      : pageSize === 'ALL' || pagination.totalPages <= 1
      ? `Total ${pagination.totalItems} dokumen Pansol`
      : `Menampilkan ${pagination.startIndex}–${pagination.endIndex} dari ${pagination.totalItems} dokumen Pansol`;

  return (
    <section className="space-y-4">
      {/* Top Pansol Analytics + Latest Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <div className="bola-card bola-card-accent p-3.5 sm:p-4 print-shadow-none page-break-inside-avoid">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs sm:text-sm font-extrabold text-[#0F1F3D]">
                Distribusi Creator Pansol
              </h2>
              <p className="text-[10.5px] text-slate-500 mt-0.5">
                Jumlah dokumen PDF yang diunggah per creator
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E0ECFF] text-[#1D4ED8] text-[10.5px] font-bold">
              <UserCheck className="w-3 h-3" />
              {creatorBreakdown.list.length} Creator
            </span>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {creatorBreakdown.list.length === 0 ? (
              <div className="py-6 text-center text-[11px] text-slate-400">
                Belum ada dokumen Pansol yang diunggah pada filter ini.
              </div>
            ) : (
              creatorBreakdown.list.slice(0, 6).map((item) => {
                const pct = Math.max(
                  10,
                  Math.round((item.count / creatorBreakdown.maxCount) * 100)
                );
                return (
                  <div
                    key={item.creator}
                    className="grid grid-cols-[120px_1fr_28px] items-center gap-2.5 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => setSearchQuery(item.creator)}
                      className="font-semibold text-left text-slate-700 hover:text-[#1D4ED8] truncate"
                    >
                      {item.creator}
                    </button>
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
              })
            )}
          </div>
        </div>

        <div className="bola-card bola-card-accent p-3.5 sm:p-4 print-shadow-none page-break-inside-avoid">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs sm:text-sm font-extrabold text-[#0F1F3D]">
                Pansol terbaru
              </h2>
              <p className="text-[10.5px] text-slate-500 mt-0.5">
                Klik untuk pratinjau langsung dokumen PDF
              </p>
            </div>
            {recentPansol.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#EDF4FE] text-[#1D4ED8] text-[10px] font-bold">
                Top {recentPansol.length}
              </span>
            )}
          </div>

          <div className="mt-2.5 divide-y divide-slate-100">
            {recentPansol.length === 0 ? (
              <div className="py-6 text-center text-[11px] text-slate-400">
                Klik tombol <strong>+ Input data</strong> untuk mengunggah PDF Pansol.
              </div>
            ) : (
              recentPansol.map((item, idx) => {
                const badgeNum = String(idx + 1).padStart(2, '0');
                const isLatest = idx === 0;
                return (
                  <div
                    key={item.id}
                    onClick={() => onPreviewPansol(item)}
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
                          <span className="font-bold text-xs text-[#0F1F3D] group-hover:text-[#1D4ED8] truncate transition">
                            {item.judul}
                          </span>
                          {isLatest && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#1D4ED8] text-white text-[9px] font-bold uppercase tracking-wide">
                              Terbaru
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 text-[10px] font-semibold text-slate-400 group-hover:text-[#1D4ED8] whitespace-nowrap transition">
                          {item.dateKey} · {item.jamUpload} →
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E0ECFF] text-[#1D4ED8] font-semibold">
                          <FileText className="w-2.5 h-2.5" />
                          {item.pdfFileName}
                        </span>
                        <span className="text-slate-500">
                          Creator: <strong className="text-slate-700">{item.creator}</strong>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Pansol Table */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-extrabold text-[#0F1F3D]">
              Daftar dokumen Pansol
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#DCE9FE] text-[#1D4ED8] text-[10.5px] font-bold">
              {filteredRows.length} dokumen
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
            idPrefix="pansol"
            pageSize={pageSize}
            onPageSizeChange={setPageSize}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari judul Pansol, creator, atau file PDF"
            onExportExcel={handleExportExcel}
            exportDisabled={filteredRows.length === 0}
          />
        </div>

        <div className="bola-card overflow-hidden print-shadow-none">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="bola-table-head text-[10.5px] font-bold">
                <tr>
                  <th className="py-2 px-3.5 w-36">Tgl &amp; Jam Upload</th>
                  <th className="py-2 px-3.5">Judul Pansol</th>
                  <th className="py-2 px-3.5 w-44">Creator</th>
                  <th className="py-2 px-3.5 w-52">Dokumen PDF</th>
                  {showActions && (
                    <th className="py-2 px-3.5 text-right w-20 no-print">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11.5px]">
                {pagination.visibleItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={showActions ? 5 : 4}
                      className="py-7 text-center text-slate-400"
                    >
                      Belum ada dokumen Pansol pada filter ini.
                    </td>
                  </tr>
                ) : (
                  pagination.visibleItems.map((item) => {
                    const dlUrl = getPansolDownloadUrl(item.pdfUrl);
                    return (
                      <tr
                        key={item.id}
                        onClick={() => onPreviewPansol(item)}
                        className="hover:bg-[#F5F9FF] cursor-pointer transition"
                      >
                        <td className="py-2 px-3.5 whitespace-nowrap align-top">
                          <div className="font-bold text-[#0F1F3D]">
                            {item.fullDate}
                          </div>
                          <div className="inline-flex items-center gap-1 text-[10.5px] text-slate-500">
                            <Clock3 className="w-2.5 h-2.5 text-[#1D4ED8]" />
                            {item.jamUpload} WIB
                          </div>
                        </td>
                        <td className="py-2 px-3.5 align-top">
                          <div className="font-bold text-[#0F1F3D] leading-snug">
                            {item.judul}
                          </div>
                        </td>
                        <td className="py-2 px-3.5 whitespace-nowrap align-top">
                          <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#E0ECFF] text-[#1D4ED8] text-[10.5px] font-bold">
                            {item.creator}
                          </span>
                        </td>
                        <td className="py-2 px-3.5 align-top">
                          <div
                            className="flex items-center gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => onPreviewPansol(item)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF4FE] hover:bg-[#DCE9FE] border border-[#BFD4F2] hover:border-[#60A5FA] text-[#1D4ED8] text-[10.5px] font-bold transition max-w-[190px]"
                              title={`Klik untuk preview PDF: ${item.pdfFileName}`}
                            >
                              <Eye className="w-3 h-3 shrink-0" />
                              <span className="truncate">{item.pdfFileName}</span>
                            </button>
                            {dlUrl && (
                              <a
                                href={dlUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={item.pdfFileName}
                                title="Unduh PDF"
                                className="p-1.5 rounded-full text-slate-500 hover:text-[#1D4ED8] hover:bg-[#E0ECFF] transition no-print"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        </td>
                        {showActions && (
                          <td className="py-2 px-3.5 text-right whitespace-nowrap align-top no-print">
                            <div
                              className="inline-flex items-center justify-end gap-0.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => onEditPansol(item)}
                                  title={`Edit Pansol ${item.judul}`}
                                  className="p-1 rounded-full text-slate-400 hover:text-[#1D4ED8] hover:bg-[#E0ECFF] transition"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => onDeletePansol(item)}
                                  title={`Hapus Pansol ${item.judul}`}
                                  className="p-1 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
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
      </div>
    </section>
  );
}
