import { ChevronLeft, ChevronRight, FileSpreadsheet, Search, X } from 'lucide-react';

export type PageSizeOption = 5 | 10 | 25 | 50 | 'ALL';

export function paginateItems<T>(
  items: T[],
  pageSize: PageSizeOption,
  currentPage: number
): {
  visibleItems: T[];
  totalItems: number;
  totalPages: number;
  safePage: number;
  startIndex: number;
  endIndex: number;
} {
  const totalItems = items.length;
  if (pageSize === 'ALL' || totalItems === 0) {
    return {
      visibleItems: items,
      totalItems,
      totalPages: 1,
      safePage: 1,
      startIndex: totalItems === 0 ? 0 : 1,
      endIndex: totalItems,
    };
  }

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startZero = (safePage - 1) * pageSize;
  const visibleItems = items.slice(startZero, startZero + pageSize);

  return {
    visibleItems,
    totalItems,
    totalPages,
    safePage,
    startIndex: startZero + 1,
    endIndex: Math.min(totalItems, startZero + pageSize),
  };
}

interface TableToolbarProps {
  idPrefix: string;
  pageSize: PageSizeOption;
  onPageSizeChange: (next: PageSizeOption) => void;
  searchQuery: string;
  onSearchChange: (next: string) => void;
  searchPlaceholder: string;
  onExportExcel: () => void;
  exportDisabled?: boolean;
}

export function TableToolbar({
  idPrefix,
  pageSize,
  onPageSizeChange,
  searchQuery,
  onSearchChange,
  searchPlaceholder,
  onExportExcel,
  exportDisabled = false,
}: TableToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 no-print">
      {/* View count selector */}
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#D5E1F2] text-[11px]">
        <label
          htmlFor={`${idPrefix}PageSize`}
          className="font-semibold text-slate-500"
        >
          Tampil
        </label>
        <select
          id={`${idPrefix}PageSize`}
          name={`${idPrefix}PageSize`}
          value={String(pageSize)}
          onChange={(e) => {
            const v = e.target.value;
            onPageSizeChange(v === 'ALL' ? 'ALL' : (Number(v) as PageSizeOption));
          }}
          className="bg-transparent font-bold text-[#0F1F3D] focus:outline-none cursor-pointer"
        >
          <option value="5">5</option>
          <option value="10">10</option>
          <option value="25">25</option>
          <option value="50">50</option>
          <option value="ALL">Semua</option>
        </select>
      </div>

      {/* Download Excel (.xlsx) */}
      <button
        type="button"
        onClick={onExportExcel}
        disabled={exportDisabled}
        title="Unduh data tabel ini sebagai file Excel (.xlsx)"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EDF4FE] hover:bg-[#DCE9FE] disabled:opacity-50 border border-[#BFD4F2] text-[11px] font-bold text-[#1D4ED8] transition"
      >
        <FileSpreadsheet className="w-3.5 h-3.5" />
        <span>Excel</span>
      </button>

      {/* Compact search pill */}
      <div className="relative w-full sm:w-56">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          id={`${idPrefix}SearchInput`}
          name={`${idPrefix}SearchInput`}
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full pl-8 pr-7 py-1.5 rounded-full bg-white border border-[#D5E1F2] text-[11px] text-[#0F1F3D] placeholder-slate-400 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Hapus pencarian"
            onClick={() => onSearchChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
}

interface TablePaginationFooterProps {
  summaryText: string;
  safePage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function TablePaginationFooter({
  summaryText,
  safePage,
  totalPages,
  onPageChange,
}: TablePaginationFooterProps) {
  return (
    <div className="bg-[#EDF4FE] px-4 py-2 text-[11px] font-bold text-[#0F1F3D] border-t border-[#DCE6F5] flex flex-wrap items-center justify-between gap-2">
      <span>{summaryText}</span>

      {totalPages > 1 && (
        <div className="inline-flex items-center gap-1 no-print">
          <button
            type="button"
            aria-label="Halaman sebelumnya"
            onClick={() => onPageChange(safePage - 1)}
            disabled={safePage <= 1}
            className="p-1 rounded-full bg-white border border-[#D5E1F2] text-[#0F1F3D] hover:bg-[#DCE9FE] disabled:opacity-40 transition"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 text-[11px] font-bold text-[#1D4ED8]">
            Hal {safePage} / {totalPages}
          </span>
          <button
            type="button"
            aria-label="Halaman berikutnya"
            onClick={() => onPageChange(safePage + 1)}
            disabled={safePage >= totalPages}
            className="p-1 rounded-full bg-white border border-[#D5E1F2] text-[#0F1F3D] hover:bg-[#DCE9FE] disabled:opacity-40 transition"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
