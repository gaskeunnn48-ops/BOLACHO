import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Database,
  ExternalLink,
  GitBranch,
  LayoutGrid,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  Settings,
  Upload,
  Users,
} from 'lucide-react';
import { ROLE_LABELS } from '../types/dashboard';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import { useToast } from '../context/ToastContext';
import { resizeImageFileToDataUrl } from '../utils/imageResize';
import { sanitizeSafeUrl } from '../utils/security';
import { BolaLogo } from './BolaLogo';
import { PeriodCalendarPicker } from './PeriodCalendarPicker';

interface HeaderProps {
  onOpenInputModal: () => void;
  onOpenConfigModal: () => void;
  onOpenUsersModal: () => void;
  onOpenMenuManagerModal: () => void;
  onOpenGithubModal: () => void;
}

export function Header({
  onOpenInputModal,
  onOpenConfigModal,
  onOpenUsersModal,
  onOpenMenuManagerModal,
  onOpenGithubModal,
}: HeaderProps) {
  const { session, canInput, isAdmin, logout } = useAuth();
  const {
    config,
    syncStatus,
    lastSyncedAt,
    pendingQueue,
    customLogo,
    updateCustomLogo,
    syncData,
  } = useDashboard();
  const { showToast } = useToast();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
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
              Briefing, Overtime, Log Aplikasi CHO Fixed
            </p>
          </div>
        </div>

        {/* Right: Single-Row Controls (Calendar Picker + Input Data + Admin Menu) */}
        <div className="flex flex-wrap items-center gap-2 no-print">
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
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenConfigModal();
                  }}
                  className="w-full px-3.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-[#EDF4FE] hover:text-[#1D4ED8] flex items-center gap-2"
                >
                  {isAdmin ? (
                    <Database className="w-3.5 h-3.5 text-[#2563EB]" />
                  ) : (
                    <Settings className="w-3.5 h-3.5 text-[#2563EB]" />
                  )}
                  {isAdmin ? 'Database & Apps Script' : 'Pengaturan Sumber Data'}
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

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void logout(config);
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
