import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Orbit, Radio, ShieldCheck, Zap } from 'lucide-react';

interface CinematicSplashScreenProps {
  onComplete: () => void;
}

const HERO_IMAGE_URL = '/src/assets/images/cubex_orbital_hero_1797080480425.jpg';

const HANDSHAKE_STEPS = [
  {
    id: 1,
    code: '[1/4]',
    label: 'Propagating SGP4 Sun-Synchronous Orbit...',
    detail: '550 km · 97.6° SSO · PSLV Profile',
    icon: Orbit,
  },
  {
    id: 2,
    code: '[2/4]',
    label: 'Locking ISTRAC Bengaluru S-Band Link...',
    detail: 'BLR 13.03°N · 2245 MHz · Eb/N0 Check',
    icon: Radio,
  },
  {
    id: 3,
    code: '[3/4]',
    label: 'Balancing GaAs EPS Power & Li-Ion DoD...',
    detail: '29.5% Triple-Junction · Eclipse Margin',
    icon: Zap,
  },
  {
    id: 4,
    code: '[4/4]',
    label: 'Spacecraft Nominal',
    detail: 'URSC / ISTRAC Mission Workbench Ready',
    icon: ShieldCheck,
  },
];

// Deterministic starfield particles for shimmer overlay
const STAR_PARTICLES = Array.from({ length: 36 }, (_, idx) => {
  const x = ((idx * 37 + 11) % 97) + 1.5;
  const y = ((idx * 53 + 7) % 58) + 2;
  const size = idx % 5 === 0 ? 2.2 : idx % 3 === 0 ? 1.6 : 1.1;
  const delay = (idx % 7) * 0.45;
  const duration = 2.8 + (idx % 4) * 0.9;
  return { id: idx, x, y, size, delay, duration };
});

