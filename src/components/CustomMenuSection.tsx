import { useEffect, useMemo, useState } from 'react';
import {
  Clock3,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import { useToast } from '../context/ToastContext';
import type { CustomMenuDef, CustomRecord } from '../types/dashboard';
import { filterDatasetByPeriod } from '../utils/analytics';
import {
  buildCustomMenuExcelData,
  getCustomMenuIcon,
  getDriveFileDownloadUrl,
} from '../utils/customMenus';
import { formatDateKey, parseFlexibleDate } from '../utils/dates';
import { downloadXlsx } from '../utils/excelExport';
import type { CustomFilePreviewTarget } from './modals/CustomFilePreviewModal';
import {
  type PageSizeOption,
  paginateItems,
  TablePaginationFooter,
  TableToolbar,
} from './TableControls';

interface CustomMenuSectionProps {
  menu: CustomMenuDef;
  onPreviewFile: (target: CustomFilePreviewTarget) => void;
  onEditRecord: (menu: CustomMenuDef, record: CustomRecord) => void;
  onDeleteRecord: (menu: CustomMenuDef, record: CustomRecord) => void;
}

export function CustomMenuSection({
  menu,
  onPreviewFile,
  onEditRecord,
  onDeleteRecord,
}: CustomMenuSectionProps) {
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
  }, [menu.id, selectedPeriod, selectedDate, searchQuery, pageSize]);

  const periodRecords = useMemo(() => {
    const filtered = filterDatasetByPeriod(dataset, selectedPeriod);
    const list = (filtered.customRecords || {})[menu.id] || [];
    if (!selectedDate) return list;
    return list.filter((r) => r.isoDate === selectedDate);
  }, [dataset, menu.id, selectedPeriod, selectedDate]);

  // Distribution field: first select field, or first short text field, or fallback to date
  const breakdownField = useMemo(
    () =>
      menu.fields.find((f) => f.type === 'select') ||
      menu.fields.find((f) => f.type === 'text') ||
      null,
    [menu.fields]
  );

  const distributionBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    periodRecords.forEach((rec) => {
      const label = breakdownField
        ? (rec.values[breakdownField.key] || '-').trim() || '-'
        : rec.dateKey;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    });
    const list = Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    const maxCount = Math.max(1, ...list.map((c) => c.count));
    return { list, maxCount };
  }, [periodRecords, breakdownField]);

  const sortedRecords = useMemo(
    () =>
      [...periodRecords].sort((a, b) => {
        const cmpDate = b.isoDate.localeCompare(a.isoDate);
        if (cmpDate !== 0) return cmpDate;
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      }),
    [periodRecords]
  );

  const recentRecords = useMemo(
    () => sortedRecords.slice(0, 4),
    [sortedRecords]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedRecords;
    return sortedRecords.filter((rec) => {
      if (rec.fullDate.toLowerCase().includes(q)) return true;
      return menu.fields.some((f) =>
        String(rec.values[f.key] || '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [sortedRecords, searchQuery, menu.fields]);

  const pagination = useMemo(
    () => paginateItems(filteredRows, pageSize, currentPage),
    [filteredRows, pageSize, currentPage]
  );

  const primaryTextField = useMemo(
    () =>
      menu.fields.find(
        (f) => f.type !== 'pdf' && f.type !== 'image' && f.type !== 'auto_time'
      ) || menu.fields[0],
    [menu.fields]
  );

  const firstFileField = useMemo(
    () => menu.fields.find((f) => f.type === 'pdf' || f.type === 'image') || null,
    [menu.fields]
  );

  const handleExportExcel = () => {
    if (filteredRows.length === 0) return;
    const scopeTag = selectedDate || selectedPeriod || 'ALL';
    const { headers, rows } = buildCustomMenuExcelData(menu, filteredRows);
    const safePrefix = menu.sheetName.replace(/\s+/g, '_');
    downloadXlsx(
      `BOLA_${safePrefix}_${scopeTag}.xlsx`,
      menu.sheetName,
      headers,
      rows
    );
    showToast(
      `File Excel ${menu.name} (${filteredRows.length} baris) diunduh.`,
      'success'
    );
  };

  const activeDateObj = selectedDate ? parseFlexibleDate(selectedDate) : null;
  const MenuIcon = getCustomMenuIcon(menu.icon);

  const footerSummary =
    pagination.totalItems === 0
      ? `Total 0 ${menu.unitLabel} ${menu.name}`
      : pageSize === 'ALL' || pagination.totalPages <= 1
      ? `Total ${pagination.totalItems} ${menu.unitLabel} ${menu.name}`
      : `Menampilkan ${pagination.startIndex}–${pagination.endIndex} dari ${pagination.totalItems} ${menu.unitLabel}`;

  return (
    <section className="space-y-4">
      {/* Top Analytics + Latest Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <div className="bola-card bola-card-accent p-3.5 sm:p-4 print-shadow-none page-break-inside-avoid">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs sm:text-sm font-extrabold text-[#0F1F3D]">
                {breakdownField
                  ? `Distribusi ${breakdownField.label}`
                  : `Ringkasan ${menu.name}`}
              </h2>
              <p className="text-[10.5px] text-slate-500 mt-0.5">
                {menu.description ||
                  `Rekap ${menu.unitLabel} berdasarkan ${
                    breakdownField ? breakdownField.label.toLowerCase() : 'tanggal'
                  }`}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E0ECFF] text-[#1D4ED8] text-[10.5px] font-bold">
              <MenuIcon className="w-3 h-3" />
              {periodRecords.length} {menu.unitLabel}
            </span>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {distributionBreakdown.list.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Belum ada data {menu.name} pada periode ini.
              </div>
            ) : (
              distributionBreakdown.list.map((item) => {
                const pct = Math.round(
                  (item.count / distributionBreakdown.maxCount) * 100
                );
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0F1F3D] truncate pr-2">
                        {item.label}
                      </span>
                      <span className="font-extrabold text-[#1D4ED8] shrink-0">
                        {item.count} {menu.unitLabel}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EDF4FE] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#60A5FA]"
                        style={{ width: `${Math.max(8, pct)}%` }}
                      />
                    </div>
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
                {menu.name} Terbaru
              </h2>
              <p className="text-[10.5px] text-slate-500 mt-0.5">
                Entri terbaru — klik lampiran bila tersedia untuk pratinjau
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E0ECFF] text-[#1D4ED8] text-[10.5px] font-bold">
              <MenuIcon className="w-3 h-3" />
              {recentRecords.length} terbaru
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {recentRecords.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Belum ada entri {menu.name} untuk ditampilkan.
              </div>
            ) : (
              recentRecords.map((rec, idx) => {
                const headline = primaryTextField
                  ? rec.values[primaryTextField.key] || rec.fullDate
                  : rec.fullDate;
                const fileUrl = firstFileField
                  ? rec.values[firstFileField.key] || ''
                  : '';
                return (
                  <div
                    key={rec.id}
                    className="p-2.5 rounded-2xl bg-[#F8FBFF] border border-[#DCE6F5] flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-[#1D4ED8] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#0F1F3D] truncate">
                          {headline}
                        </div>
                        <div className="text-[10.5px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <Clock3 className="w-3 h-3 text-[#2563EB]" />
                          <span>{rec.fullDate}</span>
                          {rec.createdBy && (
                            <>
                              <span>•</span>
                              <span className="font-semibold text-[#1D4ED8]">
                                {rec.createdBy}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {firstFileField && fileUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewFile({
                            menuName: menu.name,
                            fieldLabel: firstFileField.label,
                            fieldType:
                              firstFileField.type === 'image' ? 'image' : 'pdf',
                            url: fileUrl,
                            dateLabel: rec.fullDate,
                            subtitle: headline,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E0ECFF] hover:bg-[#1D4ED8] text-[#1D4ED8] hover:text-white text-[10.5px] font-bold transition shrink-0"
                      >
                        <Eye className="w-3 h-3" />
                        Preview
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Table Section */}
      <div className="bola-card p-3.5 sm:p-4 print-shadow-none">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xs sm:text-sm font-extrabold text-[#0F1F3D]">
              Daftar {menu.name}
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#E0ECFF] text-[#1D4ED8] text-[10.5px] font-bold">
              {filteredRows.length} {menu.unitLabel}
            </span>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E0ECFF] hover:bg-[#DCE9FE] text-[#1D4ED8] text-[10.5px] font-bold transition"
              >
                <span>
                  Tgl:{' '}
                  {activeDateObj ? formatDateKey(activeDateObj) : selectedDate}
                </span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <TableToolbar
            idPrefix={`custom-${menu.id}`}
            pageSize={pageSize}
            onPageSizeChange={setPageSize}
            onExportExcel={handleExportExcel}
            exportDisabled={filteredRows.length === 0}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder={`Cari data ${menu.name.toLowerCase()}...`}
          />
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#DCE6F5]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bola-table-head text-[10.5px] font-bold">
                <th className="py-2.5 px-3 whitespace-nowrap">Tanggal</th>
                {menu.fields.map((f) => (
                  <th key={f.key} className="py-2.5 px-3 whitespace-nowrap">
                    {f.label}
                  </th>
                ))}
                {showActions && (
                  <th className="py-2.5 px-3 text-right no-print whitespace-nowrap">
                    Aksi
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3FA] text-xs">
              {pagination.visibleItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={menu.fields.length + (showActions ? 2 : 1)}
                    className="py-8 text-center text-slate-400"
                  >
                    Tidak ada data {menu.name} yang cocok dengan filter ini.
                  </td>
                </tr>
              ) : (
                pagination.visibleItems.map((rec) => (
                  <tr
                    key={rec.id}
                    className="hover:bg-[#F5F9FF] transition-colors"
                  >
                    <td className="py-2.5 px-3 font-bold text-[#0F1F3D] whitespace-nowrap align-top">
                      {rec.fullDate}
                    </td>
                    {menu.fields.map((f) => {
                      const val = rec.values[f.key] || '';
                      if (f.type === 'pdf' || f.type === 'image') {
                        return (
                          <td key={f.key} className="py-2.5 px-3 align-top">
                            {val ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onPreviewFile({
                                      menuName: menu.name,
                                      fieldLabel: f.label,
                                      fieldType:
                                        f.type === 'image' ? 'image' : 'pdf',
                                      url: val,
                                      dateLabel: rec.fullDate,
                                      subtitle: primaryTextField
                                        ? rec.values[primaryTextField.key] || ''
                                        : '',
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EDF4FE] hover:bg-[#1D4ED8] text-[#1D4ED8] hover:text-white text-[11px] font-bold transition"
                                >
                                  {f.type === 'image' ? (
                                    <ImageIcon className="w-3 h-3 shrink-0" />
                                  ) : (
                                    <FileText className="w-3 h-3 shrink-0" />
                                  )}
                                  <span>
                                    {f.type === 'image'
                                      ? 'Lihat Foto'
                                      : 'Lihat PDF'}
                                  </span>
                                </button>
                                <a
                                  href={getDriveFileDownloadUrl(val)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                  title="Download file"
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-[#1D4ED8] hover:bg-[#EDF4FE] transition"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                —
                              </span>
                            )}
                          </td>
                        );
                      }

                      if (f.type === 'select') {
                        return (
                          <td key={f.key} className="py-2.5 px-3 align-top">
                            {val ? (
                              <span className="inline-block px-2 py-0.5 rounded-full bg-[#E0ECFF] text-[#1D4ED8] text-[10.5px] font-bold whitespace-nowrap">
                                {val}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        );
                      }

                      if (f.type === 'auto_time' || f.type === 'time') {
                        return (
                          <td
                            key={f.key}
                            className="py-2.5 px-3 text-slate-600 font-semibold whitespace-nowrap align-top"
                          >
                            {val ? `${val} WIB` : '—'}
                          </td>
                        );
                      }

                      return (
                        <td
                          key={f.key}
                          className="py-2.5 px-3 text-slate-700 align-top max-w-md whitespace-pre-line"
                        >
                          {val || <span className="text-slate-400">—</span>}
                        </td>
                      );
                    })}

                    {showActions && (
                      <td className="py-2.5 px-3 text-right no-print whitespace-nowrap align-top">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onEditRecord(menu, rec)}
                              title="Edit baris ini"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#1D4ED8] hover:bg-[#EDF4FE] transition"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteRecord(menu, rec)}
                              title="Hapus baris ini"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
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
    </section>
  );
}
