import {
  Bookmark,
  CheckSquare,
  ClipboardList,
  FileSpreadsheet,
  FolderKanban,
  Layers,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type {
  CustomFieldType,
  CustomMenuColorKey,
  CustomMenuDef,
  CustomMenuIconKey,
  CustomRecord,
  DashboardTab,
} from '../types/dashboard';
import { formatDayNameId } from './dates';
import type { ExcelCellValue } from './excelExport';
import { sanitizeEmbedPdfUrl, sanitizeSafeUrl } from './security';

export const RESERVED_SHEET_NAMES = [
  'overtime',
  'briefing',
  'gangguan sistem',
  'pansol',
  'all data',
  'overtime mobile',
  'briefing mobile',
  'gangguan sistem mobile',
  'pansol mobile',
  'all data mobile',
] as const;

export const CUSTOM_FIELD_TYPE_LABELS: Record<CustomFieldType, string> = {
  text: 'Teks Singkat',
  textarea: 'Teks Panjang / Catatan',
  number: 'Angka',
  select: 'Pilihan Dropdown',
  time: 'Jam Manual (HH:mm)',
  auto_time: 'Jam Submit Otomatis (Terkunci)',
  pdf: 'Upload Dokumen PDF',
  image: 'Upload Foto / Gambar',
};

export const CUSTOM_MENU_COLOR_STYLES: Record<
  CustomMenuColorKey,
  { label: string; gradient: string; swatch: string }
> = {
  royal: {
    label: 'Royal Blue',
    gradient: 'linear-gradient(135deg, #102B63 0%, #1F51B5 55%, #2D6CE6 100%)',
    swatch: '#1F51B5',
  },
  navy: {
    label: 'Navy BOLA',
    gradient: 'linear-gradient(135deg, #091836 0%, #112A5C 55%, #1D3E82 100%)',
    swatch: '#112A5C',
  },
  sky: {
    label: 'Sky Cerulean',
    gradient: 'linear-gradient(135deg, #15457A 0%, #2464A8 55%, #3787CE 100%)',
    swatch: '#2464A8',
  },
  indigo: {
    label: 'Indigo Vivid',
    gradient: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 55%, #3B82F6 100%)',
    swatch: '#2563EB',
  },
  teal: {
    label: 'Teal Ocean',
    gradient: 'linear-gradient(135deg, #0F4C5C 0%, #0E7490 55%, #06B6D4 100%)',
    swatch: '#0E7490',
  },
};

export const CUSTOM_MENU_ICON_OPTIONS: Array<{
  key: CustomMenuIconKey;
  label: string;
  Icon: LucideIcon;
}> = [
  { key: 'folder', label: 'Folder', Icon: FolderKanban },
  { key: 'clipboard', label: 'Checklist', Icon: ClipboardList },
  { key: 'file', label: 'Dokumen', Icon: FileSpreadsheet },
  { key: 'check', label: 'Tugas', Icon: CheckSquare },
  { key: 'wrench', label: 'Teknis', Icon: Wrench },
  { key: 'users', label: 'Tim', Icon: Users },
  { key: 'bookmark', label: 'Catatan', Icon: Bookmark },
  { key: 'layers', label: 'Modul', Icon: Layers },
];

export function getCustomMenuIcon(key: CustomMenuIconKey): LucideIcon {
  return (
    CUSTOM_MENU_ICON_OPTIONS.find((item) => item.key === key)?.Icon ??
    FolderKanban
  );
}

export function slugifyMenuKey(raw: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 40) || `item_${Date.now().toString(36)}`;
}

export function sanitizeCustomSheetName(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[:\\/?*\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);

  if (!cleaned) return 'Menu Custom';
  const lower = cleaned.toLowerCase();
  if ((RESERVED_SHEET_NAMES as readonly string[]).includes(lower)) {
    return `${cleaned.slice(0, 41)} (Custom)`;
  }
  return cleaned;
}

export function isCustomTab(tab: DashboardTab): tab is `custom:${string}` {
  return tab.startsWith('custom:');
}

export function getCustomMenuIdFromTab(tab: DashboardTab): string {
  return isCustomTab(tab) ? tab.slice('custom:'.length) : '';
}

