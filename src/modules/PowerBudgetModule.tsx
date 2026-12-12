import React from 'react';
import { AlertTriangle, BatteryCharging, Info, Zap } from 'lucide-react';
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
import { useMission } from '../store/missionStore';
import type { PowerBudgetConfig } from '../types/mission';

const BAR_COLORS = ['#3b82f6', '#8b5cf6', '#64748b', '#f59e0b', '#06b6d4'];

export const PowerBudgetModule: React.FC = () => {
  const { activeMission, updateMission, orbitMetrics, powerAnalysis } = useMission();
  const p = activeMission.power;

  const setPower = <K extends keyof PowerBudgetConfig>(key: K, val: PowerBudgetConfig[K]) => {
    updateMission((prev) => ({
      ...prev,
      power: { ...prev.power, [key]: val },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            Electrical Power Budget Calculator
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Estimate sunlit solar generation, orbit-average subsystem loads, energy balance, and 6-orbit battery Depth-of-Discharge (DoD).
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400">
          Analytical Estimate · Not Flight-Tested Hardware Telemetry
        </div>
      </div>

      {/* Warnings Banner when Power Budget is Insufficient or Marginal */}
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
              ? 'Power Budget Deficit Warning'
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
          <div className="text-xs text-slate-400">Orbit-Avg Solar Gen</div>
          <div className="text-2xl font-mono font-semibold text-cyan-300 tabular-nums mt-1">
            {powerAnalysis.avgSolarGenerationW.toFixed(2)}
            <span className="text-xs text-slate-400 ml-1">W</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            {powerAnalysis.energyGeneratedPerOrbitWh.toFixed(2)} Wh / orbit
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Orbit-Avg Consumption</div>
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
          <div className="text-[11px] font-mono text-slate-500 mt-1">Per {orbitMetrics.periodMinutes.toFixed(1)} min orbit</div>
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
          <div className="text-xs text-slate-400">Min Battery SoC (6 Orbits)</div>
          <div
            className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
              powerAnalysis.minOrbitSoCPct >= p.minSafeSoC ? 'text-blue-300' : 'text-rose-400'
            }`}
          >
            {powerAnalysis.minOrbitSoCPct.toFixed(1)}
            <span className="text-xs text-slate-400 ml-1">%</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Safe Floor: {p.minSafeSoC}% · Max DoD {powerAnalysis.depthOfDischargePct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Main Split: Parameter Sliders + Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Controls */}
        <div className="xl:col-span-5 bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-5">
          <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
            <Zap className="w-4 h-4 text-cyan-400" />
            Solar, Battery & Subsystem Load Inputs
          </h2>

          <div className="space-y-3.5">
            <div className="text-xs font-medium text-cyan-400">Generation & Storage</div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Peak Solar Panel Output</span>
                <span className="font-mono tabular-nums text-white">{p.solarPeakGenerationW.toFixed(1)} W</span>
              </div>
              <input
                type="range"
                min={2}
                max={50}
                step={0.5}
                value={p.solarPeakGenerationW}
                onChange={(e) => setPower('solarPeakGenerationW', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Incidence & Thermal Efficiency Factor</span>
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
                  <span className="text-slate-300">Battery Capacity</span>
                  <span className="font-mono tabular-nums text-white">{p.batteryCapacityWh} Wh</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={140}
                  step={2}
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
            <div className="text-xs font-medium text-blue-400">Subsystem Power Consumption</div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">OBC Power</span>
                  <span className="font-mono tabular-nums text-white">{p.obcPowerW.toFixed(2)} W</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={3.0}
                  step={0.05}
                  value={p.obcPowerW}
                  onChange={(e) => setPower('obcPowerW', Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">ADCS Power</span>
                  <span className="font-mono tabular-nums text-white">{p.adcsPowerW.toFixed(2)} W</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={4.5}
                  step={0.05}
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
                  min={0.1}
                  max={3.0}
                  step={0.05}
                  value={p.epsThermalPowerW}
                  onChange={(e) => setPower('epsThermalPowerW', Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Comms TX Power</span>
                  <span className="font-mono tabular-nums text-white">{p.commsTxPowerW.toFixed(1)} W</span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={12.0}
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
                  max={20.0}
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
                <span className="text-slate-300">Comms Transmit Duty Cycle</span>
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

          {/* Engineering Formulas Card */}
          <div className="pt-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-1.5">
            <div className="flex items-center gap-1.5 text-slate-300 font-medium">
              <Info className="w-3.5 h-3.5 text-blue-400" />
              Governing Power Equations & Assumptions
            </div>
            <div className="font-mono text-[11px] text-slate-300 bg-[#060912] p-2.5 rounded-lg border border-slate-800 space-y-1">
              <div>P_total = P_OBC + P_ADCS + P_EPS + P_Comms(duty) + P_Payload(duty)</div>
              <div>E_orbit = P_total × (T_orbit / 60) = {powerAnalysis.energyConsumedPerOrbitWh.toFixed(2)} Wh</div>
              <div>E_gen = P_solar × η × (T_sunlit / 60) = {powerAnalysis.energyGeneratedPerOrbitWh.toFixed(2)} Wh</div>
            </div>
            <p className="leading-relaxed">
              Estimates assume 88% Li-Ion charge efficiency, cylindrical Earth shadow ({(orbitMetrics.eclipseFraction * 100).toFixed(1)}% eclipse), and beginning-of-life (BOL) cell ratings. Hardware qualification requires thermal-vacuum and solar-simulator testing.
            </p>
          </div>
        </div>

        {/* Right: Dynamic Engineering Charts */}
        <div className="xl:col-span-7 flex flex-col gap-6">
          {/* Chart 1: 6-Orbit Power Generation vs Consumption & Battery SoC */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-display font-semibold text-white flex items-center gap-2">
                  <BatteryCharging className="w-4 h-4 text-emerald-400" />
                  6-Orbit Battery SoC & Power Profile
                </h3>
                <p className="text-xs text-slate-400">
                  Tracks solar array harvest, payload/TX bursts, eclipse discharge, and safe SoC floor ({p.minSafeSoC}%)
                </p>
              </div>
            </div>

            <div className="h-[260px] w-full">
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
                    name="Solar Gen (W)"
                    stroke="#06b6d4"
                    fill="none"
                    strokeWidth={1.6}
                  />
                  <Area
                    yAxisId="watts"
                    type="stepAfter"
                    dataKey="consumptionW"
                    name="Load (W)"
                    stroke="#f59e0b"
                    fill="none"
                    strokeWidth={1.6}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Subsystem Energy Breakdown */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-display font-semibold text-white mb-4">
              Subsystem Orbit-Average Power & Energy Breakdown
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
                      width={118}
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
