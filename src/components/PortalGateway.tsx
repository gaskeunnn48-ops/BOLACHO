import { ArrowRight, Building2 } from 'lucide-react';
import bolaIconUrl from '../assets/bola-icon.png';
import type { ChoUnit } from '../types/dashboard';

interface PortalGatewayProps {
  onSelectUnit: (unit: ChoUnit) => void;
  customLogo: string | null;
}

const PORTAL_MODULES = [
  { num: '01', title: 'Briefing', subtitle: 'Materi' },
  { num: '02', title: 'Overtime', subtitle: 'Jam lembur CHO' },
  { num: '03', title: 'Log Aplikasi', subtitle: 'Gangguan dan downtime' },
  { num: '04', title: 'Pansol', subtitle: 'Dokumen dan tindak lanjut' },
];

function MobileSignalIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="4.5" y="4" width="9.5" height="16" rx="2" />
      <path d="M8.5 7.5h1.5" />
      <circle cx="9.25" cy="16.5" r="0.65" fill="currentColor" />
      <path d="M16.5 9.5a3.5 3.5 0 0 1 0 5" />
      <path d="M19 7.2a6.8 6.8 0 0 1 0 9.6" />
    </svg>
  );
}

export function PortalGateway({ onSelectUnit, customLogo }: PortalGatewayProps) {
  const logoSrc = customLogo || bolaIconUrl;

  const units: Array<{
    id: ChoUnit;
    label: string;
    description: string;
    renderIcon: () => JSX.Element;
  }> = [
    {
      id: 'fixed',
      label: 'CHO Fixed',
      description: 'Briefing, overtime, log gangguan aplikasi, dan Pansol',
      renderIcon: () => <Building2 className="w-5 h-5" />,
    },
    {
      id: 'mobile',
      label: 'CHO Mobile',
      description: 'Briefing, overtime, log gangguan aplikasi, dan Pansol',
      renderIcon: () => <MobileSignalIcon className="w-5 h-5" />,
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#EAF1FD] via-[#F5F8FF] to-[#E5EEFC] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[900px] bg-white rounded-3xl shadow-[0_24px_60px_-15px_rgba(15,31,61,0.16)] border border-white/80 overflow-hidden grid grid-cols-1 md:grid-cols-[44%_56%]">
        {/* Left Dark-Navy Showcase Panel */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#071430] via-[#0B1F4B] to-[#143B87] text-white p-7 sm:p-9 flex flex-col justify-between min-h-[380px] md:min-h-[470px]">
          {/* Decorative Concentric Circles in bottom-right */}
          <div className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full border border-white/[0.06]" />
          <div className="pointer-events-none absolute -bottom-16 -right-16 w-52 h-52 rounded-full border border-white/[0.06]" />
          <div className="pointer-events-none absolute -bottom-8 -right-8 w-32 h-32 rounded-full border border-white/[0.06]" />

          {/* Top Brand + Hero Copy */}
          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl overflow-hidden shadow-md ring-1 ring-white/15 bg-white/10 shrink-0">
                <img
                  src={logoSrc}
                  alt="BOLA Logo"
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="text-sm font-extrabold tracking-[0.22em] text-white">
                BOLA
              </span>
            </div>

            <h1 className="mt-6 text-[23px] sm:text-[26px] font-extrabold tracking-tight leading-snug text-white">
              Satu portal untuk CHO.
            </h1>
            <p className="mt-2 text-xs text-blue-100/75 leading-relaxed">
              Pantau briefing, overtime, log gangguan aplikasi, dan Pansol.
            </p>
          </div>

          {/* 4 Numbered Module Highlights */}
          <div className="relative z-10 mt-7 space-y-3.5">
            {PORTAL_MODULES.map((item) => (
              <div key={item.num} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/[0.08] border border-white/[0.12] flex items-center justify-center text-[10.5px] font-bold text-blue-100/90 shrink-0">
                  {item.num}
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="text-xs font-bold text-white">{item.title}</div>
                  <div className="text-[11px] text-blue-200/65 mt-0.5">
                    {item.subtitle}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right White Unit-Selection Panel */}
        <div className="bg-white p-7 sm:p-10 flex flex-col justify-center">
          <div>
            <h2 className="text-xl font-extrabold text-[#0F1F3D] tracking-tight">
              Pilih unit CHO
            </h2>
            <p className="mt-1 text-xs text-slate-400 font-medium">
              Pilih salah satu untuk membuka portal CHO.
            </p>
          </div>

          <div className="mt-6 space-y-3.5">
            {units.map((unit) => (
              <button
                key={unit.id}
                type="button"
                onClick={() => onSelectUnit(unit.id)}
                className="group w-full text-left rounded-2xl border border-slate-200/85 hover:border-[#2563EB]/50 bg-white hover:bg-[#F9FBFF] hover:shadow-[0_12px_30px_-12px_rgba(37,99,235,0.22)] transition-all duration-200 p-4 sm:p-5 flex items-center gap-4 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/35"
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#3B48C4] to-[#24329E] text-white shadow-[0_8px_20px_-6px_rgba(45,62,188,0.55)] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                  {unit.renderIcon()}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-extrabold text-[#0F1F3D]">
                    {unit.label}
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-slate-500 leading-snug">
                    {unit.description}
                  </p>
                </div>

                <div className="w-8 h-8 rounded-full border border-slate-200/90 group-hover:border-[#2563EB] group-hover:bg-[#EFF6FF] flex items-center justify-center text-[#0F1F3D] group-hover:text-[#1D4ED8] transition shrink-0">
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
