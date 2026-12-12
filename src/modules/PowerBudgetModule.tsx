import React from 'react';
import { AlertTriangle, BatteryCharging, Info, Sun, Zap } from 'lucide-react';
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
import { SOLAR_CONSTANT_W_M2 } from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';
import type { BusPowerMode, PowerBudgetConfig } from '../types/mission';

const BAR_COLORS = ['#3b82f6', '#8b5cf6', '#64748b', '#f59e0b', '#06b6d4'];
const POWER_MODES: Array<{ mode: BusPowerMode; subtitle: string }> = [
  { mode: 'Nominal', subtitle: 'Standard orbital operations, periodic imaging & ISTRAC passes' },
  { mode: 'Payload Imaging', subtitle: 'High-duty optical/SAR capture + 3-axis nadir ADCS slews' },
  { mode: 'Eclipse Safe Mode', subtitle: 'Payload shed OFF, survival heaters ON, UHF/S-Band RX beacon' },
];

export const PowerBudgetModule: React.FC = () => {
  const { activeMission, updateMission, orbitMetrics, powerAnalysis } = useMission();
  const p = activeMission.power;

  const setPower = <K extends keyof PowerBudgetConfig>(key: K, val: PowerBudgetConfig[K]) => {
    updateMission((prev) => ({
      ...prev,
      power: { ...prev.power, [key]: val },
    }));
  };

  const updateGaAsArray = (areaM2: number, effPct: number) => {
    const computedPeak = Number((SOLAR_CONSTANT_W_M2 * areaM2 * (effPct / 100)).toFixed(1));
    updateMission((prev) => ({
      ...prev,
      power: {
        ...prev.power,
        solarCellAreaM2: areaM2,
        solarCellEfficiencyPct: effPct,
        solarPeakGenerationW: computedPeak,
      },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            Electrical Power System (EPS) Analyzer
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Model GaAs triple-junction solar generation across sunlit vs. eclipse fractions, Li-Ion Depth-of-Discharge (DoD), and URSC bus power modes.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400">
          Bus Mode: {p.busPowerMode} · Sunlit {orbitMetrics.sunlitMinutes.toFixed(1)}m / Eclipse {orbitMetrics.eclipseMinutes.toFixed(1)}m
        </div>
      </div>

      {/* Bus Power Mode Switcher & 3-Mode Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {POWER_MODES.map(({ mode, subtitle }) => {
          const active = p.busPowerMode === mode;
          const summary = powerAnalysis.modeComparisons.find((m) => m.mode === mode);
          return (
            <button
              key={mode}
              type="button"
              onClick={() => setPower('busPowerMode', mode)}
              className={`text-left p-4 rounded-xl border transition-colors ${
                active
                  ? 'bg-cyan-500/12 border-cyan-500/50'
                  : 'bg-[#0c1220] border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-display font-semibold text-white">{mode}</span>
                {summary && (
                  <span
                    className={`text-xs font-mono ${
                      summary.marginPct >= 15
                        ? 'text-emerald-400'
                        : summary.marginPct >= 0
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {summary.marginPct >= 0 ? '+' : ''}
                    {summary.marginPct}% Margin
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">{subtitle}</p>
              {summary && (
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mt-3 pt-2 border-t border-slate-800/80">
                  <span>Load: {summary.totalLoadW} W</span>
                  <span>Net: {summary.netBalanceWh >= 0 ? '+' : ''}{summary.netBalanceWh} Wh</span>
                  <span>Eclipse DoD: {summary.estimatedDoDPct}%</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Warnings Banner */}
      {powerAnalysis.warnings.length > 0 && (
        <div
          className={`rounded-xl border p-4 space-y-2 ${
            powerAnalysis.status === 'Deficit'
              ? 'bg-rose-950/35 border-rose-500/40 text-rose-200'
              : 'bg-amber-950/35 border-amber-500/40 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {powerAnalysis.status === 'Deficit'
              ? 'EPS Power-Negative Deficit Warning'
              : 'Low Operational Margin Advisory'}
          </div>
          <ul className="space-y-1 text-xs pl-6 list-disc">
            {powerAnalysis.warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Top KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">GaAs Orbit-Avg Gen</div>
          <div className="text-2xl font-mono font-semibold text-cyan-300 tabular-nums mt-1">
            {powerAnalysis.avgSolarGenerationW.toFixed(2)}
            <span className="text-xs text-slate-400 ml-1">W</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            {powerAnalysis.energyGeneratedPerOrbitWh.toFixed(2)} Wh / orbit
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Active Mode Load</div>
          <div className="text-2xl font-mono font-semibold text-white tabular-nums mt-1">
            {powerAnalysis.avgTotalConsumptionW.toFixed(2)}
            <span className="text-xs text-slate-400 ml-1">W</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            {powerAnalysis.energyConsumedPerOrbitWh.toFixed(2)} Wh / orbit
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Net Energy Balance</div>
          <div
            className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
              powerAnalysis.energyBalancePerOrbitWh >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {powerAnalysis.energyBalancePerOrbitWh >= 0 ? '+' : ''}
            {powerAnalysis.energyBalancePerOrbitWh.toFixed(2)}
            <span className="text-xs text-slate-400 ml-1">Wh</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Per {orbitMetrics.periodMinutes.toFixed(1)} min orbit
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Operational Margin</div>
          <div
            className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
              powerAnalysis.status === 'Nominal'
                ? 'text-emerald-400'
                : powerAnalysis.status === 'Marginal'
                ? 'text-amber-400'
                : 'text-rose-400'
            }`}
          >
            {powerAnalysis.operationalMarginPct >= 0 ? '+' : ''}
            {powerAnalysis.operationalMarginPct.toFixed(1)}
            <span className="text-xs text-slate-400 ml-1">%</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">Status: {powerAnalysis.status}</div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Li-Ion Max DoD / Min SoC</div>
          <div
            className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
              powerAnalysis.minOrbitSoCPct >= p.minSafeSoC ? 'text-blue-300' : 'text-rose-400'
            }`}
          >
            {powerAnalysis.depthOfDischargePct.toFixed(1)}
            <span className="text-xs text-slate-400 ml-1">% DoD</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Min SoC {powerAnalysis.minOrbitSoCPct.toFixed(1)}% (Floor {p.minSafeSoC}%)
          </div>
        </div>
      </div>

      {/* Main Split: Parameter Sliders + Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-5">
          <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
            <Sun className="w-4 h-4 text-cyan-400" />
            GaAs Triple-Junction Array & Li-Ion Battery
          </h2>

          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Active Array Area</span>
                  <span className="font-mono tabular-nums text-cyan-300">{p.solarCellAreaM2.toFixed(3)} m²</span>
                </div>
                <input
                  type="range"
                  min={0.01}
                  max={0.3}
                  step={0.005}
                  value={p.solarCellAreaM2}
                  onChange={(e) => updateGaAsArray(Number(e.target.value), p.solarCellEfficiencyPct)}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">GaAs TJ Efficiency</span>
                  <span className="font-mono tabular-nums text-cyan-300">{p.solarCellEfficiencyPct.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={22}
                  max={32}
                  step={0.5}
                  value={p.solarCellEfficiencyPct}
                  onChange={(e) => updateGaAsArray(p.solarCellAreaM2, Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Peak Sunlit Solar Output (BOL)</span>
                <span className="font-mono tabular-nums text-white">{p.solarPeakGenerationW.toFixed(1)} W</span>
              </div>
              <input
                type="range"
                min={2}
                max={120}
                step={0.5}
                value={p.solarPeakGenerationW}
                onChange={(e) => setPower('solarPeakGenerationW', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Cosine Incidence & EOL Degradation Factor</span>
                <span className="font-mono tabular-nums text-white">{Math.round(p.solarEfficiencyFactor * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={0.95}
                step={0.01}
                value={p.solarEfficiencyFactor}
                onChange={(e) => setPower('solarEfficiencyFactor', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Li-Ion Pack Capacity</span>
                  <span className="font-mono tabular-nums text-white">{p.batteryCapacityWh} Wh</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={240}
                  step={4}
                  value={p.batteryCapacityWh}
                  onChange={(e) => setPower('batteryCapacityWh', Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Initial Charge (SoC)</span>
                  <span className="font-mono tabular-nums text-white">{p.initialBatterySoC}%</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={100}
                  step={5}
                  value={p.initialBatterySoC}
                  onChange={(e) => setPower('initialBatterySoC', Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3.5 pt-4 border-t border-slate-800/80">
            <div className="text-xs font-medium text-blue-400 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" /> Subsystem Loads & Duty Cycles
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">OBC Power</span>
                  <span className="font-mono tabular-nums text-white">{p.obcPowerW.toFixed(2)} W</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={3.5}
                  step={0.05}
                  value={p.obcPowerW}
                  onChange={(e) => setPower('obcPowerW', Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">ADCS + LEOS</span>
                  <span className="font-mono tabular-nums text-white">{p.adcsPowerW.toFixed(2)} W</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={6.0}
                  step={0.1}
                  value={p.adcsPowerW}
                  onChange={(e) => setPower('adcsPowerW', Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">EPS & Heaters</span>
                  <span className="font-mono tabular-nums text-white">{p.epsThermalPowerW.toFixed(2)} W</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={4.0}
                  step={0.05}
                  value={p.epsThermalPowerW}
                  onChange={(e) => setPower('epsThermalPowerW', Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">RF TX Power</span>
                  <span className="font-mono tabular-nums text-white">{p.commsTxPowerW.toFixed(1)} W</span>
                </div>
                <input
                  type="range"
                  min={1.0}
                  max={16.0}
                  step={0.2}
                  value={p.commsTxPowerW}
                  onChange={(e) => setPower('commsTxPowerW', Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Payload Active</span>
                  <span className="font-mono tabular-nums text-white">{p.payloadActiveW.toFixed(1)} W</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={30.0}
                  step={0.5}
                  value={p.payloadActiveW}
                  onChange={(e) => setPower('payloadActiveW', Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Payload Duty Cycle</span>
                  <span className="font-mono tabular-nums text-cyan-300">{p.payloadDutyCyclePct}%</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={65}
                  step={1}
                  value={p.payloadDutyCyclePct}
                  onChange={(e) => setPower('payloadDutyCyclePct', Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">ISTRAC Downlink Transmit Duty Cycle</span>
                <span className="font-mono tabular-nums text-amber-300">{p.commsDutyCyclePct}%</span>
              </div>
              <input
                type="range"
                min={2}
                max={35}
                step={1}
                value={p.commsDutyCyclePct}
                onChange={(e) => setPower('commsDutyCyclePct', Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-1.5">
            <div className="flex items-center gap-1.5 text-slate-300 font-medium">
              <Info className="w-3.5 h-3.5 text-blue-400" />
              GaAs Triple-Junction EPS Equations
            </div>
            <div className="font-mono text-[11px] text-slate-300 bg-[#060912] p-2.5 rounded-lg border border-slate-800 space-y-1">
              <div>P_GaAs = 1361 W/m² × {p.solarCellAreaM2.toFixed(3)} m² × {p.solarCellEfficiencyPct}% = {powerAnalysis.gaasTheoreticalPeakW} W</div>
              <div>E_gen = P_peak × η_inc × T_sunlit = {powerAnalysis.energyGeneratedPerOrbitWh.toFixed(2)} Wh / orbit</div>
              <div>E_load ({p.busPowerMode}) = {powerAnalysis.energyConsumedPerOrbitWh.toFixed(2)} Wh / orbit</div>
            </div>
          </div>
        </div>

        {/* Right: Dynamic Engineering Charts */}
        <div className="xl:col-span-7 flex flex-col gap-6">
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-display font-semibold text-white flex items-center gap-2">
                  <BatteryCharging className="w-4 h-4 text-emerald-400" />
                  6-Orbit Battery SoC, GaAs Harvest & Bus Load ({p.busPowerMode})
                </h3>
                <p className="text-xs text-slate-400">
                  Simulated Li-Ion charge/discharge across sunlit and eclipse fractions with {p.minSafeSoC}% DoD floor
                </p>
              </div>
            </div>

            <div className="h-[265px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={powerAnalysis.orbitTimeline} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="socFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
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
                    yAxisId="soc"
                    domain={[0, 100]}
                    stroke="#10b981"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <YAxis
                    yAxisId="watts"
                    orientation="right"
                    stroke="#06b6d4"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(v) => `${v}W`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1222',
                      borderColor: '#1e293b',
                      fontSize: '12px',
                      borderRadius: '8px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <ReferenceLine
                    yAxisId="soc"
                    y={p.minSafeSoC}
                    stroke="#f43f5e"
                    strokeDasharray="4 4"
                    label={{ value: `Safe Floor ${p.minSafeSoC}%`, fill: '#f43f5e', fontSize: 10 }}
                  />
                  <Area
                    yAxisId="soc"
                    type="monotone"
                    dataKey="socPct"
                    name="Battery SoC (%)"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#socFill)"
                  />
                  <Area
                    yAxisId="watts"
                    type="monotone"
                    dataKey="generationW"
                    name="GaAs Gen (W)"
                    stroke="#06b6d4"
                    fill="none"
                    strokeWidth={1.6}
                  />
                  <Area
                    yAxisId="watts"
                    type="stepAfter"
                    dataKey="consumptionW"
                    name="Bus Load (W)"
                    stroke="#f59e0b"
                    fill="none"
                    strokeWidth={1.6}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-display font-semibold text-white mb-4">
              Subsystem Power & Orbit Energy Allocation ({p.busPowerMode})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={powerAnalysis.subsystemBreakdown}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                    <XAxis type="number" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} unit="W" />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={126}
                      stroke="#64748b"
                      tick={{ fontSize: 11, fill: '#cbd5e1' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0b1222',
                        borderColor: '#1e293b',
                        fontSize: '12px',
                        borderRadius: '8px',
                      }}
                    />
                    <Bar dataKey="avgPowerW" name="Avg Power (W)" radius={[0, 4, 4, 0]}>
                      {powerAnalysis.subsystemBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="pb-2 font-medium">Subsystem</th>
                      <th className="pb-2 font-medium text-right">Avg W</th>
                      <th className="pb-2 font-medium text-right">Wh/Orbit</th>
                      <th className="pb-2 font-medium text-right">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {powerAnalysis.subsystemBreakdown.map((row) => (
                      <tr key={row.name} className="text-slate-300">
                        <td className="py-2 font-sans text-slate-200">{row.name}</td>
                        <td className="py-2 text-right">{row.avgPowerW.toFixed(2)}</td>
                        <td className="py-2 text-right">{row.energyPerOrbitWh.toFixed(2)}</td>
                        <td className="py-2 text-right text-cyan-300">{row.sharePct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
