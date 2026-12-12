import React, { useState } from 'react';
import { Antenna, Info, Plus, Radio } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ANTENNA_BAND_SPECS } from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';
import type { AntennaBand, GroundStation } from '../types/mission';

function formatHrsMin(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const GroundCommsModule: React.FC = () => {
  const { activeMission, updateMission, setAntennaBand, groundPasses, observationWindows } =
    useMission();
  const [gsName, setGsName] = useState('');
  const [gsLat, setGsLat] = useState(48.14);
  const [gsLon, setGsLon] = useState(11.58);

  const totalContactMin = groundPasses.reduce((s, p) => s + p.durationMinutes, 0);
  const totalDownlinkMb = groundPasses.reduce((s, p) => s + p.estimatedDownlinkMb, 0);
  const dailyDemandMb = Math.max(
    activeMission.dataRequirementMbPerDay,
    observationWindows.reduce((s, w) => s + w.estimatedDataMb, 0)
  );
  const linkRatioPct = dailyDemandMb > 0 ? (totalDownlinkMb / dailyDemandMb) * 100 : 100;

  const toggleStation = (id: string) => {
    updateMission((prev) => ({
      ...prev,
      groundStations: prev.groundStations.map((gs) =>
        gs.id === id ? { ...gs, enabled: !gs.enabled } : gs
      ),
    }));
  };

  const addStation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gsName.trim()) return;
    const st: GroundStation = {
      id: `gs-${Date.now()}`,
      name: gsName.trim(),
      country: 'University Node',
      lat: Math.max(-85, Math.min(85, gsLat)),
      lon: Math.max(-180, Math.min(180, gsLon)),
      minElevationDeg: 10,
      antennaGainDbi: 22,
      enabled: true,
    };
    updateMission((prev) => ({
      ...prev,
      groundStations: [...prev.groundStations, st],
    }));
    setGsName('');
  };

  const chartData = groundPasses.slice(0, 14).map((p, idx) => ({
    label: `P${idx + 1} (${formatHrsMin(p.aosMinute)})`,
    station: p.stationName,
    durationMin: Number(p.durationMinutes.toFixed(1)),
    maxEl: Number(p.maxElevationDeg.toFixed(1)),
    downlinkMb: Number(p.estimatedDownlinkMb.toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            Communication & Ground Station Planning
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Simulate geometric visibility passes, configure RF downlink bands, and balance daily science data volume against ground contact capacity.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400">
          Simplified Spherical-Earth Line-of-Sight Model · Educational Simulation Only
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">24h Contact Windows</div>
          <div className="text-2xl font-mono font-semibold text-white tabular-nums mt-1">
            {groundPasses.length}
            <span className="text-xs text-slate-400 ml-1.5">passes</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Total Contact: {totalContactMin.toFixed(1)} min/day
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Est. Downlink Capacity</div>
          <div className="text-2xl font-mono font-semibold text-emerald-400 tabular-nums mt-1">
            {totalDownlinkMb >= 1024
              ? `${(totalDownlinkMb / 1024).toFixed(2)} GB`
              : `${totalDownlinkMb.toFixed(1)} MB`}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Demand: {dailyDemandMb.toFixed(0)} MB/day ({linkRatioPct.toFixed(0)}% coverage)
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">RF Downlink Configuration</div>
          <div className="text-2xl font-mono font-semibold text-cyan-300 tabular-nums mt-1">
            {activeMission.comms.band}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            {activeMission.comms.frequencyMhz} MHz · {activeMission.comms.downlinkRateKbps} kbps
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Telemetry & Link Status</div>
          <div
            className={`text-2xl font-mono font-semibold mt-1 ${
              linkRatioPct >= 100 ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {linkRatioPct >= 100 ? 'Sufficient' : 'Bottleneck'}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            {activeMission.comms.protocol}
          </div>
        </div>
      </div>

      {/* 24-Hour Visual Contact Timeline */}
      <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-display font-semibold text-white">
            24-Hour Satellite Communication Availability Timeline
          </h2>
          <span className="text-xs font-mono text-slate-400">
            00:00 — 24:00 Simulated Mission Elapsed Time (≥ 10° Elevation Mask)
          </span>
        </div>

        <div className="relative h-12 bg-[#060912] border border-slate-800 rounded-lg overflow-hidden">
          {[0, 4, 8, 12, 16, 20, 24].map((hr) => (
            <div
              key={hr}
              style={{ left: `${(hr / 24) * 100}%` }}
              className="absolute top-0 bottom-0 border-l border-slate-800/80"
            />
          ))}
          {groundPasses.map((pass) => {
            const leftPct = (pass.aosMinute / 1440) * 100;
            const widthPct = Math.max(0.7, (pass.durationMinutes / 1440) * 100);
            return (
              <div
                key={pass.id}
                title={`${pass.stationName}: ${formatHrsMin(pass.aosMinute)} (${pass.durationMinutes.toFixed(1)} min, Max El ${pass.maxElevationDeg.toFixed(0)}°)`}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                className="absolute top-2 bottom-2 bg-cyan-400/80 hover:bg-emerald-400 rounded-sm transition-colors cursor-pointer"
              />
            );
          })}
        </div>
        <div className="flex justify-between text-[11px] font-mono text-slate-500">
          <span>00:00</span>
          <span>04:00</span>
          <span>08:00</span>
          <span>12:00</span>
          <span>16:00</span>
          <span>20:00</span>
          <span>24:00</span>
        </div>
      </div>

      {/* Main Split: Antenna + Ground Stations | Charts + Downlink Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 space-y-6">
          {/* Antenna Configuration */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-display font-semibold text-white flex items-center gap-2">
              <Antenna className="w-4 h-4 text-cyan-400" />
              RF Band & Antenna Architecture
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {(['UHF', 'S-Band', 'X-Band'] as AntennaBand[]).map((band) => {
                const active = activeMission.comms.band === band;
                const spec = ANTENNA_BAND_SPECS[band];
                return (
                  <button
                    key={band}
                    type="button"
                    onClick={() => setAntennaBand(band)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-cyan-500/15 border-cyan-500/50 text-white'
                        : 'bg-[#090e1a] border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-mono font-semibold text-cyan-300">{band}</div>
                    <div className="text-[11px] font-mono mt-1">{spec.downlinkRateKbps} kbps</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{spec.transmitPowerW} W TX</div>
                  </button>
                );
              })}
            </div>
            <div className="text-xs text-slate-400 space-y-1 pt-2 border-t border-slate-800/80">
              <div>
                <span className="text-slate-300">Antenna:</span> {activeMission.comms.antennaType}
              </div>
              <div>
                <span className="text-slate-300">Protocol:</span> {activeMission.comms.protocol}
              </div>
            </div>
          </div>

          {/* Ground Station Network */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-display font-semibold text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-amber-400" />
              Ground Station Network
            </h3>
            <div className="space-y-2">
              {activeMission.groundStations.map((gs) => (
                <label
                  key={gs.id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-[#090e1a] border border-slate-800 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={gs.enabled}
                      onChange={() => toggleStation(gs.id)}
                      className="accent-cyan-500"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-200 truncate">{gs.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {gs.lat.toFixed(1)}°, {gs.lon.toFixed(1)}° · Mask ≥ {gs.minElevationDeg}°
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                    {gs.antennaGainDbi} dBi
                  </span>
                </label>
              ))}
            </div>

            <form onSubmit={addStation} className="pt-3 border-t border-slate-800 space-y-2.5">
              <div className="text-xs font-medium text-slate-300">Add University Ground Station</div>
              <input
                type="text"
                placeholder="Station name (e.g. Munich Campus VHF/S)"
                value={gsName}
                onChange={(e) => setGsName(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-[#060912] border border-slate-700 rounded-lg text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={gsLat}
                  onChange={(e) => setGsLat(Number(e.target.value))}
                  placeholder="Lat"
                  className="px-2.5 py-1.5 text-xs font-mono bg-[#060912] border border-slate-700 rounded-lg text-white"
                />
                <input
                  type="number"
                  step="0.1"
                  value={gsLon}
                  onChange={(e) => setGsLon(Number(e.target.value))}
                  placeholder="Lon"
                  className="px-2.5 py-1.5 text-xs font-mono bg-[#060912] border border-slate-700 rounded-lg text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Ground Station
              </button>
            </form>
          </div>
        </div>

        <div className="xl:col-span-7 flex flex-col gap-6">
          {/* Pass Elevation & Contact Duration Chart */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-display font-semibold text-white mb-4">
              Pass Contact Duration (min) & Peak Elevation (°)
            </h3>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1222',
                      borderColor: '#1e293b',
                      fontSize: '12px',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="durationMin" name="Duration (min)" fill="#06b6d4" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Downlink Schedule Table */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-display font-semibold text-white">
              Downlink Schedule & Visibility Assumptions
            </h3>

            <div className="overflow-x-auto max-h-[260px]">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800 sticky top-0 bg-[#0c1220]">
                  <tr>
                    <th className="pb-2 font-medium">Station</th>
                    <th className="pb-2 font-medium">Orbit</th>
                    <th className="pb-2 font-medium">AOS – LOS</th>
                    <th className="pb-2 font-medium text-right">Duration</th>
                    <th className="pb-2 font-medium text-right">Max El</th>
                    <th className="pb-2 font-medium text-right">Est. Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {groundPasses.map((p) => (
                    <tr key={p.id} className="text-slate-300">
                      <td className="py-2 font-sans text-slate-200">{p.stationName}</td>
                      <td className="py-2 text-slate-400">#{p.orbitNumber}</td>
                      <td className="py-2">
                        {formatHrsMin(p.aosMinute)} – {formatHrsMin(p.losMinute)}
                      </td>
                      <td className="py-2 text-right">{p.durationMinutes.toFixed(1)} m</td>
                      <td className="py-2 text-right text-amber-300">{p.maxElevationDeg.toFixed(0)}°</td>
                      <td className="py-2 text-right text-emerald-400">
                        {p.estimatedDownlinkMb.toFixed(1)} MB
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-800/80 text-xs text-slate-400 flex items-start gap-2">
              <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Visibility windows use great-circle central angles on a spherical Earth with a uniform 10° horizon mask and 78% effective framing throughput. Atmospheric attenuation, rain fade, Doppler tracking losses, and real RF transceivers are excluded in this educational simulator.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
