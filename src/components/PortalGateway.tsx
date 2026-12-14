import { ArrowRight, Building2, ShieldCheck, Smartphone } from 'lucide-react';
import bolaIconUrl from '../assets/bola-icon.png';
import type { ChoUnit } from '../types/dashboard';
import { UNIT_META } from '../utils/units';

interface PortalGatewayProps {
  onSelectUnit: (unit: ChoUnit) => void;
  customLogo: string | null;
}

const FEATURE_PILLS = ['Briefing', 'Overtime', 'Log Aplikasi', 'Pansol'];

export function PortalGateway({ onSelectUnit, customLogo }: PortalGatewayProps) {
  const logoSrc = customLogo || bolaIconUrl;

  const cards: Array<{
    unit: ChoUnit;
    icon: typeof Building2;
    badge: string;
    gradientClass: string;
    iconWrapClass: string;
    pillClass: string;
    ctaClass: string;
  }> = [
    {
      unit: 'fixed',
      icon: Building2,
      badge: 'Unit Fixed Network',
      gradientClass: 'from-[#102B63] via-[#1D4ED8] to-[#2563EB]',
      iconWrapClass: 'bg-[#E6F0FD] text-[#1D4ED8] border-[#CFE0FC]',
      pillClass: 'bg-[#F0F6FF] text-[#1E3A8A] border-[#D8E7FE]',
      ctaClass:
        'bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#2563EB] group-hover:from-[#16387D] group-hover:to-[#1D4ED8]',
    },
    {
      unit: 'mobile',
      icon: Smartphone,
      badge: 'Unit Mobile Network',
      gradientClass: 'from-[#15457A] via-[#2464A8] to-[#3787CE]',
      iconWrapClass: 'bg-[#E5F2FB] text-[#1B5591] border-[#C8E1F6]',
      pillClass: 'bg-[#EFF7FD] text-[#15457A] border-[#D1E6F9]',
      ctaClass:
        'bg-gradient-to-r from-[#15457A] via-[#2464A8] to-[#3787CE] group-hover:from-[#123B69] group-hover:to-[#2464A8]',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#E6F0FD] via-[#F4F8FF] to-[#E2EDFC] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[920px] bg-white/95 backdrop-blur-sm rounded-3xl shadow-[0_24px_60px_-15px_rgba(29,78,216,0.18)] border border-white/80 overflow-hidden p-6 sm:p-9">
        {/* Top Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-full bg-[#EAF2FF] p-1.5 shadow-sm border border-[#D4E4FC] flex items-center justify-center">
            <img
              src={logoSrc}
              alt="BOLA Logo"
              className="w-full h-full rounded-full object-cover"
            />
          </div>

          <h1 className="mt-3.5 text-xl sm:text-2xl font-extrabold text-[#0F1F3D] tracking-tight">
            BOLA — Portal Operasional CHO
          </h1>
          <p className="mt-1 text-xs sm:text-[13px] text-slate-500 font-medium max-w-md">
            Pilih unit operasional untuk masuk ke dashboard monitoring.
          </p>
        </div>

        {/* Unit Selection Cards */}
        <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {cards.map((card) => {
            const meta = UNIT_META[card.unit];
            const Icon = card.icon;
            return (
              <button
                key={card.unit}
                type="button"
                onClick={() => onSelectUnit(card.unit)}
                className="group relative text-left rounded-2xl bg-white border border-[#DCE6F5] hover:border-[#3B82F6] shadow-sm hover:shadow-[0_18px_40px_-14px_rgba(37,99,235,0.28)] transition-all duration-200 overflow-hidden flex flex-col justify-between p-5 sm:p-6 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
              >
                {/* Top gradient strip */}
                <div
                  className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${card.gradientClass}`}
                />

                <div>
                  <div className="flex items-start justify-between gap-3 pt-1">
                    <div
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shadow-xs transition-transform duration-200 group-hover:scale-105 ${card.iconWrapClass}`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full border text-[10px] font-bold tracking-wide ${card.pillClass}`}
                    >
                      {card.badge}
                    </span>
                  </div>

                  <h2 className="mt-4 text-lg font-extrabold text-[#0F1F3D] tracking-tight">
                    {meta.shortLabel}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {meta.description}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {FEATURE_PILLS.map((pill) => (
                      <span
                        key={pill}
                        className="px-2 py-0.5 rounded-full bg-slate-50 border border-slate-200/80 text-[10px] font-semibold text-slate-600"
                      >
                        {pill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-400">
                    Klik untuk login ke unit ini
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-white text-[11px] font-bold shadow-sm transition ${card.ctaClass}`}
                  >
                    Masuk ke {meta.shortLabel}
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer note */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] text-slate-500 text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
          <span>
            Satu sistem BOLA dengan database &amp; notifikasi terpisah per unit operasional.
          </span>
        </div>
      </div>
    </div>
  );
}
