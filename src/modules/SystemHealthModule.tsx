import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Battery,
  Cpu,
  Radio,
  Sun,
  Thermometer,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMission } from '../store/missionStore';

type FaultMode = 'nominal' | 'solar_degradation' | 'thermal_spike' | 'battery_low' | 'comms_attenuation';

const FAULT_OPTIONS: Array<{ id: FaultMode; label: string; description: string }> = [
  { id: 'nominal', label: 'Nominal Flight', description: 'Baseline simulated LEO operating envelope.' },
  {
    id: 'solar_degradation',
    label: 'Solar Array Degradation (-45%)',
    description: 'Simulates panel partial deployment or radiation cell degradation.',
  },
  {
    id: 'thermal_spike',
    label: 'Thermal Excursion (+54 °C)',
    description: 'Simulates sunlit radiator fouling during extended payload capture.',
  },
  {
    id: 'battery_low',
    label: 'Battery Undervoltage (24% SoC)',
    description: 'Simulates deep eclipse discharge breaching safe DoD threshold.',
  },
  {
    id: 'comms_attenuation',
    label: 'RF Transceiver Lock Fault',
    description: 'Simulates ground-link carrier dropout and packet retry surge.',
  },
];

export const SystemHealthModule: React.FC = () => {
  const { activeMission, powerAnalysis } = useMission();
  const [faultMode, setFaultMode] = useState<FaultMode>('nominal');

  const health = useMemo(() => {
    const baseSolarW =
      activeMission.power.solarPeakGenerationW * activeMission.power.solarEfficiencyFactor;
    const baseSoC = Math.max(15, Math.min(98, powerAnalysis.endOf6OrbitsSoCPct));

    let soc = baseSoC;
    let tempC = 21.4;
    let solarW = baseSolarW;
    let commsState: 'Nominal' | 'Warning' | 'Critical' = 'Nominal';
    let obcState: 'Nominal' | 'Warning' | 'Critical' = 'Nominal';
    let payloadState: 'Nominal' | 'Warning' | 'Critical' = 'Nominal';

    if (faultMode === 'solar_degradation') {
      solarW = baseSolarW * 0.55;
      soc = Math.max(22, baseSoC - 28);
    } else if (faultMode === 'thermal_spike') {
      tempC = 54.8;
      payloadState = 'Critical';
      obcState = 'Warning';
    } else if (faultMode === 'battery_low') {
      soc = 24.0;
      payloadState = 'Warning';
    } else if (faultMode === 'comms_attenuation') {
      commsState = 'Critical';
    }

    const voltage = Number((6.6 + (soc / 100) * 1.8).toFixed(2));
    const battStatus: 'Nominal' | 'Warning' | 'Critical' =
      soc < 28 || voltage < 7.0 ? 'Critical' : soc < 42 ? 'Warning' : 'Nominal';
    const tempStatus: 'Nominal' | 'Warning' | 'Critical' =
      tempC > 48 || tempC < -10 ? 'Critical' : tempC > 38 ? 'Warning' : 'Nominal';
    const solarStatus: 'Nominal' | 'Warning' | 'Critical' =
      solarW < activeMission.power.solarPeakGenerationW * 0.5 ? 'Warning' : 'Nominal';

    const alerts: Array<{ level: 'Warning' | 'Critical'; text: string }> = [];
    if (battStatus !== 'Nominal') {
      alerts.push({
        level: battStatus,
        text: `Battery state of charge (${soc.toFixed(1)}%, ${voltage} V) requires payload load-shedding.`,
      });
    }
    if (tempStatus !== 'Nominal') {
      alerts.push({
        level: tempStatus,
        text: `Internal bus temperature (${tempC.toFixed(1)} °C) exceeds +45 °C nominal optical payload limit.`,
      });
    }
    if (commsState !== 'Nominal') {
      alerts.push({
        level: commsState,
        text: `${activeMission.comms.band} RF transceiver carrier lock lost; falling back to UHF safe-mode beacon.`,
      });
    }
    if (solarStatus !== 'Nominal') {
      alerts.push({
        level: 'Warning',
        text: `Solar array output (${solarW.toFixed(1)} W) is significantly below modeled beginning-of-life curve.`,
      });
    }

    // Generate 12-sample simulated telemetry trend
    const series = Array.from({ length: 12 }, (_, idx) => {
      const wave = Math.sin((idx / 11) * Math.PI * 1.5);
      return {
        sample: `T-${(11 - idx) * 5}m`,
        voltage: Number((voltage + wave * 0.14).toFixed(2)),
        tempC: Number((tempC + wave * 3.2).toFixed(1)),
        solarW: Number(Math.max(0, solarW * (0.85 + 0.15 * Math.cos(idx * 0.5))).toFixed(2)),
      };
    });

    return {
      soc,
      voltage,
      tempC,
      solarW,
      battStatus,
      tempStatus,
      solarStatus,
      commsState,
      obcState,
      payloadState,
      alerts,
      series,
    };
  }, [activeMission, powerAnalysis.endOf6OrbitsSoCPct, faultMode]);

  const statusTone = (st: 'Nominal' | 'Warning' | 'Critical') =>
    st === 'Nominal'
      ? 'text-emerald-400'
      : st === 'Warning'
      ? 'text-amber-400'
      : 'text-rose-400';

  const statusGlyph = (st: 'Nominal' | 'Warning' | 'Critical') =>
    st === 'Nominal' ? '● Nominal' : st === 'Warning' ? '▲ Warning' : '✖ Critical';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            System Health Monitoring (Simulated Telemetry)
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Monitor simulated spacecraft bus voltage, battery charge, thermal profile, and subsystem health states with educational fault testing.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400">
          Simulated Housekeeping Telemetry · No Live Spacecraft Link
        </div>
      </div>

      {/* Educational Fault Scenario Selector */}
      <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-300">
            Educational Fault Injection Scenario
          </span>
          <span className="text-xs text-slate-500">
            Test how warning and critical thresholds respond to spacecraft anomalies
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {FAULT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFaultMode(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                faultMode === opt.id
                  ? opt.id === 'nominal'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                  : 'bg-[#060912] border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Alerts */}
      {health.alerts.length > 0 && (
        <div className="bg-rose-950/35 border border-rose-500/40 rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            Active Simulated Fault Advisories ({health.alerts.length})
          </div>
          <ul className="space-y-1 text-xs text-rose-200/90 pl-6 list-disc">
            {health.alerts.map((a, i) => (
              <li key={i}>
                <span className="font-mono font-semibold">[{a.level}]</span> {a.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 7 Monitored Health Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Battery className="w-3.5 h-3.5 text-emerald-400" /> Battery Voltage
            </span>
            <span className={`font-mono ${statusTone(health.battStatus)}`}>
              {statusGlyph(health.battStatus)}
            </span>
          </div>
          <div className="text-2xl font-mono font-semibold text-white tabular-nums">
            {health.voltage.toFixed(2)} <span className="text-xs text-slate-400">V</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500">2S Li-Ion Nominal 7.2–8.4 V</div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-cyan-400" /> Battery Charge
            </span>
            <span className={`font-mono ${statusTone(health.battStatus)}`}>
              {statusGlyph(health.battStatus)}
            </span>
          </div>
          <div className="text-2xl font-mono font-semibold text-white tabular-nums">
            {health.soc.toFixed(1)} <span className="text-xs text-slate-400">%</span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              style={{ width: `${health.soc}%` }}
              className={`h-full ${
                health.battStatus === 'Nominal'
                  ? 'bg-emerald-400'
                  : health.battStatus === 'Warning'
                  ? 'bg-amber-400'
                  : 'bg-rose-500'
              }`}
            />
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Thermometer className="w-3.5 h-3.5 text-amber-400" /> Bus Temperature
            </span>
            <span className={`font-mono ${statusTone(health.tempStatus)}`}>
              {statusGlyph(health.tempStatus)}
            </span>
          </div>
          <div className="text-2xl font-mono font-semibold text-white tabular-nums">
            {health.tempC.toFixed(1)} <span className="text-xs text-slate-400">°C</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500">Safe Window: -10 °C to +45 °C</div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5 text-cyan-300" /> Solar Panel Output
            </span>
            <span className={`font-mono ${statusTone(health.solarStatus)}`}>
              {statusGlyph(health.solarStatus)}
            </span>
          </div>
          <div className="text-2xl font-mono font-semibold text-cyan-300 tabular-nums">
            {health.solarW.toFixed(1)} <span className="text-xs text-slate-400">W</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500">
            Peak Rated: {activeMission.power.solarPeakGenerationW} W
          </div>
        </div>
      </div>

      {/* Subsystem Digital Health Status + Telemetry Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-display font-semibold text-white">
            Subsystem Health Matrix
          </h2>
          <div className="divide-y divide-slate-800/80 text-sm">
            <div className="py-3 flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-200">
                <Radio className="w-4 h-4 text-blue-400" /> Communications ({activeMission.comms.band})
              </span>
              <span className={`text-xs font-mono ${statusTone(health.commsState)}`}>
                {statusGlyph(health.commsState)}
              </span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-200">
                <Cpu className="w-4 h-4 text-cyan-400" /> Onboard Computer (OBC)
              </span>
              <span className={`text-xs font-mono ${statusTone(health.obcState)}`}>
                {statusGlyph(health.obcState)}
              </span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-200">
                <Activity className="w-4 h-4 text-purple-400" /> Payload ({activeMission.payloadType.split(' ')[0]})
              </span>
              <span className={`text-xs font-mono ${statusTone(health.payloadState)}`}>
                {statusGlyph(health.payloadState)}
              </span>
            </div>
          </div>
        </div>

        <div className="xl:col-span-8 bg-[#0c1220] border border-slate-800 rounded-xl p-5">
          <h2 className="text-base font-display font-semibold text-white mb-4">
            Simulated Housekeeping Telemetry Trends (Voltage & Thermal)
          </h2>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={health.series} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="sample" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis
                  yAxisId="v"
                  domain={[6.4, 8.8]}
                  stroke="#10b981"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}V`}
                />
                <YAxis
                  yAxisId="t"
                  orientation="right"
                  domain={[-15, 65]}
                  stroke="#f59e0b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}°C`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#1e293b',
                    fontSize: '12px',
                    borderRadius: '8px',
                  }}
                />
                <Line
                  yAxisId="v"
                  type="monotone"
                  dataKey="voltage"
                  name="Battery Voltage (V)"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  yAxisId="t"
                  type="monotone"
                  dataKey="tempC"
                  name="Bus Temp (°C)"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
