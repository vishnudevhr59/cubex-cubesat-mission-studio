import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  BatteryCharging,
  Binary,
  BookOpen,
  Box,
  Clock,
  Compass,
  Crosshair,
  Link2,
  Magnet,
  Orbit,
  Radio,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { OrbitalViewport3D, type OrbitalLiveTelemetry } from '../components/three/OrbitalViewport3D';
import {
  FORM_FACTOR_SPECS,
  INDIAN_LAUNCH_PROFILES,
  buildCCSDSPacket,
} from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';
import type { BusPowerMode, CubeSatFormFactor, IndianLaunchProfileId } from '../types/mission';

type StudioTabId = 'orbit-istrac' | 'eps-power' | 'adcs-leos' | 'ccsds-tm';

const BUS_FACTORS: CubeSatFormFactor[] = ['3U', '6U', '12U'];
const LAUNCH_PRESETS: Array<{ id: IndianLaunchProfileId; shortLabel: string; sub: string }> = [
  { id: 'pslv-sso', shortLabel: 'PSLV 500 km SSO', sub: '97.4°' },
  { id: 'sslv-leo', shortLabel: 'SSLV 450 km LEO', sub: '37.2°' },
  { id: 'poem-platform', shortLabel: 'POEM 380 km', sub: '55.0°' },
  { id: 'bas-spadex', shortLabel: 'BAS-1 / SpaDeX', sub: '400 km · 51.6°' },
];
const BUS_MODES: BusPowerMode[] = ['Nominal', 'Payload Imaging', 'Eclipse Safe Mode'];
const CCSDS_APIDS = ['0x010', '0x024', '0x040', '0x07F'];

const STATION_COLORS: Record<string, string> = {
  BLR: '#10b981',
  LKO: '#06b6d4',
  MAU: '#a855f7',
  BRU: '#f59e0b',
  SVL: '#3b82f6',
};

function formatCountdown(minutesDelta: number): string {
  const totalSec = Math.max(0, Math.round(minutesDelta * 60));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  }
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