export function validateCustomMenuDraft(
  draft: CustomMenuDef,
  existingMenus: CustomMenuDef[],
  editingId?: string
): { valid: boolean; error?: string; normalized?: CustomMenuDef } {
  const name = draft.name.trim();
  if (!name) {
    return { valid: false, error: 'Nama menu wajib diisi.' };
  }

  const sheetName = sanitizeCustomSheetName(draft.sheetName || name);
  const sheetLower = sheetName.toLowerCase();
  if ((RESERVED_SHEET_NAMES as readonly string[]).includes(sheetLower)) {
    return {
      valid: false,
      error: `Nama tab Google Sheet "${sheetName}" bentrok dengan tab bawaan sistem.`,
    };
  }

  const id = (editingId || draft.id || slugifyMenuKey(name)).trim();
  if (!id) {
    return { valid: false, error: 'ID menu tidak valid.' };
  }

  const duplicateMenu = existingMenus.find(
    (m) =>
      m.id !== editingId &&
      (m.id.toLowerCase() === id.toLowerCase() ||
        m.name.trim().toLowerCase() === name.toLowerCase() ||
        m.sheetName.trim().toLowerCase() === sheetLower)
  );
  if (duplicateMenu) {
    return {
      valid: false,
      error: `Nama menu atau tab Sheet sudah dipakai oleh "${duplicateMenu.name}".`,
    };
  }

  if (!Array.isArray(draft.fields) || draft.fields.length === 0) {
    return { valid: false, error: 'Tambahkan minimal 1 kolom input untuk menu ini.' };
  }

  const seenKeys = new Set<string>();
  const seenLabels = new Set<string>();
  const normalizedFields = [];

  for (let i = 0; i < draft.fields.length; i++) {
    const f = draft.fields[i];
    const label = String(f.label || '').trim();
    if (!label) {
      return {
        valid: false,
        error: `Label kolom ke-${i + 1} wajib diisi.`,
      };
    }
    const labelLower = label.toLowerCase();
    if (seenLabels.has(labelLower)) {
      return {
        valid: false,
        error: `Terdapat nama kolom duplikat: "${label}".`,
      };
    }
    seenLabels.add(labelLower);

    let key = String(f.key || '').trim() || slugifyMenuKey(label);
    if (seenKeys.has(key)) {
      key = `${key}_${i + 1}`;
    }
    seenKeys.add(key);

    const options =
      f.type === 'select'
        ? (f.options || []).map((o) => o.trim()).filter(Boolean)
        : undefined;

    if (f.type === 'select' && (!options || options.length === 0)) {
      return {
        valid: false,
        error: `Kolom pilihan dropdown "${label}" harus memiliki minimal 1 opsi.`,
      };
    }

    normalizedFields.push({
      key,
      label,
      type: f.type,
      required: Boolean(f.required),
      options,
      placeholder: f.placeholder?.trim() || undefined,
      colIndex: f.colIndex,
    });
  }

  return {
    valid: true,
    normalized: {
      ...draft,
      id,
      name,
      sheetName,
      description: draft.description?.trim() || '',
      unitLabel: draft.unitLabel?.trim() || 'data',
      fields: normalizedFields,
    },
  };
}

export function extractGoogleDriveFileId(url: string): string {
  if (!url) return '';
  const m1 = url.match(/\/file\/d\/([^/]+)/);
  if (m1) return m1[1];
  const m2 = url.match(/[?&]id=([^&]+)/);
  if (m2) return m2[1];
  return '';
}

export function getDriveFilePreviewUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('data:')) return sanitizeSafeUrl(url);
  const id = extractGoogleDriveFileId(url);
  if (id) {
    return sanitizeEmbedPdfUrl(`https://drive.google.com/file/d/${id}/preview`);
  }
  return sanitizeEmbedPdfUrl(url);
}

export function getDriveFileDownloadUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('data:')) return sanitizeSafeUrl(url);
  const id = extractGoogleDriveFileId(url);
  if (id) {
    return sanitizeSafeUrl(`https://drive.google.com/uc?export=download&id=${id}`);
  }
  return sanitizeSafeUrl(url);
}

export function getDriveImageDisplayUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('data:')) return sanitizeSafeUrl(url);
  const id = extractGoogleDriveFileId(url);
  if (id) {
    return sanitizeSafeUrl(`https://drive.google.com/thumbnail?id=${id}&sz=w1600`);
  }
  return sanitizeSafeUrl(url);
}

export function buildCustomMenuExcelData(
  menu: CustomMenuDef,
  records: CustomRecord[]
): { headers: string[]; rows: ExcelCellValue[][] } {
  const headers = ['Tanggal', 'Hari', ...menu.fields.map((f) => f.label)];
  const rows: ExcelCellValue[][] = records.map((rec) => [
    rec.fullDate,
    formatDayNameId(rec.dateObj),
    ...menu.fields.map((f) => {
      const val = rec.values[f.key] ?? '';
      if (f.type === 'number' && val !== '') {
        const num = Number(val);
        if (Number.isFinite(num)) return num;
      }
      return val;
    }),
  ]);
  return { headers, rows };
}
