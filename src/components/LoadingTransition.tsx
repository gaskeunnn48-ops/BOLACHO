import bolaIconUrl from '../assets/bola-icon.png';

interface LoadingTransitionProps {
  visible: boolean;
  fading: boolean;
  username: string;
  roleLabel: string;
  statusText: string;
  progressDone: boolean;
  customLogo: string | null;
  variant?: 'login' | 'logout';
  subtitle?: string;
}

export function LoadingTransition({
  visible,
  fading,
  username,
  roleLabel,
  statusText,
  progressDone,
  customLogo,
  variant = 'login',
  subtitle = 'Briefing, Overtime, Log Aplikasi CHO Fixed',
}: LoadingTransitionProps) {
  if (!visible) return null;

  const logoSrc = customLogo || bolaIconUrl;
  const isLogout = variant === 'logout';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#091836] via-[#133583] to-[#2563EB] text-white px-6 transition-all duration-300 ease-out ${
        isLogout ? 'bola-logout-in ' : ''
      }${
        fading
          ? 'opacity-0 scale-[1.02] pointer-events-none'
          : 'opacity-100 scale-100'
      }`}
    >
      {/* Ambient BOLA circles */}
      <div className="pointer-events-none absolute -top-24 -right-20 w-80 h-80 rounded-full bg-white/10 blur-sm" />
      <div className="pointer-events-none absolute -bottom-28 -left-24 w-96 h-96 rounded-full bg-[#60A5FA]/15 blur-xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] rounded-full bg-white/5 blur-3xl" />

      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full">
        {/* Floating BOLA Emblem + Spinning Orbital Ring */}
        <div className="relative w-40 h-40 sm:w-44 sm:h-44 flex items-center justify-center bola-float">
          <svg
            viewBox="0 0 200 200"
            className={`pointer-events-none absolute inset-0 w-full h-full ${
              isLogout ? 'bola-orbit-spin-reverse' : 'bola-orbit-spin'
            }`}
            fill="none"
          >
            <ellipse
              cx="100"
              cy="100"
              rx="88"
              ry="34"
              transform="rotate(-22 100 100)"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="2"
            />
            <ellipse
              cx="100"
              cy="100"
              rx="88"
              ry="34"
              transform="rotate(38 100 100)"
              stroke="rgba(147,197,253,0.35)"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
            <circle cx="176" cy="64" r="4" fill="#93C5FD" />
            <circle cx="24" cy="136" r="3" fill="rgba(255,255,255,0.85)" />
          </svg>

          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full p-2 bg-white/20 backdrop-blur-sm shadow-[0_0_50px_rgba(255,255,255,0.38)] flex items-center justify-center">
            <img
              src={logoSrc}
              alt="BOLA Loading"
              className="w-full h-full rounded-full object-cover shadow-inner"
            />
          </div>
        </div>

        <h2 className="mt-4 text-2xl font-extrabold tracking-[0.16em] leading-none">
          BOLA
        </h2>
        <p className="mt-1.5 text-xs text-blue-100/85 font-medium">
          {subtitle}
        </p>

        {/* User greeting badge */}
        <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 border border-white/20 backdrop-blur-sm text-[11px] font-semibold text-white">
          <span
            className={`w-2 h-2 rounded-full animate-pulse ${
              isLogout ? 'bg-sky-300' : 'bg-emerald-400'
            }`}
          />
          <span>
            {isLogout ? 'Sampai jumpa,' : 'Selamat datang,'}{' '}
            <strong>{username}</strong> · {roleLabel}
          </span>
        </div>

        {/* Smooth Progress Bar */}
        <div className="mt-6 w-full max-w-[260px]">
          <div className="relative h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
            {progressDone ? (
              <div className="h-full w-full rounded-full bg-gradient-to-r from-[#93C5FD] via-white to-[#34D399] transition-all duration-300" />
            ) : (
              <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-transparent via-white to-[#93C5FD] bola-progress-sweep" />
            )}
          </div>
          <p className="mt-2.5 text-[11px] font-medium text-blue-100/90">
            {statusText}
          </p>
        </div>
      </div>
    </div>
  );
}