function formatSimClock(minutes: number): string {
  const totalSec = Math.max(0, Math.round(minutes * 60));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `T+${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatShortTime(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `T+${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
}

export const MissionOverviewModule: React.FC = () => {
  const {
    activeMission,
    orbitMetrics,
    powerAnalysis,
    adcsAnalysis,
    groundPasses,
    setActiveModule,
    setFormFactor,
    setLaunchProfile,
    setAntennaBand,
    updateMission,
  } = useMission();

  const [studioTab, setStudioTab] = useState<StudioTabId>('orbit-istrac');
  const [speedPreset, setSpeedPreset] = useState<1 | 10 | 60>(10);
  const [scrubMinute, setScrubMinute] = useState<number | null>(null);
  const [jumpTarget, setJumpTarget] = useState<{ minute: number; nonce: number } | null>(null);
  const [seqCount, setSeqCount] = useState<number>(2048);

  const [liveTelemetry, setLiveTelemetry] = useState<OrbitalLiveTelemetry>({
    elapsedMinutes: 0,
    lat: 13.03,
    lon: 77.51,
    isSunlit: true,
    activeStation: null,
    activeStationCode: null,
    elevationDeg: null,
    azimuthDeg: null,
    dopplerKhz: null,
    ebN0Db: null,
    linkMarginDb: null,
    instantSolarW: activeMission.power.solarPeakGenerationW * activeMission.power.solarEfficiencyFactor,
    instantLoadW: powerAnalysis.avgTotalConsumptionW,
    solarWingAngleDeg: 0,
    spadexRangeM: null,
  });

  const ffSpec = FORM_FACTOR_SPECS[activeMission.formFactor];
  const launchProf = INDIAN_LAUNCH_PROFILES[activeMission.orbit.launchProfile];

  const blrPasses = useMemo(
    () => groundPasses.filter((p) => p.stationCode === 'BLR'),
    [groundPasses]
  );
  const blrWorstMargin = useMemo(
    () => (blrPasses.length > 0 ? Math.min(...blrPasses.map((p) => p.linkMarginDb)) : null),
    [blrPasses]
  );

  const currentSimMinute = scrubMinute ?? liveTelemetry.elapsedMinutes;

  // All 5 ISTRAC stations quick-jump targets (Bengaluru Peenya, Lucknow, Mauritius, Brunei, Svalbard)
  const quickJumpPasses = useMemo(() => {
    const stations = [
      { code: 'BLR', label: 'Bengaluru (Peenya)' },
      { code: 'LKO', label: 'Lucknow' },
      { code: 'MAU', label: 'Mauritius' },
      { code: 'BRU', label: 'Brunei' },
      { code: 'SVL', label: 'Svalbard' },
    ] as const;
    return stations.map((st) => {
      const upcoming =
        groundPasses.find((p) => p.stationCode === st.code && p.losMinute >= currentSimMinute) ??
        groundPasses.find((p) => p.stationCode === st.code) ??
        null;
      return {
        ...st,
        pass: upcoming,
      };
    });
  }, [groundPasses, currentSimMinute]);

  // Active & next upcoming pass for the Pass Countdown Ribbon
  const passRibbonStatus = useMemo(() => {
    const active = groundPasses.find(
      (p) => currentSimMinute >= p.aosMinute && currentSimMinute <= p.losMinute
    );
    const next =
      groundPasses.find((p) => p.aosMinute > currentSimMinute) ??
      groundPasses[0] ??
      null;
    const upcomingList = groundPasses
      .filter((p) => p.losMinute >= currentSimMinute)
      .slice(0, 4);
    return { active: active ?? null, next, upcomingList };
  }, [groundPasses, currentSimMinute]);

  const jumpToMinute = (minute: number) => {
    setScrubMinute(null);
    setJumpTarget((prev) => ({ minute, nonce: (prev?.nonce ?? 0) + 1 }));
  };

  const handleScrubChange = (val: number) => {
    setScrubMinute(val);
    setJumpTarget((prev) => ({ minute: val, nonce: (prev?.nonce ?? 0) + 1 }));
  };

  const spacecraftNominal =
    powerAnalysis.status === 'Nominal' &&
    adcsAnalysis.saturationRisk === 'Nominal' &&
    (blrWorstMargin === null || blrWorstMargin >= 0);

  const spacecraftAlert =
    powerAnalysis.status === 'Deficit' ||
    adcsAnalysis.saturationRisk === 'Saturated' ||
    (blrWorstMargin !== null && blrWorstMargin < 0);

  const ccsdsPacket = useMemo(
    () =>
      buildCCSDSPacket(
        activeMission,
        activeMission.adcs.ccsdsApidHex,
        seqCount,
        powerAnalysis,
        adcsAnalysis
      ),
    [activeMission, seqCount, powerAnalysis, adcsAnalysis]
  );

  const adcsChartData = useMemo(
    () =>
      adcsAnalysis.timeline.map((pt) => ({
        minute: pt.minute,
        saturationPct: pt.saturationPct,
        pointingArcsec: pt.pointingErrorArcsec,
      })),
    [adcsAnalysis.timeline]
  );

  const stationMarginSummary = useMemo(() => {
    const map = new Map<string, { code: string; bestMargin: number; passes: number }>();
    for (const p of groundPasses) {
      const cur = map.get(p.stationCode);
      if (!cur) {
        map.set(p.stationCode, { code: p.stationCode, bestMargin: p.linkMarginDb, passes: 1 });
      } else {
        cur.bestMargin = Math.max(cur.bestMargin, p.linkMarginDb);
        cur.passes += 1;
      }
    }
    return Array.from(map.values());
  }, [groundPasses]);

  return (
    <div className="space-y-5">
      {/* Top Interactive Command & Health Bar */}
      <div className="bg-[#0a1020] border border-slate-800/95 rounded-xl p-4 lg:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          {/* Mission Identity & Unmistakable Color-Coded Health Badges */}
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="text-cyan-300 font-semibold">{activeMission.designation}</span>
              <span className="text-slate-600" aria-hidden="true">/</span>
              <span className="text-slate-400">{ffSpec.dimensionsCm}</span>
              <span className="text-slate-600" aria-hidden="true">/</span>
              <span className="text-slate-400">{launchProf.name}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl lg:text-[26px] font-display font-bold text-white tracking-tight text-balance">
                {activeMission.name}
              </h1>

              {/* High-Contrast Text-First Health Indicators (NOMINAL / ECLIPSE / PASS ACTIVE) */}
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-semibold">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border ${
                    spacecraftAlert
                      ? 'bg-rose-950/60 border-rose-500/55 text-rose-300'
                      : spacecraftNominal
                      ? 'bg-emerald-950/55 border-emerald-500/50 text-emerald-300'
                      : 'bg-amber-950/55 border-amber-500/50 text-amber-300'
                  }`}
                >
                  <span>{spacecraftAlert ? '✖' : spacecraftNominal ? '●' : '▲'}</span>
                  <span>{spacecraftAlert ? 'MARGIN ALERT' : spacecraftNominal ? 'NOMINAL' : 'MARGINAL'}</span>
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border ${
                    liveTelemetry.isSunlit
                      ? 'bg-amber-950/45 border-amber-500/45 text-amber-200'
                      : 'bg-indigo-950/65 border-indigo-400/55 text-indigo-200'
                  }`}
                >
                  {liveTelemetry.isSunlit ? (
                    <Sun className="w-3.5 h-3.5 text-amber-300" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 text-indigo-300" />
                  )}
                  <span>{liveTelemetry.isSunlit ? 'SUNLIT' : 'ECLIPSE'}</span>
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border ${
                    liveTelemetry.activeStationCode
                      ? 'bg-emerald-950/65 border-emerald-400/60 text-emerald-200'
                      : 'bg-slate-900/90 border-slate-700 text-slate-400'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>
                    {liveTelemetry.activeStationCode
                      ? `PASS ACTIVE · ${liveTelemetry.activeStationCode}`
                      : 'NO PASS'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Primary Studio Shortcut Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModule('designer3d')}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#10192e] border border-slate-700 hover:border-cyan-500/50 hover:text-white rounded-lg transition-colors whitespace-nowrap"
            >
              <Box className="w-3.5 h-3.5 text-cyan-400" />
              3D Bus CAD
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('avionics-twin')}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-purple-200 bg-purple-500/15 border border-purple-500/40 hover:bg-purple-500/25 rounded-lg transition-colors whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 text-purple-400" />
              Avionics &amp; Twin
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('vv-ccsds')}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-200 bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 rounded-lg transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              V&amp;V &amp; CCSDS
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('knowledge')}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-200 bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 rounded-lg transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              ISRO / IN-SPACe Guide
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('ai')}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              URSC AI Copilot
            </button>
          </div>
        </div>

        {/* Interactive Bus Form Factor + Indian Orbit Preset + RF Band Control Strip */}
        <div className="pt-3.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            {/* Bus Form Factor Switcher (3U / 6U / 12U) */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400 whitespace-nowrap">Bus Size</span>
              <div className="flex items-center gap-1 p-1 bg-[#060a14] border border-slate-800 rounded-lg">
                {BUS_FACTORS.map((ff) => (
                  <button
                    key={ff}
                    type="button"
                    onClick={() => setFormFactor(ff)}
                    className={`px-3 py-1 text-xs font-mono font-semibold rounded-md transition-colors whitespace-nowrap ${
                      activeMission.formFactor === ff
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/55'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {ff}
                  </button>
                ))}
              </div>
            </div>

            {/* Indian Launch Vehicle Orbit Presets */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400 whitespace-nowrap">Orbit Preset</span>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#060a14] border border-slate-800 rounded-lg">
                {LAUNCH_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setLaunchProfile(preset.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      activeMission.orbit.launchProfile === preset.id
                        ? 'bg-blue-500/25 text-blue-100 border border-blue-400/55'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RF Band Switcher (S-Band / X-Band) */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-400 whitespace-nowrap">ISTRAC Link</span>
            <div className="flex items-center gap-1 p-1 bg-[#060a14] border border-slate-800 rounded-lg">
              {(['S-Band', 'X-Band'] as const).map((band) => (
                <button
                  key={band}
                  type="button"
                  onClick={() => setAntennaBand(band)}
                  className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap ${
                    activeMission.comms.band === band
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {band}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Hero Interactive Stage: Large 3D Earth + Satellite + ISTRAC Cones | Live Telemetry & Pass Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: Large 3D Earth + Satellite Orbit Viewport */}
        <div className="xl:col-span-8 flex flex-col gap-3">
          <div className="flex-1 min-h-[500px] lg:min-h-[540px]">
            <OrbitalViewport3D
              mission={activeMission}
              externalElapsedMinutes={scrubMinute ?? undefined}
              jumpToMinute={jumpTarget}
              speedPreset={speedPreset}
              onSpeedPresetChange={(spd) => {
                setScrubMinute(null);
                setSpeedPreset(spd);
              }}
              onTelemetryTick={setLiveTelemetry}
              minHeightClass="min-h-[500px] lg:min-h-[540px]"
            />
          </div>

          {/* Level 4: Timeline Scrubber & ISTRAC Pass Countdown Ribbon */}
          <div className="bg-[#0a1020] border border-slate-800/95 rounded-xl p-4 space-y-3.5">
            {/* Top Row: Live Pass Countdown + Uplink/Downlink Burst Activity */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-mono font-semibold text-white tabular-nums">
                    {formatSimClock(currentSimMinute)}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">/ 24:00:00</span>
                </div>

                {passRibbonStatus.active ? (
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-emerald-950/60 border border-emerald-500/50 text-xs font-mono text-emerald-200 tabular-nums">
                    <span className="font-semibold text-emerald-300">
                      AOS ACTIVE · {passRibbonStatus.active.stationCode}
                    </span>
                    <span className="text-slate-500">|</span>
                    <span>LOS in {formatCountdown(passRibbonStatus.active.losMinute - currentSimMinute)}</span>
                  </div>
                ) : passRibbonStatus.next ? (
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-900/90 border border-slate-700/80 text-xs font-mono text-slate-300 tabular-nums">
                    <span className="text-cyan-300 font-semibold">
                      NEXT AOS · {passRibbonStatus.next.stationCode}
                    </span>
                    <span className="text-slate-500">|</span>
                    <span>
                      T-{formatCountdown(
                        passRibbonStatus.next.aosMinute >= currentSimMinute
                          ? passRibbonStatus.next.aosMinute - currentSimMinute
                          : 1440 - currentSimMinute + passRibbonStatus.next.aosMinute
                      )}
                    </span>
                    <span className="text-slate-500">({passRibbonStatus.next.maxElevationDeg.toFixed(0)}° Max El)</span>
                  </div>
                ) : null}
              </div>

              {/* RF Uplink/Downlink Data Burst Indicator */}
              <div className="flex items-center gap-3 text-[11px] font-mono">
                <div className="flex items-center gap-1.5">
                  <ArrowUpDown className={`w-3.5 h-3.5 ${liveTelemetry.activeStationCode ? 'text-emerald-400' : 'text-slate-600'}`} />
                  <span className={liveTelemetry.activeStationCode ? 'text-amber-300' : 'text-slate-500'}>
                    UL {liveTelemetry.activeStationCode ? '64 kbps TC' : 'IDLE'}
                  </span>
                  <span className="text-slate-700">/</span>
                  <span className={liveTelemetry.activeStationCode ? 'text-emerald-300' : 'text-slate-500'}>
                    DL {liveTelemetry.activeStationCode ? `${(activeMission.comms.downlinkRateKbps / 1000).toFixed(1)} Mbps TM` : 'IDLE'}
                  </span>
                </div>
                {scrubMinute !== null && (
                  <button
                    type="button"
                    onClick={() => setScrubMinute(null)}
                    className="px-2.5 py-1 text-[11px] font-mono text-cyan-200 bg-cyan-500/20 border border-cyan-400/45 rounded-md hover:bg-cyan-500/30 whitespace-nowrap"
                  >
                    Resume Live
                  </button>
                )}
              </div>
            </div>

            {/* 24-Hour ISTRAC Pass Windows Track + Scrubber */}
            <div className="space-y-1.5">
              <div className="relative h-7 rounded-lg bg-[#050914] border border-slate-800/90 overflow-hidden">
                {/* 6h grid ticks */}
                {[25, 50, 75].map((pct) => (
                  <div
                    key={pct}
                    className="absolute top-0 bottom-0 w-px bg-slate-800/70 pointer-events-none"
                    style={{ left: `${pct}%` }}
                  />
                ))}

                {/* Contact window blocks across 24 hours */}
                {groundPasses.map((p) => {
                  const leftPct = (p.aosMinute / 1440) * 100;
                  const widthPct = Math.max(0.75, ((p.losMinute - p.aosMinute) / 1440) * 100);
                  const color = STATION_COLORS[p.stationCode] ?? '#06b6d4';
                  const isActive = currentSimMinute >= p.aosMinute && currentSimMinute <= p.losMinute;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      title={`${p.stationName} (${p.stationCode}) · AOS ${formatShortTime(p.aosMinute)} · ${p.durationMinutes.toFixed(1)}m · Max El ${p.maxElevationDeg.toFixed(0)}°`}
                      onClick={() => jumpToMinute((p.aosMinute + p.losMinute) / 2)}
                      className={`absolute top-1 bottom-1 rounded-sm transition-opacity ${
                        isActive ? 'opacity-100 ring-1 ring-white' : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        backgroundColor: color,
                      }}
                    />
                  );
                })}

                {/* Current time playhead */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_#38bdf8] pointer-events-none"
                  style={{ left: `${Math.min(100, Math.max(0, (currentSimMinute / 1440) * 100))}%` }}
                />
              </div>

              <input
                type="range"
                aria-label="Scrub 24-hour orbital timeline"
                min={0}
                max={1440}
                step={0.5}
                value={Number(currentSimMinute.toFixed(1))}
                onChange={(e) => handleScrubChange(Number(e.target.value))}
                className="w-full h-1.5 cursor-pointer"
              />
            </div>

            {/* 5-Station ISTRAC Quick-Lock Pass Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/70">
              <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                ISTRAC Pass Windows (Click to Lock Cone):
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {quickJumpPasses.map((item) => {
                  const color = STATION_COLORS[item.code] ?? '#06b6d4';
                  const isLocked = liveTelemetry.activeStationCode === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      disabled={!item.pass}
                      onClick={() => {
                        if (item.pass) {
                          jumpToMinute((item.pass.aosMinute + item.pass.losMinute) / 2);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded-md border transition-colors whitespace-nowrap ${
                        isLocked
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-semibold'
                          : item.pass
                          ? 'bg-[#0f172a] border-slate-700 text-slate-200 hover:border-cyan-500/55 hover:text-white'
                          : 'bg-slate-900/50 border-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.pass ? color : '#334155' }}
                      />
                      <span>{item.code}</span>
                      <span className="text-slate-400">
                        {item.pass ? `${item.pass.maxElevationDeg.toFixed(0)}°` : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: High-Visibility Live Spacecraft & ISTRAC Pass Readout Column */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          {/* Active RF Link & ISTRAC Pass Readout */}
          <div className="bg-[#0a1020] border border-slate-800/95 rounded-xl p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-semibold text-white flex items-center gap-2">
                <Radio className="w-4 h-4 text-emerald-400" />
                Live ISTRAC Ground Link
              </h2>
              <span className="text-xs font-mono text-slate-400">
                {activeMission.comms.band} · {activeMission.comms.frequencyMhz} MHz
              </span>
            </div>

            <div
              className={`rounded-lg border p-3.5 ${
                liveTelemetry.activeStationCode
                  ? 'bg-emerald-950/30 border-emerald-500/45'
                  : 'bg-[#070c18] border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-mono text-slate-300 truncate">
                  {liveTelemetry.activeStation ?? 'Awaiting Station Acquisition (AOS)'}
                </div>
                <span
                  className={`text-xs font-mono font-semibold shrink-0 ${
                    liveTelemetry.activeStationCode ? 'text-emerald-300' : 'text-slate-500'
                  }`}
                >
                  {liveTelemetry.activeStationCode ? 'LOCKED' : 'STANDBY'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 mt-3 pt-3 border-t border-slate-800/80">
                <div>
                  <div className="text-[11px] text-slate-400">Eb/N0 Margin</div>
                  <div
                    className={`text-lg font-mono font-semibold tabular-nums mt-0.5 ${
                      liveTelemetry.linkMarginDb === null
                        ? 'text-slate-500'
                        : liveTelemetry.linkMarginDb >= 3
                        ? 'text-emerald-400'
                        : liveTelemetry.linkMarginDb >= 0
                        ? 'text-amber-300'
                        : 'text-rose-400'
                    }`}
                  >
                    {liveTelemetry.linkMarginDb !== null
                      ? `${liveTelemetry.linkMarginDb >= 0 ? '+' : ''}${liveTelemetry.linkMarginDb.toFixed(1)}`
                      : '—'}
                    <span className="text-[10px] text-slate-400 ml-0.5">dB</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">El / Az</div>
                  <div className="text-lg font-mono font-semibold text-white tabular-nums mt-0.5">
                    {liveTelemetry.elevationDeg !== null
                      ? `${liveTelemetry.elevationDeg.toFixed(0)}°/${liveTelemetry.azimuthDeg ?? 0}°`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Doppler Δf</div>
                  <div className="text-lg font-mono font-semibold text-cyan-300 tabular-nums mt-0.5">
                    {liveTelemetry.dopplerKhz !== null
                      ? `${liveTelemetry.dopplerKhz >= 0 ? '+' : ''}${liveTelemetry.dopplerKhz.toFixed(1)}`
                      : '—'}
                    <span className="text-[10px] text-slate-400 ml-0.5">kHz</span>
                  </div>
                </div>
              </div>
              {liveTelemetry.activeStationCode && (
                <div className="mt-3 pt-2.5 border-t border-emerald-500/25 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-emerald-300">RF DOWNLINK BURST · {(activeMission.comms.downlinkRateKbps / 1000).toFixed(1)} Mbps</span>
                    <span className="text-amber-300">TC UPLINK · 64 kbps</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 via-cyan-400 to-emerald-400 rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(35, 55 + ((liveTelemetry.elevationDeg ?? 20) * 0.5)))}%`,
                        }}
                      />
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-amber-300 rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(92, Math.max(28, 42 + ((liveTelemetry.elevationDeg ?? 20) * 0.4)))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {activeMission.orbit.launchProfile === 'bas-spadex' && (
              <div className="rounded-lg border border-purple-500/45 bg-purple-950/25 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-purple-200 font-semibold flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-purple-400" />
                    BAS-1 / SpaDeX BDS Rendezvous
                  </span>
                  <span className="text-emerald-300">LIDAR LOCK</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                  <div>
                    <div className="text-slate-400">Rel Range</div>
                    <div className="text-white font-semibold">
                      {liveTelemetry.spadexRangeM !== null ? `${liveTelemetry.spadexRangeM.toFixed(1)} m` : '15.0 m'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Co-Orbit</div>
                    <div className="text-cyan-300 font-semibold">400 km · 51.6°</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Wing Gimbal</div>
                    <div className="text-amber-300 font-semibold">{liveTelemetry.solarWingAngleDeg.toFixed(1)}°</div>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-[#070c18] border border-slate-800">
                <div className="text-slate-400">Sub-Satellite Point</div>
                <div className="font-mono font-semibold text-white tabular-nums mt-0.5">
                  {liveTelemetry.lat.toFixed(2)}°, {liveTelemetry.lon.toFixed(2)}°
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#070c18] border border-slate-800">
                <div className="text-slate-400">Wing Articulation</div>
                <div className="font-mono font-semibold text-amber-300 tabular-nums mt-0.5">
                  {liveTelemetry.solarWingAngleDeg.toFixed(1)}° · {orbitMetrics.velocityKmS.toFixed(2)} km/s
                </div>
              </div>
            </div>
          </div>

          {/* Live GaAs EPS & ADCS Health Snapshot */}
          <div className="bg-[#0a1020] border border-slate-800/95 rounded-xl p-4 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-display font-semibold text-white flex items-center gap-2">
                  <BatteryCharging className="w-4 h-4 text-cyan-400" />
                  Live Spacecraft Bus Telemetry
                </h2>
                <span className="text-[11px] font-mono text-cyan-300">
                  {activeMission.power.busPowerMode}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                  <div className="text-[11px] text-slate-400">GaAs Array Output</div>
                  <div className="text-xl font-mono font-semibold text-amber-300 tabular-nums mt-0.5">
                    {liveTelemetry.instantSolarW.toFixed(1)}
                    <span className="text-xs text-slate-400 ml-1">W</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                    Load {liveTelemetry.instantLoadW.toFixed(1)} W
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                  <div className="text-[11px] text-slate-400">EPS Margin / DoD</div>
                  <div
                    className={`text-xl font-mono font-semibold tabular-nums mt-0.5 ${
                      powerAnalysis.status === 'Nominal'
                        ? 'text-emerald-400'
                        : powerAnalysis.status === 'Marginal'
                        ? 'text-amber-300'
                        : 'text-rose-400'
                    }`}
                  >
                    {powerAnalysis.operationalMarginPct >= 0 ? '+' : ''}
                    {powerAnalysis.operationalMarginPct}%
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                    Max DoD {powerAnalysis.depthOfDischargePct.toFixed(1)}%
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                  <div className="text-[11px] text-slate-400">LEOS Pointing / RW</div>
                  <div
                    className={`text-xl font-mono font-semibold tabular-nums mt-0.5 ${
                      adcsAnalysis.saturationRisk === 'Nominal'
                        ? 'text-purple-300'
                        : adcsAnalysis.saturationRisk === 'Approaching Saturation'
                        ? 'text-amber-300'
                        : 'text-rose-400'
                    }`}
                  >
                    {activeMission.adcs.pointingAccuracyArcsec}&Prime;
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                    RW Sat {adcsAnalysis.saturationPct}% · MTQ {activeMission.adcs.magnetorquerEnabled ? 'ON' : 'OFF'}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                  <div className="text-[11px] text-slate-400">BLR Worst Margin</div>
                  <div
                    className={`text-xl font-mono font-semibold tabular-nums mt-0.5 ${
                      blrWorstMargin === null
                        ? 'text-slate-400'
                        : blrWorstMargin >= 3
                        ? 'text-emerald-400'
                        : blrWorstMargin >= 0
                        ? 'text-amber-300'
                        : 'text-rose-400'
                    }`}
                  >
                    {blrWorstMargin !== null
                      ? `${blrWorstMargin >= 0 ? '+' : ''}${blrWorstMargin.toFixed(1)} dB`
                      : 'N/A'}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                    {blrPasses.length} BLR / {groundPasses.length} total passes
                  </div>
                </div>
              </div>
            </div>

            {/* Quick URSC AI Copilot Callout */}
            <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                Need trade-off checks or MDR export?
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('ai')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
              >
                Open URSC Copilot <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* High-Visibility 4-Tab Interactive Subsystem Deck */}
      <div className="bg-[#0a1020] border border-slate-800/95 rounded-xl overflow-hidden">
        {/* Subsystem Tab Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3 pb-3 border-b border-slate-800 bg-[#070c18]">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Spacecraft Subsystem Views">
            {[
              { id: 'orbit-istrac' as StudioTabId, label: 'ORBIT & ISTRAC PASSES', icon: Orbit },
              { id: 'eps-power' as StudioTabId, label: 'EPS POWER BUDGET', icon: BatteryCharging },
              { id: 'adcs-leos' as StudioTabId, label: 'ADCS & LEOS SENSORS', icon: Compass },
              { id: 'ccsds-tm' as StudioTabId, label: 'CCSDS TELEMETRY', icon: Binary },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = studioTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStudioTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 text-xs font-mono font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400/55 text-cyan-200'
                      : 'bg-transparent border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              setActiveModule(
                studioTab === 'orbit-istrac'
                  ? 'comms'
                  : studioTab === 'eps-power'
                  ? 'power'
                  : studioTab === 'adcs-leos'
                  ? 'adcs'
                  : 'vv-ccsds'
              )
            }
            className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
          >
            Open Full Deep Analyzer <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Tab Content Panels */}
        <div className="p-5">
          {/* TAB 1: ORBIT & ISTRAC PASSES */}
          {studioTab === 'orbit-istrac' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-display font-semibold text-white">
                    24-Hour ISTRAC Access Passes (Click any pass to illuminate 3D cone)
                  </h3>
                  <span className="text-xs font-mono text-slate-400">
                    {groundPasses.length} passes · ≥ 10° El
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="pb-2 font-medium">Station</th>
                        <th className="pb-2 font-medium">AOS</th>
                        <th className="pb-2 font-medium text-right">Duration</th>
                        <th className="pb-2 font-medium text-right">Max El / Az</th>
                        <th className="pb-2 font-medium text-right">Δf Max</th>
                        <th className="pb-2 font-medium text-right">Eb/N0 Margin</th>
                        <th className="pb-2 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                      {groundPasses.slice(0, 8).map((p) => (
                        <tr key={p.id} className="hover:bg-slate-800/35 transition-colors">
                          <td className="py-2.5 font-sans font-semibold text-white">{p.stationCode}</td>
                          <td className="py-2.5 text-slate-300">{formatShortTime(p.aosMinute)}</td>
                          <td className="py-2.5 text-right text-slate-300">{p.durationMinutes.toFixed(1)}m</td>
                          <td className="py-2.5 text-right text-slate-200">
                            {p.maxElevationDeg.toFixed(0)}° / {p.azimuthAtMaxElDeg.toFixed(0)}°
                          </td>
                          <td className="py-2.5 text-right text-slate-400">±{p.maxDopplerKhz} kHz</td>
                          <td
                            className={`py-2.5 text-right font-semibold ${
                              p.linkStatus === 'Positive'
                                ? 'text-emerald-400'
                                : p.linkStatus === 'Marginal'
                                ? 'text-amber-300'
                                : 'text-rose-400'
                            }`}
                          >
                            {p.linkMarginDb >= 0 ? '+' : ''}
                            {p.linkMarginDb.toFixed(1)} dB
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => jumpToMinute((p.aosMinute + p.losMinute) / 2)}
                              className="px-2 py-0.5 text-[11px] font-mono text-cyan-300 bg-cyan-500/15 border border-cyan-500/35 rounded hover:bg-cyan-500/25"
                            >
                              Track
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="xl:col-span-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-display font-semibold text-white">
                    Peak Eb/N0 Link Margin by ISTRAC Station
                  </h3>
                  <span className="text-xs font-mono text-emerald-400">Req ≥ +3.0 dB</span>
                </div>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stationMarginSummary} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="code" stroke="#64748b" tick={{ fontSize: 11, fill: '#cbd5e1' }} />
                      <YAxis stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}dB`} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0b1222',
                          borderColor: '#1e293b',
                          fontSize: '12px',
                          borderRadius: '8px',
                        }}
                        formatter={(v: unknown) => [`${Number(v).toFixed(1)} dB`, 'Peak Margin']}
                      />
                      <ReferenceLine y={3} stroke="#10b981" strokeDasharray="4 4" />
                      <Bar dataKey="bestMargin" radius={[6, 6, 0, 0]}>
                        {stationMarginSummary.map((entry) => (
                          <Cell
                            key={entry.code}
                            fill={
                              entry.bestMargin >= 3
                                ? '#10b981'
                                : entry.bestMargin >= 0
                                ? '#f59e0b'
                                : '#f43f5e'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EPS POWER BUDGET */}
          {studioTab === 'eps-power' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-display font-semibold text-white">
                    GaAs Triple-Junction Solar Generation &amp; Li-Ion Battery SoC Curve
                  </h3>
                  <p className="text-xs text-slate-400">
                    Switch spacecraft Bus Power Modes live to evaluate sunlit generation vs. eclipse Depth-of-Discharge
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#060a14] border border-slate-800 rounded-lg">
                  {BUS_MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        updateMission((prev) => ({
                          ...prev,
                          power: { ...prev.power, busPowerMode: mode },
                        }))
                      }
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        activeMission.power.busPowerMode === mode
                          ? 'bg-cyan-500/25 border border-cyan-400/50 text-cyan-200'
                          : 'text-slate-400 hover:text-white border border-transparent'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-8 h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={powerAnalysis.orbitTimeline.slice(0, 96)}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="solarGenGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="socGradTab" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="minute" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}m`} />
                      <YAxis yAxisId="w" stroke="#f59e0b" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}W`} />
                      <YAxis yAxisId="soc" orientation="right" domain={[0, 100]} stroke="#06b6d4" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}%`} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0b1222',
                          borderColor: '#1e293b',
                          fontSize: '12px',
                          borderRadius: '8px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Area yAxisId="w" type="monotone" dataKey="generationW" name="GaAs Solar (W)" stroke="#f59e0b" fill="url(#solarGenGrad)" strokeWidth={2} />
                      <Area yAxisId="w" type="monotone" dataKey="consumptionW" name="Bus Load (W)" stroke="#f43f5e" fill="none" strokeWidth={1.6} />
                      <Area yAxisId="soc" type="monotone" dataKey="socPct" name="Battery SoC (%)" stroke="#06b6d4" fill="url(#socGradTab)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="xl:col-span-4 space-y-2.5">
                  {powerAnalysis.modeComparisons.map((mc) => (
                    <div
                      key={mc.mode}
                      className={`p-3 rounded-lg border ${
                        activeMission.power.busPowerMode === mc.mode
                          ? 'bg-cyan-500/10 border-cyan-400/45'
                          : 'bg-[#070c18] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">{mc.mode}</span>
                        <span
                          className={`font-mono font-semibold ${
                            mc.marginPct >= 15
                              ? 'text-emerald-400'
                              : mc.marginPct >= 0
                              ? 'text-amber-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {mc.marginPct >= 0 ? '+' : ''}
                          {mc.marginPct}% Margin
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                        <span>Load {mc.totalLoadW} W</span>
                        <span>Net {mc.netBalanceWh >= 0 ? '+' : ''}{mc.netBalanceWh} Wh</span>
                        <span>DoD {mc.estimatedDoDPct}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ADCS & LEOS SENSORS */}
          {studioTab === 'adcs-leos' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-display font-semibold text-white flex items-center gap-2">
                    <Crosshair className="w-4 h-4 text-purple-400" />
                    LEOS Sensors &amp; MTQ Dumping
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      updateMission((prev) => ({
                        ...prev,
                        adcs: {
                          ...prev.adcs,
                          magnetorquerEnabled: !prev.adcs.magnetorquerEnabled,
                        },
                      }))
                    }
                    className={`px-2.5 py-1 text-xs font-mono rounded-lg border transition-colors ${
                      activeMission.adcs.magnetorquerEnabled
                        ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/45 text-rose-300'
                    }`}
                  >
                    <Magnet className="w-3 h-3 inline mr-1" />
                    {activeMission.adcs.magnetorquerEnabled ? 'MTQ ON' : 'MTQ OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                    <div className="text-slate-400">Star Tracker</div>
                    <div className="font-medium text-white mt-0.5">{activeMission.adcs.starTrackerModel}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                    <div className="text-slate-400">Sun Sensor</div>
                    <div className="font-medium text-white mt-0.5">{activeMission.adcs.sunSensorModel}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                    <div className="text-slate-400">3-Axis Pointing (3σ)</div>
                    <div className="text-lg font-mono font-semibold text-cyan-300 mt-0.5 tabular-nums">
                      {activeMission.adcs.pointingAccuracyArcsec}&Prime;
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                    <div className="text-slate-400">B-Dot Detumble</div>
                    <div className="text-lg font-mono font-semibold text-purple-300 mt-0.5 tabular-nums">
                      {adcsAnalysis.detumbleTimeMinutes} min
                    </div>
                  </div>
                </div>
              </div>

              <div className="xl:col-span-8 h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={adcsChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="rwQuickGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="minute" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}m`} />
                    <YAxis domain={[0, 110]} stroke="#8b5cf6" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}%`} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0b1222',
                        borderColor: '#1e293b',
                        fontSize: '12px',
                        borderRadius: '8px',
                      }}
                    />
                    <ReferenceLine y={80} stroke="#f59e0b" strokeDasharray="4 4" />
                    <ReferenceLine y={100} stroke="#f43f5e" strokeDasharray="3 3" />
                    <Area type="monotone" dataKey="saturationPct" name="RW Saturation (%)" stroke="#8b5cf6" fill="url(#rwQuickGrad)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* TAB 4: CCSDS TELEMETRY */}
          {studioTab === 'ccsds-tm' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-display font-semibold text-white">
                    CCSDS 133.0-B-2 Space Packet Telemetry Frame
                  </h3>
                  <p className="text-xs text-slate-400">
                    Live 6-byte Primary Header + 10-byte Spacecraft Telemetry + CRC-16-CCITT (0x1021)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {CCSDS_APIDS.map((apid) => (
                    <button
                      key={apid}
                      type="button"
                      onClick={() =>
                        updateMission((prev) => ({
                          ...prev,
                          adcs: { ...prev.adcs, ccsdsApidHex: apid },
                        }))
                      }
                      className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors ${
                        activeMission.adcs.ccsdsApidHex === apid
                          ? 'bg-blue-500/20 border-blue-400/50 text-blue-200'
                          : 'bg-[#070c18] border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {apid}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSeqCount((s) => (s + 1) & 0x3fff)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-mono text-cyan-200 bg-cyan-500/15 border border-cyan-500/40 rounded-md hover:bg-cyan-500/25"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Emit Packet
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                  <div className="text-slate-500">APID</div>
                  <div className="text-cyan-300 font-semibold mt-0.5">{ccsdsPacket.apidHex}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                  <div className="text-slate-500">Sequence Count</div>
                  <div className="text-white font-semibold mt-0.5 tabular-nums">{ccsdsPacket.sequenceCount}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                  <div className="text-slate-500">Total Frame</div>
                  <div className="text-white font-semibold mt-0.5">{ccsdsPacket.totalBytes} Bytes</div>
                </div>
                <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                  <div className="text-slate-500">CRC-16-CCITT</div>
                  <div className="text-emerald-400 font-semibold mt-0.5">{ccsdsPacket.crc16Hex} · VALID</div>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#050811] border border-slate-800 font-mono text-xs text-slate-100 tracking-wider overflow-x-auto">
                {ccsdsPacket.hexDump}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono text-slate-400">{ccsdsPacket.payloadSummary}</span>
                <button
                  type="button"
                  onClick={() => setActiveModule('vv-ccsds')}
                  className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 font-medium"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  Launch Automated V&amp;V &amp; Byte-Level CCSDS Inspector →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
