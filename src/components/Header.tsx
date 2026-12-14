import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  Database,
  ExternalLink,
  GitBranch,
  LayoutGrid,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  Upload,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type ChoUnit, type DashboardTab, ROLE_LABELS } from '../types/dashboard';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import { useToast } from '../context/ToastContext';
import { resizeImageFileToDataUrl } from '../utils/imageResize';
import {
  type DashboardNotification,
  formatRelativeTimeId,
} from '../utils/notifications';
import { sanitizeSafeUrl } from '../utils/security';
import { UNIT_META } from '../utils/units';
import { BolaLogo } from './BolaLogo';
import { PeriodCalendarPicker } from './PeriodCalendarPicker';

interface HeaderProps {
  onOpenInputModal: () => void;
  onOpenConfigModal: () => void;
  onOpenUsersModal: () => void;
  onOpenMenuManagerModal: () => void;
  onOpenGithubModal: () => void;
  onSelectTab: (tab: DashboardTab) => void;
  onRequestLogout: () => void;
}

export function Header({
  onOpenInputModal,
  onOpenConfigModal,
  onOpenUsersModal,
  onOpenMenuManagerModal,
  onOpenGithubModal,
  onSelectTab,
  onRequestLogout,
}: HeaderProps) {
  const { session, canInput, isAdmin, canSwitchUnit } = useAuth();
  const {
    activeUnit,
    setActiveUnit,
    config,
    syncStatus,
    lastSyncedAt,
    pendingQueue,
    customLogo,
    updateCustomLogo,
    selectedPeriod,
    setSelectedPeriod,
    setSelectedDate,
    notifications,
    unreadNotificationCount,
    soundEnabled,
    toggleSoundEnabled,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    syncData,
  } = useDashboard();
  const { showToast } = useToast();

  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resized = await resizeImageFileToDataUrl(file, 256, 0.85);
      updateCustomLogo(resized.dataUrl);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses logo.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleOpenSpreadsheet = () => {
    setMenuOpen(false);
    if (!isAdmin) {
      showToast('Hanya Administrator yang dapat membuka database spreadsheet.', 'error');
      return;
    }
    const safeSheetUrl = sanitizeSafeUrl(config.spreadsheetUrl, {
      allowBlob: false,
      allowDataMedia: false,
    });
    if (!safeSheetUrl) {
      showToast('URL Spreadsheet tidak valid atau belum diisi (harus https://).', 'info');
      onOpenConfigModal();
      return;
    }
    window.open(safeSheetUrl, '_blank', 'noopener,noreferrer');
  };

  const roleDisplayName = session?.role ? ROLE_LABELS[session.role] : 'Viewer';

  const avatarInitial = (session?.username || roleDisplayName).charAt(0).toUpperCase();

  const syncLabel =
    config.dataMode === 'demo'
      ? 'Demo Lokal'
      : syncStatus === 'syncing'
      ? 'Sync...'
      : syncStatus === 'error'
      ? 'Sync Gagal'
      : lastSyncedAt
      ? `Live Sheet • ${lastSyncedAt.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        })}`
      : 'Live Sheet';

  return (
    <header className="bola-hero text-white pt-3 pb-7 shadow-md">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        {/* Left: Compact Brand + Subtle Inline Mode Badge */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Klik untuk mengganti logo BOLA"
            className="group relative rounded-xl focus:outline-none no-print"
          >
            <BolaLogo size="sm" customLogo={customLogo} />
            <span className="absolute inset-0 rounded-xl bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
              <Upload className="w-3.5 h-3.5 text-white" />
            </span>
          </button>
          <input
            ref={fileInputRef}
            id="bolaLogoUpload"
            name="bolaLogoUpload"
            type="file"
            accept="image/*"
            onChange={handleLogoUpload}
            className="hidden"
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold tracking-[0.14em] text-white leading-none">
                BOLA
              </h1>

              <button
                type="button"
                onClick={() => void syncData(true)}
                title="Klik untuk sinkronisasi data"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 text-[10px] font-medium text-blue-100/90 transition no-print"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    syncStatus === 'error'
                      ? 'bg-rose-400'
                      : syncStatus === 'syncing'
                      ? 'bg-amber-300 animate-ping'
                      : 'bg-emerald-400'
                  }`}
                />
                <span>{syncLabel}</span>
                <RefreshCw
                  className={`w-2.5 h-2.5 opacity-75 ${
                    syncStatus === 'syncing' ? 'animate-spin' : ''
                  }`}
                />
              </button>

              {pendingQueue.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenConfigModal}
                  className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[10px] font-semibold text-amber-100 no-print"
                >
                  {pendingQueue.length} antrean
                </button>
              )}
            </div>

            <p className="text-[10.5px] text-blue-100/75 font-medium mt-0.5 truncate">
              {UNIT_META[activeUnit].subtitle}
            </p>
          </div>

          {/* Unit Switcher Pill (CHO Fixed | CHO Mobile) */}
          {canSwitchUnit ? (
            <div
              role="group"
              aria-label="Pilih unit operasional CHO"
              className="hidden sm:inline-flex items-center p-0.5 rounded-full bg-white/10 border border-white/15 shrink-0 no-print"
            >
              {(['fixed', 'mobile'] as ChoUnit[]).map((u) => {
                const isActive = activeUnit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setActiveUnit(u)}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold transition ${
                      isActive
                        ? 'bg-white text-[#0F1F3D] shadow-sm'
                        : 'text-blue-100/80 hover:text-white'
                    }`}
                  >
                    {UNIT_META[u].shortLabel}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-white/12 border border-white/15 text-[10.5px] font-bold text-white shrink-0 no-print">
              {UNIT_META[activeUnit].shortLabel}
            </span>
          )}
        </div>

        {/* Right: Single-Row Controls (Calendar Picker + Input Data + Admin Menu) */}
        <div className="flex flex-wrap items-center gap-2 no-print">
          {canSwitchUnit && (
            <div className="inline-flex sm:hidden items-center p-0.5 rounded-full bg-white/10 border border-white/15">
              {(['fixed', 'mobile'] as ChoUnit[]).map((u) => {
                const isActive = activeUnit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setActiveUnit(u)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition ${
                      isActive
                        ? 'bg-white text-[#0F1F3D] shadow-sm'
                        : 'text-blue-100/80 hover:text-white'
                    }`}
                  >
                    {UNIT_META[u].shortLabel}
                  </button>
                );
              })}
            </div>
          )}
          <PeriodCalendarPicker />

          {canInput && (
            <button
              type="button"
              onClick={onOpenInputModal}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#5B9BF8] to-[#3B82F6] hover:from-[#6BA6FA] hover:to-[#2563EB] text-white text-xs font-bold shadow-sm transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Input data
            </button>
          )}

          {/* Real-time New Input Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              aria-label="Notifikasi inputan baru"
              title={
                unreadNotificationCount > 0
                  ? `${unreadNotificationCount} inputan baru belum dibaca`
                  : 'Notifikasi inputan baru'
              }
              onClick={() => {
                setMenuOpen(false);
                setNotifOpen((v) => !v);
              }}
              className="relative w-8 h-8 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 flex items-center justify-center text-white transition"
            >
              <Bell
                className={`w-4 h-4 ${
                  unreadNotificationCount > 0 ? 'bola-bell-ring text-blue-100' : ''
                }`}
              />
              {unreadNotificationCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-extrabold flex items-center justify-center shadow ring-2 ring-[#0E2452] animate-pulse">
                  {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white text-[#0F1F3D] border border-[#E1EAF6] shadow-2xl overflow-hidden z-50">
                <div className="px-3.5 py-2.5 bg-[#F8FBFF] border-b border-[#E1EAF6] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    <span className="text-xs font-extrabold text-[#0F1F3D]">
                      Notifikasi Terbaru
                    </span>
                    {unreadNotificationCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#DCE9FE] text-[#1D4ED8] text-[10px] font-bold">
                        {unreadNotificationCount} baru
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={toggleSoundEnabled}
                      title={
                        soundEnabled
                          ? 'Matikan suara notifikasi'
                          : 'Aktifkan suara notifikasi'
                      }
                      className="p-1.5 rounded-full text-slate-500 hover:text-[#1D4ED8] hover:bg-[#EDF4FE] transition"
                    >
                      {soundEnabled ? (
                        <Volume2 className="w-3.5 h-3.5 text-[#2563EB]" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                    {unreadNotificationCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        title="Tandai semua sudah dibaca"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#EDF4FE] hover:bg-[#DCE9FE] text-[#1D4ED8] text-[10px] font-bold transition"
                      >
                        <CheckCheck className="w-3 h-3" />
                        Tandai dibaca
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-72 overflow-y-auto custom-scrollbar divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <div className="py-8 px-4 text-center space-y-1">
                      <div className="text-xs font-bold text-[#0F1F3D]">
                        Belum ada notifikasi baru
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Saat pengguna lain menambahkan Briefing, Overtime, Log
                        Gangguan, atau Pansol baru, pemberitahuan otomatis muncul di
                        sini.
                      </p>
                    </div>
                  ) : (
                    notifications.map((item: DashboardNotification) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(item.id);
                          setNotifOpen(false);
                          setSelectedDate('');
                          if (
                            item.periodKey &&
                            selectedPeriod !== 'ALL' &&
                            selectedPeriod !== item.periodKey
                          ) {
                            setSelectedPeriod(item.periodKey);
                          }
                          onSelectTab(item.tab);
                        }}
                        className={`w-full px-3.5 py-2.5 text-left transition flex items-start gap-2.5 ${
                          item.read
                            ? 'bg-white hover:bg-[#F8FBFF]'
                            : 'bg-[#EFF6FF]/75 hover:bg-[#E0ECFF]/70'
                        }`}
                      >
                        <span
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                            item.read ? 'bg-slate-300' : 'bg-[#2563EB]'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-1.5 py-0.5 rounded-full bg-[#DCE9FE] text-[#1D4ED8] text-[9.5px] font-extrabold">
                              {item.moduleLabel}
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatRelativeTimeId(item.detectedAt)}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-[#0F1F3D] truncate mt-1">
                            {item.title}
                          </div>
                          <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
                            {item.subtitle}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                {notifications.length > 0 && (
                  <div className="px-3.5 py-2 bg-[#F8FBFF] border-t border-[#E1EAF6] flex items-center justify-between">
                    <span className="text-[10px] text-slate-400">
                      Auto-cek setiap 30 detik
                    </span>
                    <button
                      type="button"
                      onClick={clearNotifications}
                      className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-500 hover:text-rose-600 transition"
                    >
                      <Trash2 className="w-3 h-3" />
                      Bersihkan riwayat
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition"
            >
              <span className="w-6 h-6 rounded-full bg-[#3B82F6] text-white font-extrabold text-[11px] flex items-center justify-center shadow-inner">
                {avatarInitial}
              </span>
              <span>{roleDisplayName}</span>
              <ChevronDown className="w-3 h-3 text-blue-200" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white text-[#0F1F3D] border border-[#E1EAF6] shadow-2xl py-1.5 z-50">
                <div className="px-3.5 py-2 border-b border-slate-100">
                  <div className="text-xs font-extrabold text-[#0F1F3D]">
                    {session?.username}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Role: <span className="font-semibold">{roleDisplayName}</span> •{' '}
                    {config.dataMode === 'demo'
                      ? 'Demo Lokal'
                      : config.dataMode === 'live-csv'
                      ? 'Live Sheet'
                      : 'Apps Script'}
                  </div>
                </div>

                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenUsersModal();
                      }}
                      className="w-full px-3.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-[#EDF4FE] hover:text-[#1D4ED8] flex items-center gap-2"
                    >
                      <Users className="w-3.5 h-3.5 text-[#2563EB]" />
                      Kelola User
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenMenuManagerModal();
                      }}
                      className="w-full px-3.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-[#EDF4FE] hover:text-[#1D4ED8] flex items-center gap-2"
                    >
                      <LayoutGrid className="w-3.5 h-3.5 text-[#2563EB]" />
                      Kelola Menu
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenGithubModal();
                      }}
                      className="w-full px-3.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-[#EDF4FE] hover:text-[#1D4ED8] flex items-center gap-2"
                    >
                      <GitBranch className="w-3.5 h-3.5 text-[#2563EB]" />
                      Push Commit GitHub
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenSpreadsheet}
                      className="w-full px-3.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-[#EDF4FE] hover:text-[#1D4ED8] flex items-center gap-2"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#2563EB]" />
                      Buka Database Spreadsheet
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenConfigModal();
                      }}
                      className="w-full px-3.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-[#EDF4FE] hover:text-[#1D4ED8] flex items-center gap-2"
                    >
                      <Database className="w-3.5 h-3.5 text-[#2563EB]" />
                      Database &amp; Apps Script
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        window.print();
                      }}
                      className="w-full px-3.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-[#EDF4FE] hover:text-[#1D4ED8] flex items-center gap-2"
                    >
                      <Printer className="w-3.5 h-3.5 text-slate-500" />
                      Cetak Laporan
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onRequestLogout();
                  }}
                  className="w-full px-3.5 py-1.5 text-left text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
