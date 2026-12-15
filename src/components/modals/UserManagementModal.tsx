import React, { useCallback, useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Pencil,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDashboard } from '../../context/DashboardContext';
import { useToast } from '../../context/ToastContext';
import {
  deleteUserApi,
  listUsersApi,
  upsertUserApi,
} from '../../services/api';
import {
  ROLE_LABELS,
  type ManagedUser,
  type UnitAccess,
  type UserRole,
} from '../../types/dashboard';
import {
  BUILT_IN_MENU_OPTIONS,
  formatAllowedMenusLabel,
  normalizeAllowedMenus,
} from '../../utils/menuAccess';
import { UNIT_ACCESS_LABELS, normalizeUnitAccess } from '../../utils/units';
import { BolaLogo } from '../BolaLogo';

interface UserManagementModalProps {
  open: boolean;
  onClose: () => void;
}

const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  admin: 'bg-[#0A1D4D] text-white',
  input: 'bg-[#E0ECFF] text-[#1D4ED8]',
  view: 'bg-slate-100 text-slate-700',
};

export function UserManagementModal({ open, onClose }: UserManagementModalProps) {
  const { session } = useAuth();
  const { config, customLogo, customMenus } = useDashboard();
  const { showToast } = useToast();

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingUsername, setEditingUsername] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<string | null>(null);

  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>('input');
  const [unitAccess, setUnitAccess] = useState<UnitAccess>('both');
  const [menuMode, setMenuMode] = useState<'all' | 'custom'>('all');
  const [selectedMenus, setSelectedMenus] = useState<string[]>(() =>
    BUILT_IN_MENU_OPTIONS.map((m) => m.id)
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const resetForm = useCallback(() => {
    setEditingUsername(null);
    setUsername('');
    setRole('input');
    setUnitAccess('both');
    setMenuMode('all');
    setSelectedMenus(BUILT_IN_MENU_OPTIONS.map((m) => m.id));
    setPassword('');
    setShowPassword(false);
  }, []);

  const loadUsers = useCallback(async () => {
    if (!session?.token || config.dataMode !== 'live-gas') return;
    setLoading(true);
    try {
      const res = await listUsersApi(config, session.token);
      if (!res.ok) {
        throw new Error(res.error || 'Gagal memuat daftar user.');
      }
      setUsers(res.users || []);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memuat daftar user.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [config, session, showToast]);

  useEffect(() => {
    if (open) {
      resetForm();
      setConfirmDeleteUser(null);
      void loadUsers();
    }
  }, [open, loadUsers, resetForm]);

  if (!open) return null;

  const isLiveGas = config.dataMode === 'live-gas' && Boolean(session?.token);
  const adminCount = users.filter((u) => u.role === 'admin').length;

  const handleSelectEdit = (user: ManagedUser) => {
    setEditingUsername(user.username);
    setUsername(user.username);
    setRole(user.role);
    setUnitAccess(normalizeUnitAccess(user.unitAccess));
    const normMenus =
      user.role === 'admin' ? null : normalizeAllowedMenus(user.allowedMenus);
    if (normMenus === null) {
      setMenuMode('all');
      setSelectedMenus(BUILT_IN_MENU_OPTIONS.map((m) => m.id));
    } else {
      setMenuMode('custom');
      setSelectedMenus(normMenus);
    }
    setPassword('');
    setShowPassword(false);
    setConfirmDeleteUser(null);
  };

  const toggleMenuSelection = (menuKey: string) => {
    setSelectedMenus((prev) =>
      prev.includes(menuKey)
        ? prev.filter((k) => k !== menuKey)
        : [...prev, menuKey]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLiveGas || !session?.token) return;

    const cleanName = username.trim();
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(cleanName)) {
      showToast(
        'Username harus 3–32 karakter (huruf, angka, titik, _ atau -).',
        'error'
      );
      return;
    }

    const isNew = editingUsername === null;
    if (isNew && password.length < 8) {
      showToast('Password minimal 8 karakter untuk user baru.', 'error');
      return;
    }
    if (!isNew && password && password.length < 8) {
      showToast('Password baru minimal 8 karakter.', 'error');
      return;
    }

    if (role !== 'admin' && menuMode === 'custom' && selectedMenus.length === 0) {
      showToast('Pilih minimal 1 menu yang dapat diakses user ini.', 'error');
      return;
    }

    const resolvedAllowedMenus =
      role === 'admin' || menuMode === 'all' ? null : selectedMenus;

    setSubmitting(true);
    try {
      const res = await upsertUserApi(config, session.token, {
        username: cleanName,
        role,
        unitAccess,
        allowedMenus: resolvedAllowedMenus,
        password: password || undefined,
        isNew,
      });
      if (!res.ok) {
        throw new Error(res.error || 'Gagal menyimpan akun user.');
      }
      setUsers(res.users || []);
      showToast(
        isNew
          ? `User "${cleanName}" (${ROLE_LABELS[role]}) berhasil ditambahkan.`
          : `User "${cleanName}" berhasil diperbarui.`,
        'success'
      );
      resetForm();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan akun user.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async (targetName: string) => {
    if (!isLiveGas || !session?.token) return;
    setSubmitting(true);
    try {
      const res = await deleteUserApi(config, session.token, targetName);
      if (!res.ok) {
        throw new Error(res.error || 'Gagal menghapus akun user.');
      }
      setUsers(res.users || []);
      if (editingUsername?.toLowerCase() === targetName.toLowerCase()) {
        resetForm();
      }
      setConfirmDeleteUser(null);
      showToast(`Akun "${targetName}" telah dihapus.`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menghapus akun user.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#091836]/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-3xl border border-[#DCE6F5] shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bola-hero px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BolaLogo size="sm" customLogo={customLogo} />
            <div>
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-blue-200" />
                <h3 className="font-extrabold text-sm">Kelola Akun User</h3>
              </div>
              <p className="text-[11px] text-blue-100/85">
                Atur akun Administrator, Inputer, dan Viewer
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup kelola user"
            onClick={onClose}
            className="p-1.5 rounded-full text-blue-100 hover:text-white hover:bg-white/15 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4 text-xs">
          <div className="p-3 rounded-2xl bg-[#EDF4FE] border border-[#BFD4F2] flex items-start gap-2.5 text-[#0F1F3D]">
            <ShieldCheck className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              Seluruh username dan password (hash SHA-256 + salt) disimpan di{' '}
              <strong>Script Properties Apps Script</strong>,{' '}
              <span className="font-bold text-[#1D4ED8]">
                tidak pernah ditulis ke sel Google Sheet
              </span>
              .
            </div>
          </div>

          {!isLiveGas ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800">
              Manajemen akun aktif pada mode <strong>Apps Script (`live-gas`)</strong>.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Left: User List */}
              <div className="md:col-span-7 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-[#0F1F3D]">
                    Daftar Akun Terdaftar ({users.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => void loadUsers()}
                    disabled={loading}
                    className="text-[11px] font-bold text-[#1D4ED8] hover:underline disabled:opacity-50"
                  >
                    {loading ? 'Memuat...' : 'Muat ulang'}
                  </button>
                </div>

                <div className="rounded-2xl border border-[#DCE6F5] divide-y divide-slate-100 overflow-hidden bg-white">
                  {loading && users.length === 0 ? (
                    <div className="py-8 text-center text-slate-400">
                      Memuat daftar user dari Apps Script...
                    </div>
                  ) : users.length === 0 ? (
                    <div className="py-8 text-center text-slate-400">
                      Belum ada akun terdaftar.
                    </div>
                  ) : (
                    users.map((u) => {
                      const isSelf =
                        u.username.toLowerCase() === session?.username.toLowerCase();
                      const isLastAdmin = u.role === 'admin' && adminCount <= 1;
                      const isConfirmingDelete =
                        confirmDeleteUser?.toLowerCase() === u.username.toLowerCase();

                      return (
                        <div
                          key={u.username}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-[#F8FBFF]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-[#0F1F3D] truncate">
                                {u.username}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ROLE_BADGE_CLASSES[u.role]}`}
                              >
                                {ROLE_LABELS[u.role]}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#EEF5FF] text-[#1E3A8A] border border-[#D4E3FC] text-[10px] font-semibold">
                                {UNIT_ACCESS_LABELS[normalizeUnitAccess(u.unitAccess)]}
                              </span>
                              {u.role !== 'admin' && (
                                <span
                                  className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${
                                    normalizeAllowedMenus(u.allowedMenus) === null
                                      ? 'bg-slate-50 text-slate-600 border-slate-200'
                                      : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                  }`}
                                >
                                  {formatAllowedMenusLabel(
                                    u.role,
                                    u.allowedMenus,
                                    customMenus
                                  )}
                                </span>
                              )}
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[9.5px] font-bold">
                                  Anda
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {isConfirmingDelete ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => void handleDeleteUser(u.username)}
                                  className="px-2 py-1 rounded-full bg-rose-600 text-white text-[10px] font-bold"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUser(null)}
                                  className="px-2 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  title={`Edit ${u.username}`}
                                  onClick={() => handleSelectEdit(u)}
                                  className="p-1.5 rounded-full text-slate-500 hover:text-[#1D4ED8] hover:bg-[#E0ECFF] transition"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isSelf || isLastAdmin}
                                  title={
                                    isSelf
                                      ? 'Tidak bisa menghapus akun Anda sendiri'
                                      : isLastAdmin
                                      ? 'Administrator terakhir tidak bisa dihapus'
                                      : `Hapus ${u.username}`
                                  }
                                  onClick={() => setConfirmDeleteUser(u.username)}
                                  className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:pointer-events-none transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right: Add / Edit User Form */}
              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="md:col-span-5 rounded-2xl border border-[#DCE6F5] bg-[#F8FBFF] p-3.5 space-y-3 h-fit"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-extrabold text-[#0F1F3D]">
                    <UserPlus className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    <span>
                      {editingUsername ? `Edit ${editingUsername}` : 'Tambah User Baru'}
                    </span>
                  </div>
                  {editingUsername && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-[10.5px] font-bold text-slate-500 hover:text-[#1D4ED8]"
                    >
                      Batal edit
                    </button>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Username</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={editingUsername !== null}
                    placeholder="cth: inputer1"
                    required
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white disabled:bg-slate-100 disabled:text-slate-500 focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="admin">Administrator (Full CRUD + User)</option>
                    <option value="input">Inputer (Tambah Data)</option>
                    <option value="view">Viewer (Lihat Data Saja)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">
                    Akses Unit
                  </label>
                  <select
                    value={unitAccess}
                    onChange={(e) => setUnitAccess(e.target.value as UnitAccess)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="both">Fixed &amp; Mobile (Semua Unit)</option>
                    <option value="fixed">CHO Fixed Saja</option>
                    <option value="mobile">CHO Mobile Saja</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">
                    Akses Menu
                  </label>
                  {role === 'admin' ? (
                    <div className="px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white/70 text-[11px] text-slate-500">
                      Administrator otomatis memiliki akses penuh ke semua menu.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#E8F0FE] border border-[#D4E2F9]">
                        <button
                          type="button"
                          onClick={() => setMenuMode('all')}
                          className={`py-1 px-2 rounded-lg text-[10.5px] font-bold transition ${
                            menuMode === 'all'
                              ? 'bg-[#1D4ED8] text-white shadow-sm'
                              : 'text-slate-600 hover:text-[#0F1F3D]'
                          }`}
                        >
                          Semua Menu
                        </button>
                        <button
                          type="button"
                          onClick={() => setMenuMode('custom')}
                          className={`py-1 px-2 rounded-lg text-[10.5px] font-bold transition ${
                            menuMode === 'custom'
                              ? 'bg-[#1D4ED8] text-white shadow-sm'
                              : 'text-slate-600 hover:text-[#0F1F3D]'
                          }`}
                        >
                          Pilih Menu
                        </button>
                      </div>

                      {menuMode === 'custom' && (
                        <div className="p-2.5 rounded-xl border border-[#DCE6F5] bg-white space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar">
                          {BUILT_IN_MENU_OPTIONS.map((opt) => {
                            const checked = selectedMenus.includes(opt.id);
                            return (
                              <label
                                key={opt.id}
                                className="flex items-center gap-2 text-[11px] font-semibold text-[#0F1F3D] cursor-pointer select-none"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleMenuSelection(opt.id)}
                                  className="w-3.5 h-3.5 rounded border-[#CBD8EC] text-[#2563EB] focus:ring-[#2563EB]"
                                />
                                <span>{opt.label}</span>
                              </label>
                            );
                          })}
                          {customMenus.map((m) => {
                            const key = `custom:${m.id}`;
                            const checked = selectedMenus.includes(key);
                            return (
                              <label
                                key={key}
                                className="flex items-center gap-2 text-[11px] font-semibold text-[#0F1F3D] cursor-pointer select-none"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleMenuSelection(key)}
                                  className="w-3.5 h-3.5 rounded border-[#CBD8EC] text-[#2563EB] focus:ring-[#2563EB]"
                                />
                                <span>{m.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-[#0F1F3D] mb-1">
                    {editingUsername ? 'Password baru (opsional)' : 'Password'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required={editingUsername === null}
                      placeholder={
                        editingUsername ? 'Kosongkan jika tetap' : 'Min. 8 karakter'
                      }
                      className="w-full pl-3 pr-9 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2 px-4 rounded-full bola-btn-primary bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#2563EB] hover:from-[#16387D] hover:to-[#1D4ED8] text-white font-bold shadow-md disabled:opacity-60 inline-flex items-center justify-center gap-1.5 transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  {submitting
                    ? 'Menyimpan...'
                    : editingUsername
                    ? 'Simpan Perubahan'
                    : 'Simpan Akun'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
