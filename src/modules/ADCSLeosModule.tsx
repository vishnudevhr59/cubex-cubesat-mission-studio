import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Binary,
  Compass,
  Crosshair,
  Magnet,
  RefreshCw,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildCCSDSPacket } from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';
import type { ADCSConfig } from '../types/mission';

const CCSDS_APIDS = [
  { hex: '0x010', label: '0x010 · EPS Housekeeping TM' },
  { hex: '0x024', label: '0x024 · ADCS / LEOS Attitude TM' },
  { hex: '0x040', label: '0x040 · Payload Science Frame' },
  { hex: '0x07F', label: '0x07F · S-Band Safe Beacon' },
];

export const ADCSLeosModule: React.FC = () => {
  const { activeMission, updateMission, powerAnalysis, adcsAnalysis } = useMission();
  const a = activeMission.adcs;
  const [seqCount, setSeqCount] = useState<number>(1042);

  const setAdcs = <K extends keyof ADCSConfig>(key: K, val: ADCSConfig[K]) => {
    updateMission((prev) => ({
      ...prev,
      adcs: { ...prev.adcs, [key]: val },
    }));
  };

  const ccsdsPacket = useMemo(
    () => buildCCSDSPacket(activeMission, a.ccsdsApidHex, seqCount, powerAnalysis, adcsAnalysis),
    [activeMission, a.ccsdsApidHex, seqCount, powerAnalysis, adcsAnalysis]
  );

  const chartData = useMemo(
    () =>
      adcsAnalysis.timeline.map((pt) => ({
        minute: pt.minute,
        momentumMiliNms: Number((pt.momentumNms * 1000).toFixed(2)),
        saturationPct: pt.saturationPct,
        pointingArcsec: pt.pointingErrorArcsec,
      })),
    [adcsAnalysis.timeline]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            ADCS, LEOS Sensors & CCSDS Telemetry Framing
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Model LEOS Star-Tracker / Fine Sun-Sensor 3-axis pointing accuracy, reaction wheel momentum buildup, magnetorquer detumbling, and CCSDS 133.0-B-2 packet framing.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400">
          {adcsAnalysis.pointingMode} · Simulated Attitude Model
        </div>
      </div>

      {/* Reaction Wheel Saturation Warning */}
      {adcsAnalysis.saturationRisk !== 'Nominal' && (
        <div
          className={`rounded-xl border p-4 flex items-start gap-3 ${
            adcsAnalysis.saturationRisk === 'Saturated'
              ? 'bg-rose-950/35 border-rose-500/40 text-rose-200'
              : 'bg-amber-950/35 border-amber-500/40 text-amber-200'
          }`}
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div className="text-sm font-semibold">
              Reaction Wheel {adcsAnalysis.saturationRisk} Detected ({adcsAnalysis.saturationPct}% Capacity)
            </div>
            <p>
              Stored wheel momentum reaches {(adcsAnalysis.peakMomentumNms * 1000).toFixed(1)} mNms against a {(a.reactionWheelMaxNms * 1000).toFixed(0)} mNms ceiling. Enable Magnetorquer (MTQ) geomagnetic momentum dumping or reduce continuous slew duty cycle.
            </p>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">3-Axis Pointing Accuracy</div>
          <div className="text-2xl font-mono font-semibold text-cyan-300 tabular-nums mt-1">
            {a.pointingAccuracyArcsec}
            <span className="text-xs text-slate-400 ml-1">arcsec (3σ)</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Jitter ±{a.jitterArcsecPerSec}&Prime;/s · {a.starTrackerModel.split(' ')[1]}
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Peak RW Momentum</div>
          <div
            className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
              adcsAnalysis.saturationRisk === 'Nominal'
                ? 'text-emerald-400'
                : adcsAnalysis.saturationRisk === 'Approaching Saturation'
                ? 'text-amber-400'
                : 'text-rose-400'
            }`}
          >
            {(adcsAnalysis.peakMomentumNms * 1000).toFixed(1)}
            <span className="text-xs text-slate-400 ml-1">mNms</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            {adcsAnalysis.saturationPct}% of {(a.reactionWheelMaxNms * 1000).toFixed(0)} mNms Limit
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">MTQ B-Dot Detumble</div>
          <div className="text-2xl font-mono font-semibold text-purple-300 tabular-nums mt-1">
            {adcsAnalysis.detumbleTimeMinutes}
            <span className="text-xs text-slate-400 ml-1">min</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            From 5°/s tip-off · {a.magnetorquerDipoleAm2} A·m² ({a.magnetorquerEnabled ? 'Active' : 'Off'})
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">CCSDS Active Frame</div>
          <div className="text-2xl font-mono font-semibold text-blue-300 tabular-nums mt-1">
            {ccsdsPacket.apidHex}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Seq #{ccsdsPacket.sequenceCount} · CRC {ccsdsPacket.crc16Hex}
          </div>
        </div>
      </div>

      {/* Main Split: ADCS / LEOS Controls | Momentum & Pointing Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-5">
          <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-purple-400" />
            LEOS Attitude Sensors & Actuators
          </h2>

          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#090e1a] border border-slate-800">
                <div className="text-slate-400">Star Tracker</div>
                <div className="font-medium text-white mt-0.5">{a.starTrackerModel}</div>
              </div>
              <div className="p-3 rounded-lg bg-[#090e1a] border border-slate-800">
                <div className="text-slate-400">Sun Sensor</div>
                <div className="font-medium text-white mt-0.5">{a.sunSensorModel}</div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">LEOS Pointing Accuracy Target (3σ)</span>
                <span className="font-mono text-cyan-300">{a.pointingAccuracyArcsec} arcsec</span>
              </div>
              <input
                type="range"
                min={8}
                max={90}
                step={2}
                value={a.pointingAccuracyArcsec}
                onChange={(e) => setAdcs('pointingAccuracyArcsec', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Reaction Wheel Momentum Capacity</span>
                <span className="font-mono text-cyan-300">
                  {(a.reactionWheelMaxNms * 1000).toFixed(0)} mNms ({a.reactionWheelMaxNms.toFixed(3)} Nms)
                </span>
              </div>
              <input
                type="range"
                min={0.008}
                max={0.18}
                step={0.004}
                value={a.reactionWheelMaxNms}
                onChange={(e) => setAdcs('reactionWheelMaxNms', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Environmental Disturbance Torque</span>
                <span className="font-mono text-amber-300">{a.disturbanceTorqueMicroNm.toFixed(1)} µN·m</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={8.0}
                step={0.1}
                value={a.disturbanceTorqueMicroNm}
                onChange={(e) => setAdcs('disturbanceTorqueMicroNm', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Target / BLR Slew Maneuver Duty Cycle</span>
                <span className="font-mono text-purple-300">{a.slewDutyCyclePct}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                step={1}
                value={a.slewDutyCyclePct}
                onChange={(e) => setAdcs('slewDutyCyclePct', Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          {/* Magnetorquer Controls */}
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium text-white flex items-center gap-1.5">
                <Magnet className="w-4 h-4 text-cyan-400" />
                Magnetorquer (MTQ) Momentum Unloading
              </div>
              <button
                type="button"
                onClick={() => setAdcs('magnetorquerEnabled', !a.magnetorquerEnabled)}
                className={`px-3 py-1 text-xs font-mono rounded-lg border transition-colors ${
                  a.magnetorquerEnabled
                    ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/45 text-rose-300'
                }`}
              >
                {a.magnetorquerEnabled ? 'MTQ ACTIVE' : 'MTQ DISABLED'}
              </button>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">3-Axis MTQ Dipole Moment</span>
                <span className="font-mono text-cyan-300">{a.magnetorquerDipoleAm2.toFixed(2)} A·m²</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={2.5}
                step={0.05}
                value={a.magnetorquerDipoleAm2}
                onChange={(e) => setAdcs('magnetorquerDipoleAm2', Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Right: 6-Orbit Reaction Wheel Momentum & Pointing Stability */}
        <div className="xl:col-span-7 flex flex-col gap-6">
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
                  <Compass className="w-4 h-4 text-cyan-400" />
                  6-Orbit Reaction Wheel Momentum Buildup & Saturation Envelope
                </h2>
                <p className="text-xs text-slate-400">
                  Toggle MTQ off above to observe secular momentum saturation and degraded LEOS pointing error
                </p>
              </div>
            </div>

            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rwFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.03} />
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
                    yAxisId="sat"
                    domain={[0, 110]}
                    stroke="#8b5cf6"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <YAxis
                    yAxisId="err"
                    orientation="right"
                    stroke="#06b6d4"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(v) => `${v}″`}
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
                    yAxisId="sat"
                    y={80}
                    stroke="#f59e0b"
                    strokeDasharray="4 4"
                    label={{ value: '80% Dump Trigger', fill: '#f59e0b', fontSize: 10 }}
                  />
                  <ReferenceLine
                    yAxisId="sat"
                    y={100}
                    stroke="#f43f5e"
                    strokeDasharray="3 3"
                    label={{ value: '100% Saturation', fill: '#f43f5e', fontSize: 10 }}
                  />
                  <Area
                    yAxisId="sat"
                    type="monotone"
                    dataKey="saturationPct"
                    name="RW Saturation (%)"
                    stroke="#8b5cf6"
                    strokeWidth={2}
                    fill="url(#rwFill)"
                  />
                  <Area
                    yAxisId="err"
                    type="monotone"
                    dataKey="pointingArcsec"
                    name="Pointing Error (arcsec)"
                    stroke="#06b6d4"
                    fill="none"
                    strokeWidth={1.6}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* CCSDS 133.0-B-2 Space Packet Telemetry Framer */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
                  <Binary className="w-4 h-4 text-blue-400" />
                  CCSDS 133.0-B-2 Telemetry Packet Framing Inspector
                </h2>
                <p className="text-xs text-slate-400">
                  Live primary header encoding with APID, 14-bit Sequence Count, and CRC-16-CCITT (0x1021) error check
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSeqCount((s) => (s + 1) & 0x3fff)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-cyan-200 bg-cyan-500/15 border border-cyan-500/40 hover:bg-cyan-500/25 rounded-lg transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Emit Next Packet (#{(seqCount + 1) & 0x3fff})
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {CCSDS_APIDS.map((item) => (
                <button
                  key={item.hex}
                  type="button"
                  onClick={() => setAdcs('ccsdsApidHex', item.hex)}
                  className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-colors ${
                    a.ccsdsApidHex === item.hex
                      ? 'bg-blue-500/20 border-blue-500/50 text-blue-200'
                      : 'bg-[#090e1a] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-3 rounded-lg bg-[#060912] border border-slate-800">
                <div className="text-slate-500">APID (11-bit)</div>
                <div className="text-cyan-300 font-semibold mt-0.5">
                  {ccsdsPacket.apidHex} ({ccsdsPacket.apidDec})
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#060912] border border-slate-800">
                <div className="text-slate-500">Sequence Count</div>
                <div className="text-white font-semibold mt-0.5 tabular-nums">
                  {ccsdsPacket.sequenceCount}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#060912] border border-slate-800">
                <div className="text-slate-500">Data Length Field</div>
                <div className="text-white font-semibold mt-0.5">
                  {ccsdsPacket.packetDataLength} ({ccsdsPacket.totalBytes} B total)
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#060912] border border-slate-800">
                <div className="text-slate-500">CRC-16-CCITT</div>
                <div className="text-emerald-400 font-semibold mt-0.5">{ccsdsPacket.crc16Hex}</div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>Raw Hexadecimal Transfer Frame (Header 6B · Telemetry 10B · CRC-16 2B)</span>
                <span className="text-cyan-400">{ccsdsPacket.payloadSummary}</span>
              </div>
              <div className="p-3 rounded-lg bg-[#050811] border border-slate-800 font-mono text-xs text-slate-200 tracking-wider overflow-x-auto">
                {ccsdsPacket.hexDump}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
