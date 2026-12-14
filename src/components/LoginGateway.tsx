import React, { useState } from 'react';
import {
  ArrowLeft,
  Clock3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Lock,
  MessageSquareMore,
  User,
} from 'lucide-react';
import bolaIconUrl from '../assets/bola-icon.png';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import { useToast } from '../context/ToastContext';
import type { UserRole } from '../types/dashboard';
import { UNIT_META } from '../utils/units';

interface LoginGatewayProps {
  onBackToPortal?: () => void;
}

function inferRoleFromUsername(username: string): UserRole {
  const lower = username.trim().toLowerCase();
  if (lower.includes('view') || lower === 'fixed') return 'view';
  if (lower.includes('input') || lower.includes('operator')) return 'input';
  return 'admin';
}

export function LoginGateway({ onBackToPortal }: LoginGatewayProps) {
  const { activeUnit, config, customLogo } = useDashboard();
  const { loginDemo, loginLive, loginLegacyCsv } = useAuth();
  const { showToast } = useToast();
  const unitMeta = UNIT_META[activeUnit];

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const logoSrc = customLogo || bolaIconUrl;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (config.dataMode === 'live-gas') {
      if (!config.webhookUrl) {
        setError('URL Apps Script (/exec) belum diatur.');
        return;
      }
      if (!username.trim() || !password) {
        setError('Username dan password wajib diisi pada mode Apps Script.');
        return;
      }
      setSubmitting(true);
      try {
        await loginLive(config, username.trim(), password, rememberMe, activeUnit);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal masuk ke dashboard.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const cleanName = username.trim() || 'Admin';
    const inferredRole = inferRoleFromUsername(cleanName);
    if (config.dataMode === 'demo') {
      loginDemo(inferredRole, cleanName, rememberMe);
    } else {
      loginLegacyCsv(inferredRole, cleanName, rememberMe);
    }
  };



  return (
    <div className="min-h-screen bg-gradient-to-br from-[#E6F0FD] via-[#F4F8FF] to-[#E2EDFC] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[860px] bg-white rounded-3xl shadow-[0_24px_60px_-15px_rgba(29,78,216,0.18)] border border-white/80 overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* Left Royal-Blue Brand Showcase Panel (Matching Mockup) */}
        <div
          className={`relative overflow-hidden bg-gradient-to-br ${
            activeUnit === 'mobile'
              ? 'from-[#15457A] via-[#2464A8] to-[#3787CE]'
              : 'from-[#1D4ED8] via-[#2563EB] to-[#3B82F6]'
          } text-white p-7 sm:p-8 flex flex-col justify-between min-h-[380px] md:min-h-[470px]`}
        >
          {/* Soft ambient circles matching mockup */}
          <div className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-60 h-60 rounded-full bg-white/10 blur-2xl" />

          {/* Top-left title */}
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-none">
                BOLA
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10.5px] font-bold tracking-wide text-white">
                {unitMeta.shortLabel}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] sm:text-xs text-blue-100/90 font-medium">
              {unitMeta.subtitle}
            </p>
          </div>

          {/* Center Glowing Orbital Emblem */}
          <div className="relative z-10 my-3 flex items-center justify-center">
            <div className="relative w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center">
              {/* Tilted Orbital Ring SVG */}
              <svg
                viewBox="0 0 200 200"
                className="pointer-events-none absolute inset-0 w-full h-full"
                fill="none"
              >
                <ellipse
                  cx="100"
                  cy="100"
                  rx="90"
                  ry="32"
                  transform="rotate(-22 100 100)"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="1.8"
                />
                {/* Sparkles */}
                <path
                  d="M154 34l2.5 5.5 5.5 2.5-5.5 2.5-2.5 5.5-2.5-5.5-5.5-2.5 5.5-2.5z"
                  fill="rgba(255,255,255,0.85)"
                />
                <path
                  d="M34 148l1.8 4 4 1.8-4 1.8-1.8 4-1.8-4-4-1.8 4-1.8z"
                  fill="rgba(255,255,255,0.75)"
                />
                <rect
                  x="156"
                  y="124"
                  width="11"
                  height="11"
                  rx="3"
                  transform="rotate(20 156 124)"
                  fill="rgba(255,255,255,0.35)"
                />
              </svg>

              {/* Glowing circular BOLA badge */}
              <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full p-2 bg-white/25 backdrop-blur-sm shadow-[0_0_45px_rgba(255,255,255,0.38)] flex items-center justify-center">
                <img
                  src={logoSrc}
                  alt="BOLA Emblem"
                  className="w-full h-full rounded-full object-cover shadow-inner"
                />
              </div>
            </div>
          </div>

          {/* Bottom 3 Frosted Glass Feature Cards */}
          <div className="relative z-10 grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 px-2.5 py-2.5 flex flex-col items-center justify-center text-center gap-1.5">
              <MessageSquareMore className="w-4 h-4 text-white" />
              <span className="text-[11px] font-semibold text-white">
                Briefing
              </span>
            </div>
            <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 px-2.5 py-2.5 flex flex-col items-center justify-center text-center gap-1.5">
              <Clock3 className="w-4 h-4 text-white" />
              <span className="text-[11px] font-semibold text-white">
                Overtime
              </span>
            </div>
            <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 px-2.5 py-2.5 flex flex-col items-center justify-center text-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-white" />
              <span className="text-[11px] font-semibold text-white">
                Log Aplikasi
              </span>
            </div>
          </div>
        </div>

        {/* Right Clean White Login Form Panel */}
        <div className="relative bg-white p-7 sm:p-9 flex flex-col justify-center">
          {onBackToPortal && (
            <button
              type="button"
              onClick={onBackToPortal}
              className="self-start mb-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F1F6FE] hover:bg-[#E1ECFD] text-[#1D4ED8] text-[11px] font-bold transition"
            >
              <ArrowLeft className="w-3 h-3" />
              Kembali ke Portal
            </button>
          )}

          {/* Centered Circular Icon + Brand Title */}
          <div className="flex flex-col items-center text-center">
            <div className="w-14 h-14 rounded-full bg-[#EAF2FF] p-1.5 flex items-center justify-center shadow-sm">
              <img
                src={logoSrc}
                alt="BOLA Logo"
                className="w-full h-full rounded-full object-cover"
              />
            </div>
            <div className="mt-3 flex items-center gap-1.5">
              <h2 className="text-lg font-extrabold text-[#0F1F3D] tracking-tight">
                BOLA
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-[#E6F0FD] text-[#1D4ED8] text-[10px] font-bold">
                {unitMeta.shortLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {unitMeta.subtitle}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {/* Username */}
            <div>
              <label
                htmlFor="loginUsername"
                className="block text-[11px] font-bold text-[#0F1F3D] mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="loginUsername"
                  name="loginUsername"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username"
                  autoComplete="username"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F8FAFD] border border-[#DDE6F4] text-xs text-[#0F1F3D] placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 transition"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="loginPassword"
                  className="block text-[11px] font-bold text-[#0F1F3D]"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      config.dataMode === 'live-gas'
                        ? 'Hubungi Administrator CHO untuk reset password melalui menu Kelola User.'
                        : 'Pada mode Live Sheet / Demo Lokal, Anda bisa langsung klik Login.',
                      'info'
                    )
                  }
                  className="text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
                >
                  Lupa Password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="loginPassword"
                  name="loginPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-[#F8FAFD] border border-[#DDE6F4] text-xs text-[#0F1F3D] placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 transition"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#1D4ED8] transition"
                >
                  {showPassword ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Remember me */}
            <div className="flex items-center gap-2">
              <input
                id="loginRememberMe"
                name="loginRememberMe"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-[#CBD8EC] text-[#2563EB] focus:ring-[#2563EB]"
              />
              <label
                htmlFor="loginRememberMe"
                className="text-[11px] font-medium text-slate-600 select-none cursor-pointer"
              >
                Ingat saya
              </label>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#1D4ED8] disabled:opacity-70 text-white font-bold text-xs shadow-md shadow-blue-600/20 inline-flex items-center justify-center gap-2 transition"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Memverifikasi akun...</span>
                </>
              ) : (
                'Login'
              )}
            </button>
          </form>

        </div>
      </div>
    </div>
  );
}