export const CinematicSplashScreen: React.FC<CinematicSplashScreenProps> = ({ onComplete }) => {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [handshakeDone, setHandshakeDone] = useState(false);
  const [imageError, setImageError] = useState(false);

  // 2.5-second precision Bus Telemetry Handshake sequence
  useEffect(() => {
    setActiveStepIndex(0);
    setHandshakeDone(false);

    const t1 = window.setTimeout(() => setActiveStepIndex(1), 625);
    const t2 = window.setTimeout(() => setActiveStepIndex(2), 1250);
    const t3 = window.setTimeout(() => setActiveStepIndex(3), 1875);
    const t4 = window.setTimeout(() => setHandshakeDone(true), 2500);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, []);

  // Keyboard shortcuts (Enter, Space, or Escape) to enter studio immediately
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onComplete]);

  const progressPct = handshakeDone ? 100 : Math.min(95, (activeStepIndex + 1) * 24);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050811] text-slate-100 overflow-y-auto select-none"
      role="dialog"
      aria-modal="true"
      aria-label="CubeX Mission Studio Initialization"
    >
      {/* Background Layer: Photorealistic Orbital CubeSat Artwork with Slow Orbital Drift */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        {!imageError ? (
          <img
            src={HERO_IMAGE_URL}
            alt="6U CubeSat with deployed gold triple-junction solar wings orbiting over a glowing blue Earth horizon and ISTRAC Bengaluru communication beam cones"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover object-center opacity-85 animate-orbital-drift"
          />
        ) : (
          <div className="w-full h-full bg-[radial-gradient(ellipse_at_bottom,_#0d2847_0%,_#071226_45%,_#050811_100%)]" />
        )}

        {/* Starfield Shimmer Layer */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none opacity-80"
          aria-hidden="true"
        >
          {STAR_PARTICLES.map((star) => (
            <circle
              key={star.id}
              cx={`${star.x}%`}
              cy={`${star.y}%`}
              r={star.size}
              fill="#e0f2fe"
              className="animate-star-shimmer"
              style={{
                animationDelay: `${star.delay}s`,
                animationDuration: `${star.duration}s`,
              }}
            />
          ))}
        </svg>

        {/* Measured Contrast Scrim for WCAG AA Legibility across entire viewport */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(5, 8, 17, 0.42) 0%, rgba(5, 8, 17, 0.78) 58%, rgba(5, 8, 17, 0.96) 100%)',
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#050811] via-[#050811]/85 to-transparent" />
      </div>

      {/* Top-Right Always-Accessible Skip/Enter Button */}
      <div className="fixed top-4 right-5 z-30">
        <button
          type="button"
          onClick={onComplete}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#081022]/90 border border-cyan-500/40 text-xs font-mono text-cyan-200 hover:bg-cyan-500/20 hover:text-white transition-colors cursor-pointer"
        >
          Enter Studio
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scroll-Safe Centered Content Stack (Guaranteed Visible on All Screen Heights) */}
      <div className="relative z-20 min-h-full w-full flex flex-col items-center justify-center px-5 py-6">
        <div className="w-full max-w-xl flex flex-col items-center text-center">
          {/* Animated Orbital Ring Emblem */}
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 mb-3 flex items-center justify-center">
            <svg
              viewBox="0 0 140 140"
              className="w-full h-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="splashRingCyan" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.95" />
                  <stop offset="50%" stopColor="#3b82f6" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.9" />
                </linearGradient>
                <linearGradient id="splashRingInner" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.3" />
                </linearGradient>
              </defs>

              <g className="origin-center animate-orbit-ring-slow">
                <ellipse
                  cx="70"
                  cy="70"
                  rx="62"
                  ry="26"
                  transform="rotate(-24 70 70)"
                  fill="none"
                  stroke="url(#splashRingCyan)"
                  strokeWidth="1.6"
                  strokeDasharray="6 4"
                />
                <circle cx="126" cy="45" r="3.6" fill="#22d3ee" />
              </g>

              <g className="origin-center animate-orbit-ring-reverse">
                <ellipse
                  cx="70"
                  cy="70"
                  rx="52"
                  ry="20"
                  transform="rotate(32 70 70)"
                  fill="none"
                  stroke="url(#splashRingInner)"
                  strokeWidth="1.2"
                />
                <circle cx="25" cy="43" r="2.8" fill="#fbbf24" />
              </g>

              <circle
                cx="70"
                cy="70"
                r="28"
                fill="rgba(7, 13, 28, 0.9)"
                stroke="rgba(56, 189, 248, 0.55)"
                strokeWidth="1.5"
              />
              <rect x="62" y="59" width="16" height="22" rx="2" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="1" />
              <rect x="43" y="64" width="16" height="12" rx="1.5" fill="#f59e0b" fillOpacity="0.9" stroke="#fde68a" strokeWidth="0.9" />
              <rect x="81" y="64" width="16" height="12" rx="1.5" fill="#f59e0b" fillOpacity="0.9" stroke="#fde68a" strokeWidth="0.9" />
              <line x1="70" y1="53" x2="70" y2="59" stroke="#22d3ee" strokeWidth="1.5" />
              <circle cx="70" cy="52" r="2" fill="#22d3ee" />
            </svg>
          </div>

          {/* Hero Title & Subtitle */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono tracking-[0.22em] text-cyan-300/95 uppercase">
              Orbital Flight Readiness Sequence
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white text-balance drop-shadow-[0_2px_20px_rgba(6,182,212,0.3)]">
              CubeX <span className="text-cyan-300">MISSION STUDIO</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/90 max-w-lg mx-auto leading-relaxed">
              ISRO URSC / ISTRAC Small-Satellite Systems &amp; Orbital Operations
            </p>
          </div>

          {/* Dark-Glass 2.5s Bus Telemetry Handshake Panel */}
          <div className="mt-4 sm:mt-5 w-full rounded-2xl bg-[#070d1c]/92 border border-cyan-500/30 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.65)] text-left">
            <div className="flex items-center justify-between text-xs font-mono mb-2.5">
              <span className="text-slate-300">Bus Telemetry Handshake</span>
              <span
                className={`tabular-nums font-semibold ${
                  handshakeDone ? 'text-emerald-400' : 'text-cyan-300'
                }`}
              >
                {handshakeDone ? '● NOMINAL · 100%' : `${progressPct}%`}
              </span>
            </div>

            <div className="h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden mb-3">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  handshakeDone
                    ? 'bg-gradient-to-r from-cyan-400 via-emerald-400 to-emerald-300'
                    : 'bg-gradient-to-r from-blue-500 via-cyan-400 to-amber-300'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="space-y-1.5">
              {HANDSHAKE_STEPS.map((step, index) => {
                const Icon = step.icon;
                const isCompleted = handshakeDone || index < activeStepIndex;
                const isCurrent = !handshakeDone && index === activeStepIndex;
                const isPending = !handshakeDone && index > activeStepIndex;

                return (
                  <div
                    key={step.id}
                    className={`flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-lg border transition-colors duration-200 ${
                      isCurrent
                        ? 'bg-cyan-500/14 border-cyan-400/50 text-white'
                        : isCompleted
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-slate-200'
                        : 'bg-[#050914]/65 border-slate-800/75 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isCompleted ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isCurrent ? 'text-cyan-300' : 'text-slate-600'
                          }`}
                        />
                      )}
                      <span className="font-mono text-xs truncate">
                        <span
                          className={`mr-1.5 font-semibold ${
                            isCompleted
                              ? 'text-emerald-400'
                              : isCurrent
                              ? 'text-cyan-300'
                              : 'text-slate-600'
                          }`}
                        >
                          {step.code}
                        </span>
                        {step.label}
                      </span>
                    </div>
                    <span
                      className={`hidden sm:inline font-mono text-[11px] shrink-0 ${
                        isPending ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      {step.detail}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Primary Glowing CTA Button */}
          <div className="mt-5 flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={onComplete}
              className={`group inline-flex items-center gap-2.5 px-7 py-3 rounded-xl font-display font-semibold text-sm tracking-wide text-white transition-all duration-200 whitespace-nowrap cursor-pointer ${
                handshakeDone
                  ? 'bg-gradient-to-r from-cyan-500 via-blue-600 to-cyan-500 shadow-[0_0_32px_rgba(6,182,212,0.55)] hover:shadow-[0_0_42px_rgba(34,211,238,0.75)] hover:scale-[1.02]'
                  : 'bg-[#0d1930]/95 border border-cyan-400/60 text-cyan-100 hover:bg-cyan-500/25'
              }`}
            >
              <span>INITIALIZE MISSION STUDIO</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>

            <div className="text-[11px] font-mono text-slate-400">
              3U · 6U · 12U Buses &nbsp;/&nbsp; PSLV SSO · SSLV · POEM &nbsp;/&nbsp; ISTRAC 5-Station Network
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
