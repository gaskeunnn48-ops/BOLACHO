import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Info,
  LayoutGrid,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useDashboard } from '../../context/DashboardContext';
import { useToast } from '../../context/ToastContext';
import type {
  CustomFieldDef,
  CustomFieldType,
  CustomMenuColorKey,
  CustomMenuDef,
  CustomMenuIconKey,
} from '../../types/dashboard';
import {
  CUSTOM_FIELD_TYPE_LABELS,
  CUSTOM_MENU_COLOR_STYLES,
  CUSTOM_MENU_ICON_OPTIONS,
  getCustomMenuIcon,
  sanitizeCustomSheetName,
  slugifyMenuKey,
  validateCustomMenuDraft,
} from '../../utils/customMenus';
import { BolaLogo } from '../BolaLogo';

interface CustomMenuManagerModalProps {
  open: boolean;
  onClose: () => void;
  onSelectCreatedTab?: (menuId: string) => void;
}

interface EditableFieldRow {
  localId: string;
  key: string;
  label: string;
  type: CustomFieldType;
  required: boolean;
  optionsText: string;
  placeholder: string;
  colIndex?: number;
}

function createEmptyFieldRow(idx: number): EditableFieldRow {
  return {
    localId: `fld-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    key: '',
    label: '',
    type: 'text',
    required: idx === 0,
    optionsText: '',
    placeholder: '',
  };
}

function toEditableRows(fields: CustomFieldDef[]): EditableFieldRow[] {
  if (!fields || fields.length === 0) return [createEmptyFieldRow(0)];
  return fields.map((f, idx) => ({
    localId: `fld-${f.key}-${idx}`,
    key: f.key,
    label: f.label,
    type: f.type,
    required: Boolean(f.required),
    optionsText: (f.options || []).join(', '),
    placeholder: f.placeholder || '',
    colIndex: f.colIndex,
  }));
}

export function CustomMenuManagerModal({
  open,
  onClose,
  onSelectCreatedTab,
}: CustomMenuManagerModalProps) {
  const { customMenus, customLogo, saveCustomMenu, deleteCustomMenu } =
    useDashboard();
  const { showToast } = useToast();

  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [sheetName, setSheetName] = useState('');
  const [sheetTouched, setSheetTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [unitLabel, setUnitLabel] = useState('data');
  const [icon, setIcon] = useState<CustomMenuIconKey>('folder');
  const [color, setColor] = useState<CustomMenuColorKey>('royal');
  const [fields, setFields] = useState<EditableFieldRow[]>(() => [
    createEmptyFieldRow(0),
  ]);
  const [saving, setSaving] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<CustomMenuDef | null>(null);
  const [deleteSheetToo, setDeleteSheetToo] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const resetBuilder = () => {
    setEditingMenuId(null);
    setName('');
    setSheetName('');
    setSheetTouched(false);
    setDescription('');
    setUnitLabel('data');
    setIcon('folder');
    setColor('royal');
    setFields([createEmptyFieldRow(0)]);
    setPendingDelete(null);
    setDeleteSheetToo(false);
  };

  useEffect(() => {
    if (open) {
      resetBuilder();
    }
  }, [open]);

  if (!open) return null;

  const handleEditMenu = (menu: CustomMenuDef) => {
    setEditingMenuId(menu.id);
    setName(menu.name);
    setSheetName(menu.sheetName);
    setSheetTouched(true);
    setDescription(menu.description || '');
    setUnitLabel(menu.unitLabel || 'data');
    setIcon(menu.icon || 'folder');
    setColor(menu.color || 'royal');
    setFields(toEditableRows(menu.fields));
    setPendingDelete(null);
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!sheetTouched && !editingMenuId) {
      setSheetName(sanitizeCustomSheetName(val));
    }
  };

  const handleUpdateField = (
    localId: string,
    patch: Partial<EditableFieldRow>
  ) => {
    setFields((prev) =>
      prev.map((row) => (row.localId === localId ? { ...row, ...patch } : row))
    );
  };

  const handleMoveField = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= fields.length) return;
    setFields((prev) => {
      const clone = [...prev];
      const [moved] = clone.splice(index, 1);
      clone.splice(nextIdx, 0, moved);
      return clone;
    });
  };

  const handleRemoveField = (localId: string) => {
    if (fields.length <= 1) {
      showToast('Minimal harus ada 1 kolom input.', 'error');
      return;
    }
    setFields((prev) => prev.filter((row) => row.localId !== localId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const menuId =
      editingMenuId ||
      `${slugifyMenuKey(name)}_${Date.now().toString(36).slice(-4)}`;

    const builtFields: CustomFieldDef[] = fields.map((row, idx) => ({
      key: row.key || slugifyMenuKey(row.label || `kolom_${idx + 1}`),
      label: row.label.trim(),
      type: row.type,
      required: row.required,
      options:
        row.type === 'select'
          ? row.optionsText
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean)
          : undefined,
      placeholder: row.placeholder.trim() || undefined,
      colIndex: row.colIndex,
    }));

    const draft: CustomMenuDef = {
      id: menuId,
      name: name.trim(),
      sheetName: sheetName.trim() || sanitizeCustomSheetName(name),
      description: description.trim(),
      unitLabel: unitLabel.trim() || 'data',
      icon,
      color,
      fields: builtFields,
    };

    const validation = validateCustomMenuDraft(
      draft,
      customMenus,
      editingMenuId || undefined
    );
    if (!validation.valid || !validation.normalized) {
      showToast(validation.error || 'Periksa kembali data menu.', 'error');
      return;
    }

    setSaving(true);
    try {
      await saveCustomMenu(validation.normalized);
      const savedId = validation.normalized.id;
      const wasCreate = !editingMenuId;
      resetBuilder();
      if (wasCreate && onSelectCreatedTab) {
        onSelectCreatedTab(savedId);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan menu baru.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteCustomMenu(pendingDelete.id, deleteSheetToo);
      if (editingMenuId === pendingDelete.id) {
        resetBuilder();
      } else {
        setPendingDelete(null);
        setDeleteSheetToo(false);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menghapus menu.',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#091836]/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-3xl border border-[#DCE6F5] shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bola-hero px-6 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <BolaLogo size="sm" customLogo={customLogo} />
            <div>
              <div className="flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-blue-200" />
                <h2 className="font-extrabold text-base">
                  Kelola Menu Dinamis (Administrator)
                </h2>
              </div>
              <p className="text-[11px] text-blue-100/80">
                Tambah atau ubah menu dashboard tanpa sentuh kode — tab Google Sheet,
                tabel, form input &amp; KPI otomatis dibuat
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup kelola menu"
            onClick={onClose}
            className="p-1.5 rounded-full text-blue-100 hover:text-white hover:bg-white/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          {/* Left: Existing Custom Menus */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[#0F1F3D] text-sm">
                Menu Custom Aktif ({customMenus.length})
              </span>
              {editingMenuId && (
                <button
                  type="button"
                  onClick={resetBuilder}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E0ECFF] hover:bg-[#DCE9FE] text-[#1D4ED8] text-[11px] font-bold transition"
                >
                  <Plus className="w-3 h-3" />
                  Buat Menu Baru
                </button>
              )}
            </div>

            <div className="p-3 rounded-2xl bg-[#EFF5FF] border border-[#BFD4F2] text-[#0F1F3D] flex items-start gap-2 text-[11px] leading-relaxed">
              <Info className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              <span>
                Menu bawaan (<strong>Briefing, Overtime, Log Gangguan, Pansol</strong>)
                tetap terkunci aman. Menu custom di sini otomatis membuat tab baru di
                Google Sheet dan terhubung ke kalender di atas.
              </span>
            </div>

            {customMenus.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-[#BFD4F2] bg-[#F8FBFF] text-center space-y-1.5">
                <div className="font-bold text-[#0F1F3D]">
                  Belum ada menu custom
                </div>
                <p className="text-[11px] text-slate-500">
                  Buat menu baru di formulir sebelah kanan (misal: Checklist Shift,
                  Handover CHO, atau Audit Harian).
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {customMenus.map((menu) => {
                  const Icon = getCustomMenuIcon(menu.icon);
                  const isEditingThis = editingMenuId === menu.id;
                  return (
                    <div
                      key={menu.id}
                      className={`p-3 rounded-2xl border transition ${
                        isEditingThis
                          ? 'bg-[#EFF6FF] border-[#3B82F6] ring-1 ring-[#3B82F6]'
                          : 'bg-[#F8FBFF] border-[#DCE6F5]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-8 h-8 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm"
                            style={{
                              background:
                                CUSTOM_MENU_COLOR_STYLES[menu.color]?.gradient ??
                                CUSTOM_MENU_COLOR_STYLES.royal.gradient,
                            }}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="font-extrabold text-[#0F1F3D] truncate">
                              {menu.name}
                            </div>
                            <div className="text-[10.5px] text-slate-500 truncate">
                              Tab Sheet: <span className="font-semibold">{menu.sheetName}</span> •{' '}
                              {menu.fields.length} kolom
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleEditMenu(menu)}
                            title="Edit menu ini"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#1D4ED8] hover:bg-white border border-transparent hover:border-[#D5E1F2] transition"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPendingDelete(menu);
                              setDeleteSheetToo(false);
                            }}
                            title="Hapus menu ini"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1">
                        {menu.fields.map((f) => (
                          <span
                            key={f.key}
                            className="px-2 py-0.5 rounded-full bg-white border border-[#DCE6F5] text-[10px] font-semibold text-slate-600"
                          >
                            {f.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {pendingDelete && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-2.5">
                <div className="font-extrabold text-rose-800 text-xs">
                  Hapus Menu "{pendingDelete.name}"?
                </div>
                <p className="text-[11px] text-rose-700 leading-relaxed">
                  Menu akan dihapus dari dashboard. Secara default tab Google Sheet{' '}
                  <strong>"{pendingDelete.sheetName}"</strong> tetap disimpan sebagai
                  arsip.
                </p>
                <label className="flex items-center gap-2 text-[11px] text-rose-800 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deleteSheetToo}
                    onChange={(e) => setDeleteSheetToo(e.target.checked)}
                    className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                  />
                  Ikut hapus tab Google Sheet "{pendingDelete.sheetName}" secara
                  permanen
                </label>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingDelete(null)}
                    disabled={deleting}
                    className="px-3 py-1 rounded-full bg-white border border-rose-200 text-slate-600 font-bold text-[11px]"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmDelete()}
                    disabled={deleting}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px]"
                  >
                    {deleting ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                    Ya, Hapus Menu
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Menu Builder Form */}
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="lg:col-span-7 rounded-2xl border border-[#DCE6F5] bg-[#F8FBFF] p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <div className="font-extrabold text-[#0F1F3D] text-sm flex items-center gap-2">
                {editingMenuId ? (
                  <>
                    <Pencil className="w-4 h-4 text-[#2563EB]" />
                    Edit Menu: {name || editingMenuId}
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 text-[#2563EB]" />
                    Buat Menu Dashboard Baru
                  </>
                )}
              </div>
              {editingMenuId && (
                <button
                  type="button"
                  onClick={resetBuilder}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-700"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Nama Menu *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Cth: Handover Shift"
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Nama Tab Google Sheet *
                </label>
                <input
                  type="text"
                  required
                  value={sheetName}
                  onChange={(e) => {
                    setSheetTouched(true);
                    setSheetName(e.target.value);
                  }}
                  placeholder="Otomatis mengikuti nama menu"
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Satuan Angka KPI
                </label>
                <input
                  type="text"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  placeholder="Cth: laporan / berkas / item"
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Keterangan Singkat (Opsional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Cth: Serah terima jaga antar shift"
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>

            {/* Icon & Color Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Ikon Menu
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CUSTOM_MENU_ICON_OPTIONS.map((opt) => {
                    const OptIcon = opt.Icon;
                    const active = icon === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setIcon(opt.key)}
                        title={opt.label}
                        className={`p-2 rounded-xl border transition ${
                          active
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-sm'
                            : 'bg-white text-slate-600 border-[#DCE6F5] hover:border-[#60A5FA]'
                        }`}
                      >
                        <OptIcon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Warna Kartu KPI
                </label>
                <div className="flex flex-wrap gap-2 items-center pt-1">
                  {(
                    Object.keys(CUSTOM_MENU_COLOR_STYLES) as CustomMenuColorKey[]
                  ).map((colorKey) => {
                    const style = CUSTOM_MENU_COLOR_STYLES[colorKey];
                    const active = color === colorKey;
                    return (
                      <button
                        key={colorKey}
                        type="button"
                        onClick={() => setColor(colorKey)}
                        title={style.label}
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition ${
                          active
                            ? 'ring-2 ring-offset-2 ring-[#1D4ED8] scale-110'
                            : 'opacity-85 hover:opacity-100'
                        }`}
                        style={{ background: style.gradient }}
                      >
                        {active && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Field Builder */}
            <div className="rounded-2xl border border-[#DCE6F5] bg-white p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-extrabold text-[#0F1F3D]">
                    Daftar Kolom Input ({fields.length})
                  </div>
                  <p className="text-[10.5px] text-slate-500">
                    Kolom <strong>Tanggal</strong> otomatis tersedia dan tersinkron
                    dengan kalender atas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setFields((prev) => [
                      ...prev,
                      createEmptyFieldRow(prev.length),
                    ])
                  }
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E0ECFF] hover:bg-[#DCE9FE] text-[#1D4ED8] font-bold text-[11px] transition shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Kolom
                </button>
              </div>

              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {fields.map((row, idx) => (
                  <div
                    key={row.localId}
                    className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE6F5] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-extrabold text-[#1D4ED8]">
                        Kolom #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveField(idx, -1)}
                          disabled={idx === 0}
                          title="Geser ke atas"
                          className="p-1 rounded hover:bg-white disabled:opacity-30 text-slate-500"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveField(idx, 1)}
                          disabled={idx === fields.length - 1}
                          title="Geser ke bawah"
                          className="p-1 rounded hover:bg-white disabled:opacity-30 text-slate-500"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveField(row.localId)}
                          title="Hapus kolom"
                          className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <div className="sm:col-span-5">
                        <input
                          type="text"
                          required
                          value={row.label}
                          onChange={(e) =>
                            handleUpdateField(row.localId, {
                              label: e.target.value,
                            })
                          }
                          placeholder="Nama Kolom (cth: Nama PIC / Judul)"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE6F5] bg-white text-[11px] focus:border-[#3B82F6] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <select
                          value={row.type}
                          onChange={(e) =>
                            handleUpdateField(row.localId, {
                              type: e.target.value as CustomFieldType,
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE6F5] bg-white text-[11px] focus:border-[#3B82F6] focus:outline-none"
                        >
                          {(
                            Object.keys(
                              CUSTOM_FIELD_TYPE_LABELS
                            ) as CustomFieldType[]
                          ).map((t) => (
                            <option key={t} value={t}>
                              {CUSTOM_FIELD_TYPE_LABELS[t]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <label className="sm:col-span-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer bg-white rounded-lg border border-[#DCE6F5] px-2 py-1.5">
                        <input
                          type="checkbox"
                          checked={row.required}
                          onChange={(e) =>
                            handleUpdateField(row.localId, {
                              required: e.target.checked,
                            })
                          }
                          className="rounded border-slate-300 text-[#1D4ED8] focus:ring-[#3B82F6]"
                        />
                        Wajib
                      </label>
                    </div>

                    {row.type === 'select' && (
                      <div>
                        <input
                          type="text"
                          required
                          value={row.optionsText}
                          onChange={(e) =>
                            handleUpdateField(row.localId, {
                              optionsText: e.target.value,
                            })
                          }
                          placeholder="Opsi dropdown dipisah koma (cth: Pagi, Siang, Malam)"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE6F5] bg-white text-[11px] focus:border-[#3B82F6] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#2563EB] hover:brightness-110 disabled:opacity-60 text-white font-bold shadow-md flex items-center justify-center gap-2 transition"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {saving
                ? 'Menyimpan & menyiapkan tab Google Sheet...'
                : editingMenuId
                ? 'Simpan Perubahan Menu'
                : 'Simpan & Aktifkan Menu Baru'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
