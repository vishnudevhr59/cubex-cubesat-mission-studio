import React from 'react';
import {
  Activity,
  ArrowRight,
  BatteryCharging,
  Box,
  CalendarClock,
  Compass,
  Orbit,
  Radio,
  Sparkles,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FORM_FACTOR_SPECS, INDIAN_LAUNCH_PROFILES } from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';

function formatSimTime(minutes: number): string {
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
    observationWindows,
    setActiveModule,
  } = useMission();

  const totalDownlinkMb = groundPasses.reduce((sum, p) => sum + p.estimatedDownlinkMb, 0);
  const blrPasses = groundPasses.filter((p) => p.stationCode === 'BLR');
  const blrWorstMargin =
    blrPasses.length > 0 ? Math.min(...blrPasses.map((p) => p.linkMarginDb)) : null;

  const overallStatus =
    powerAnalysis.status === 'Deficit' ||
    adcsAnalysis.saturationRisk === 'Saturated' ||
    (blrWorstMargin !== null && blrWorstMargin < 0)
      ? { label: 'Systems Margin Alert', tone: 'text-rose-400', symbol: '✖' }
      : powerAnalysis.status === 'Marginal' || adcsAnalysis.saturationRisk === 'Approaching Saturation'
      ? { label: 'Design Margin Advisory', tone: 'text-amber-400', symbol: '▲' }
      : { label: 'URSC Nominal Baseline', tone: 'text-emerald-400', symbol: '●' };

  const ffSpec = FORM_FACTOR_SPECS[activeMission.formFactor];
  const launchProf = INDIAN_LAUNCH_PROFILES[activeMission.orbit.launchProfile];

  return (
    <div className="space-y-6">
      {/* Mission Header Banner */}
      <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
              <span className="text-cyan-400">{activeMission.designation}</span>
              <span aria-hidden="true">·</span>
              <span>{activeMission.formFactor} Bus ({ffSpec.dimensionsCm})</span>
              <span aria-hidden="true">·</span>
              <span>{launchProf.name}</span>
              <span aria-hidden="true">·</span>
              <span className={overallStatus.tone}>
                {overallStatus.symbol} {overallStatus.label}
              </span>
            </div>

            <h1 className="text-3xl font-display font-bold text-white tracking-tight text-balance">
              {activeMission.name}
            </h1>

            <p className="text-sm text-slate-300 leading-relaxed">
              {activeMission.objectiveSummary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModule('designer3d')}
              className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <Box className="w-4 h-4" />
              3D Bus CAD
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('adcs')}
              className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-cyan-200 bg-cyan-500/15 border border-cyan-500/35 hover:bg-cyan-500/25 rounded-lg transition-colors whitespace-nowrap"
            >
              <Compass className="w-4 h-4" />
              ADCS & LEOS
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('ai')}
              className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-purple-200 bg-purple-500/15 border border-purple-500/35 hover:bg-purple-500/25 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              URSC AI Advisor
            </button>
          </div>
        </div>

        {/* Core Mission Parameters Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-6 pt-5 border-t border-slate-800/80">
          <div>
            <div className="text-xs text-slate-400">Bus & Power Mode</div>
            <div className="text-xl font-mono font-semibold text-white tabular-nums mt-0.5">
              {activeMission.formFactor}
            </div>
            <div className="text-[11px] text-cyan-300 truncate">{activeMission.power.busPowerMode}</div>
          </div>

          <div>
            <div className="text-xs text-slate-400">Orbital Profile</div>
            <div className="text-xl font-mono font-semibold text-cyan-300 tabular-nums mt-0.5">
              {activeMission.orbit.altitudeKm} <span className="text-xs text-slate-400">km</span>
            </div>
            <div className="text-[11px] text-slate-500">
              {activeMission.orbit.inclinationDeg.toFixed(1)}° · {orbitMetrics.periodMinutes.toFixed(1)} min
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-400">EPS Power Margin</div>
            <div
              className={`text-xl font-mono font-semibold tabular-nums mt-0.5 ${
                powerAnalysis.status === 'Nominal'
                  ? 'text-emerald-400'
                  : powerAnalysis.status === 'Marginal'
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {powerAnalysis.operationalMarginPct > 0 ? '+' : ''}
              {powerAnalysis.operationalMarginPct}%
            </div>
            <div className="text-[11px] text-slate-500">
              Max DoD {powerAnalysis.depthOfDischargePct.toFixed(1)}%
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-400">LEOS Pointing / RW</div>
            <div
              className={`text-xl font-mono font-semibold tabular-nums mt-0.5 ${
                adcsAnalysis.saturationRisk === 'Nominal'
                  ? 'text-purple-300'
                  : adcsAnalysis.saturationRisk === 'Approaching Saturation'
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {activeMission.adcs.pointingAccuracyArcsec}&Prime;
            </div>
            <div className="text-[11px] text-slate-500">
              RW Sat {adcsAnalysis.saturationPct}%
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-400">BLR Link Margin</div>
            <div
              className={`text-xl font-mono font-semibold tabular-nums mt-0.5 ${
                blrWorstMargin === null
                  ? 'text-slate-400'
                  : blrWorstMargin >= 3
                  ? 'text-emerald-400'
                  : blrWorstMargin >= 0
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {blrWorstMargin !== null
                ? `${blrWorstMargin >= 0 ? '+' : ''}${blrWorstMargin.toFixed(1)} dB`
                : 'N/A'}
            </div>
            <div className="text-[11px] text-slate-500">
              {blrPasses.length} BLR passes · {activeMission.comms.band}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-400">ISTRAC Downlink</div>
            <div className="text-xl font-mono font-semibold text-blue-300 tabular-nums mt-0.5">
              {totalDownlinkMb >= 1000
                ? `${(totalDownlinkMb / 1024).toFixed(2)}`
                : totalDownlinkMb.toFixed(0)}
              <span className="text-xs text-slate-400 ml-1">
                {totalDownlinkMb >= 1000 ? 'GB/d' : 'MB/d'}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              {groundPasses.length} total passes/24h
            </div>
          </div>
        </div>
      </div>

      {/* Subsystem Status Grid + Power Orbit Curve */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-semibold text-white">
              URSC Spacecraft Subsystem Status
            </h2>
            <span className="text-xs font-mono text-slate-500">Simulated Workbench</span>
          </div>

          <div className="divide-y divide-slate-800/80">
            <div className="py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-200 flex items-center gap-2">
                  <BatteryCharging className="w-4 h-4 text-cyan-400" />
                  GaAs EPS ({activeMission.power.busPowerMode})
                </div>
                <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                  Avg Gen {powerAnalysis.avgSolarGenerationW} W vs. Load {powerAnalysis.avgTotalConsumptionW} W · DoD {powerAnalysis.depthOfDischargePct}%
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('power')}
                className={`text-xs font-mono shrink-0 hover:underline ${
                  powerAnalysis.status === 'Nominal'
                    ? 'text-emerald-400'
                    : powerAnalysis.status === 'Marginal'
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {powerAnalysis.status} →
              </button>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-200 flex items-center gap-2">
                  <Compass className="w-4 h-4 text-purple-400" />
                  ADCS & LEOS Star-Tracker
                </div>
                <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                  {activeMission.adcs.pointingAccuracyArcsec}&Prime; · RW Peak {(adcsAnalysis.peakMomentumNms * 1000).toFixed(1)} mNms · MTQ {activeMission.adcs.magnetorquerEnabled ? 'ON' : 'OFF'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('adcs')}
                className={`text-xs font-mono shrink-0 hover:underline ${
                  adcsAnalysis.saturationRisk === 'Nominal'
                    ? 'text-emerald-400'
                    : adcsAnalysis.saturationRisk === 'Approaching Saturation'
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {adcsAnalysis.saturationRisk === 'Nominal' ? 'Nominal' : 'Check RW'} →
              </button>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-200 flex items-center gap-2">
                  <Radio className="w-4 h-4 text-blue-400" />
                  ISTRAC Network ({activeMission.comms.band})
                </div>
                <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                  {activeMission.comms.frequencyMhz} MHz · {activeMission.groundStations.filter((g) => g.enabled).map((g) => g.code).join(', ')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('comms')}
                className={`text-xs font-mono shrink-0 hover:underline ${
                  blrWorstMargin !== null && blrWorstMargin < 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                Link Budget →
              </button>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-200 flex items-center gap-2">
                  <Orbit className="w-4 h-4 text-cyan-300" />
                  Launch Profile & Eclipse Arc
                </div>
                <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                  Sunlit {orbitMetrics.sunlitMinutes.toFixed(1)}m / Eclipse {orbitMetrics.eclipseMinutes.toFixed(1)}m · {launchProf.orbitType}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('orbit')}
                className="text-xs font-mono text-cyan-400 hover:underline shrink-0"
              >
                3D Orbit →
              </button>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-200 flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-amber-300" />
                  Payload: {activeMission.payloadType}
                </div>
                <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                  Duty {activeMission.power.payloadDutyCyclePct}% · {observationWindows.length} target windows/24h
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('payload')}
                className="text-xs font-mono text-cyan-400 hover:underline shrink-0"
              >
                Schedule →
              </button>
            </div>
          </div>
        </div>

        {/* Right: 6-Orbit Battery State of Charge Preview */}
        <div className="xl:col-span-7 bg-[#0c1220] border border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-display font-semibold text-white">
                Projected 6-Orbit Battery State of Charge ({activeMission.power.busPowerMode})
              </h2>
              <p className="text-xs text-slate-400">
                GaAs triple-junction generation vs. Li-Ion eclipse discharge across sunlit & umbra arcs
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('power')}
              className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
            >
              EPS Analyzer <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-[255px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={powerAnalysis.orbitTimeline} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="socGradOverview" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="minute"
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}m`}
                />
                <YAxis
                  domain={[0, 100]}
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#1e293b',
                    fontSize: '12px',
                    borderRadius: '8px',
                  }}
                  formatter={(value: unknown) => [`${Number(value).toFixed(1)}%`, 'Battery SoC']}
                  labelFormatter={(label) => `Elapsed Time: ${label} min`}
                />
                <Area
                  type="monotone"
                  dataKey="socPct"
                  stroke="#06b6d4"
                  strokeWidth={2}
                  fill="url(#socGradOverview)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Upcoming Observation & ISTRAC Pass Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-display font-semibold text-white">
              Scheduled Observation Windows (Next 24h)
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('payload')}
              className="text-xs text-cyan-400 hover:underline"
            >
              View All ({observationWindows.length})
            </button>
          </div>
          {observationWindows.length === 0 ? (
            <div className="text-sm text-slate-400 py-8 text-center">
              No enabled observation targets intersected this orbital inclination.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="pb-2 font-medium">Target Region</th>
                    <th className="pb-2 font-medium">Orbit</th>
                    <th className="pb-2 font-medium">Start</th>
                    <th className="pb-2 font-medium text-right">Duration</th>
                    <th className="pb-2 font-medium text-right">Est. Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {observationWindows.slice(0, 6).map((w) => (
                    <tr key={w.id} className="text-slate-300">
                      <td className="py-2.5 font-sans font-medium text-slate-200">{w.targetName}</td>
                      <td className="py-2.5 text-slate-400">#{w.orbitNumber}</td>
                      <td className="py-2.5">{formatSimTime(w.startMinute)}</td>
                      <td className="py-2.5 text-right">{w.durationMinutes} min</td>
                      <td className="py-2.5 text-right text-cyan-300">{w.estimatedDataMb} MB</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-display font-semibold text-white">
              ISTRAC Ground Passes & Link Margins (Next 24h)
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('comms')}
              className="text-xs text-cyan-400 hover:underline"
            >
              Full Link Budget ({groundPasses.length})
            </button>
          </div>
          {groundPasses.length === 0 ? (
            <div className="text-sm text-slate-400 py-8 text-center">
              No passes above 10° elevation mask. Enable additional ISTRAC stations.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="pb-2 font-medium">Station</th>
                    <th className="pb-2 font-medium">AOS</th>
                    <th className="pb-2 font-medium text-right">Max El / Az</th>
                    <th className="pb-2 font-medium text-right">Δf Max</th>
                    <th className="pb-2 font-medium text-right">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {groundPasses.slice(0, 6).map((p) => (
                    <tr key={p.id} className="text-slate-300">
                      <td className="py-2.5 font-sans font-medium text-slate-200">{p.stationCode}</td>
                      <td className="py-2.5">{formatSimTime(p.aosMinute)}</td>
                      <td className="py-2.5 text-right">
                        {p.maxElevationDeg.toFixed(0)}° / {p.azimuthAtMaxElDeg.toFixed(0)}°
                      </td>
                      <td className="py-2.5 text-right text-slate-400">±{p.maxDopplerKhz} kHz</td>
                      <td
                        className={`py-2.5 text-right ${
                          p.linkStatus === 'Positive'
                            ? 'text-emerald-400'
                            : p.linkStatus === 'Marginal'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {p.linkMarginDb >= 0 ? '+' : ''}
                        {p.linkMarginDb.toFixed(1)} dB
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
