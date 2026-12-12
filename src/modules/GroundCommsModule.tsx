import React, { useMemo, useState } from 'react';
import { AlertTriangle, Antenna, Info, Plus, Radio, Satellite } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ANTENNA_BAND_SPECS,
  computeElevationAngleDeg,
  computeInstantDopplerKhz,
  computeLinkBudgetDb,
  propagateSubSatellitePoint,
} from '../engine/orbitalPhysics';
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
  const [gsLat, setGsLat] = useState(13.72);
  const [gsLon, setGsLon] = useState(80.23);
  const [probeMinute, setProbeMinute] = useState<number>(() => {
    const firstBlr = groundPasses.find((p) => p.stationCode === 'BLR') ?? groundPasses[0];
    return firstBlr ? Math.round((firstBlr.aosMinute + firstBlr.losMinute) / 2) : 60;
  });

  const totalContactMin = groundPasses.reduce((s, p) => s + p.durationMinutes, 0);
  const totalDownlinkMb = groundPasses.reduce((s, p) => s + p.estimatedDownlinkMb, 0);
  const dailyDemandMb = Math.max(
    activeMission.dataRequirementMbPerDay,
    observationWindows.reduce((s, w) => s + w.estimatedDataMb, 0)
  );
  const linkRatioPct = dailyDemandMb > 0 ? (totalDownlinkMb / dailyDemandMb) * 100 : 100;

  const blrPasses = groundPasses.filter((p) => p.stationCode === 'BLR');
  const negativeBlrPasses = blrPasses.filter((p) => p.linkMarginDb < 0);

  // Live geometric & RF link telemetry at selected probeMinute across all enabled ISTRAC stations
  const liveStationSnapshots = useMemo(() => {
    const sub = propagateSubSatellitePoint(activeMission, probeMinute);
    return activeMission.groundStations
      .filter((gs) => gs.enabled)
      .map((gs) => {
        const geom = computeElevationAngleDeg(
          sub.lat,
          sub.lon,
          activeMission.orbit.altitudeKm,
          gs.lat,
          gs.lon
        );
        const dopplerKhz = computeInstantDopplerKhz(activeMission, probeMinute, gs.lat, gs.lon);
        const inView = geom.elevationDeg >= gs.minElevationDeg;
        const link = computeLinkBudgetDb({
          slantRangeKm: geom.slantRangeKm,
          elevationDeg: Math.max(5, geom.elevationDeg),
          frequencyMhz: activeMission.comms.frequencyMhz,
          transmitPowerW: activeMission.comms.transmitPowerW,
          satAntennaGainDbi: activeMission.comms.satAntennaGainDbi,
          gsGOverTDbK: gs.gOverTDbK,
          downlinkRateKbps: activeMission.comms.downlinkRateKbps,
          requiredEbN0Db: activeMission.comms.requiredEbN0Db,
        });
        return {
          gs,
          inView,
          elevationDeg: geom.elevationDeg,
          azimuthDeg: geom.azimuthDeg,
          slantRangeKm: geom.slantRangeKm,
          dopplerKhz,
          ebN0Db: link.ebN0Db,
          linkMarginDb: link.linkMarginDb,
          fsplDb: link.fsplDb,
        };
      });
  }, [activeMission, probeMinute]);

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
      code: gsName.trim().slice(0, 3).toUpperCase(),
      name: gsName.trim(),
      country: 'ISTRAC / Partner',
      lat: Math.max(-85, Math.min(85, gsLat)),
      lon: Math.max(-180, Math.min(180, gsLon)),
      minElevationDeg: 10,
      antennaGainDbi: 36,
      gOverTDbK: 17.5,
      enabled: true,
    };
    updateMission((prev) => ({
      ...prev,
      groundStations: [...prev.groundStations, st],
    }));
    setGsName('');
  };

  const chartData = groundPasses.slice(0, 16).map((p, idx) => ({
    label: `${p.stationCode}#${idx + 1}`,
    station: p.stationName,
    marginDb: p.linkMarginDb,
    ebN0Db: p.peakEbN0Db,
    durationMin: Number(p.durationMinutes.toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            ISTRAC Ground Segment & RF Link Budget
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Plan passes across Bengaluru (BLR), Lucknow, Mauritius, Brunei, and Svalbard with real-time Azimuth/Elevation, Doppler shift (Δf), and S/X-Band Eb/N0 link margins.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400">
          {activeMission.comms.band} · {activeMission.comms.frequencyMhz} MHz · Simplified Educational RF Model
        </div>
      </div>

      {/* Negative Bengaluru Link Alert */}
      {negativeBlrPasses.length > 0 && (
        <div className="bg-rose-950/35 border border-rose-500/40 rounded-xl p-4 flex items-start gap-3 text-rose-200">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div className="text-sm font-semibold">
              Negative Link Budget Detected on {negativeBlrPasses.length} Bengaluru (BLR) Pass(es)
            </div>
            <p className="text-rose-200/90">
              Peak Eb/N0 falls below the {activeMission.comms.requiredEbN0Db} dB demodulation threshold during BLR contact. Increase TX power, raise spacecraft antenna gain, or switch to S-Band TT&C.
            </p>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">24h ISTRAC Passes</div>
          <div className="text-2xl font-mono font-semibold text-white tabular-nums mt-1">
            {groundPasses.length}
            <span className="text-xs text-slate-400 ml-1.5">({blrPasses.length} BLR)</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Total Contact: {totalContactMin.toFixed(1)} min/day
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Downlink Capacity</div>
          <div className="text-2xl font-mono font-semibold text-emerald-400 tabular-nums mt-1">
            {totalDownlinkMb >= 1024
              ? `${(totalDownlinkMb / 1024).toFixed(2)} GB`
              : `${totalDownlinkMb.toFixed(1)} MB`}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Demand: {dailyDemandMb.toFixed(0)} MB/d ({linkRatioPct.toFixed(0)}% cov.)
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Best BLR Eb/N0 Margin</div>
          <div
            className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
              blrPasses.length === 0
                ? 'text-slate-400'
                : Math.max(...blrPasses.map((p) => p.linkMarginDb)) >= 3
                ? 'text-emerald-400'
                : Math.max(...blrPasses.map((p) => p.linkMarginDb)) >= 0
                ? 'text-amber-400'
                : 'text-rose-400'
            }`}
          >
            {blrPasses.length > 0
              ? `${Math.max(...blrPasses.map((p) => p.linkMarginDb)) >= 0 ? '+' : ''}${Math.max(...blrPasses.map((p) => p.linkMarginDb)).toFixed(1)} dB`
              : 'N/A'}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Req. Eb/N0: {activeMission.comms.requiredEbN0Db} dB
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Max Carrier Doppler</div>
          <div className="text-2xl font-mono font-semibold text-cyan-300 tabular-nums mt-1">
            ±{groundPasses.length > 0 ? Math.max(...groundPasses.map((p) => p.maxDopplerKhz)).toFixed(1) : '0.0'}
            <span className="text-xs text-slate-400 ml-1">kHz</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            @ {activeMission.comms.frequencyMhz} MHz
          </div>
        </div>
      </div>

      {/* Real-Time ISTRAC Tracking Console (Scrubbable Epoch Time) */}
      <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
              <Satellite className="w-4 h-4 text-cyan-400" />
              ISTRAC Station Instantaneous Tracking & Doppler Readout
            </h2>
            <p className="text-xs text-slate-400">
              Scrub mission elapsed time or click any pass below to inspect Azimuth, Elevation, Slant Range, Δf Doppler, and Eb/N0 Link Margin
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-cyan-300 tabular-nums">
              Epoch T+{formatHrsMin(probeMinute)}
            </span>
            <input
              type="range"
              min={0}
              max={1439}
              step={1}
              value={probeMinute}
              onChange={(e) => setProbeMinute(Number(e.target.value))}
              className="w-44"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          {liveStationSnapshots.map((s) => (
            <div
              key={s.gs.id}
              className={`p-3.5 rounded-lg border ${
                s.inView
                  ? 'bg-emerald-950/25 border-emerald-500/45'
                  : 'bg-[#090e1a] border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-semibold text-white">{s.gs.code}</span>
                <span className={s.inView ? 'text-emerald-400' : 'text-slate-500'}>
                  {s.inView ? '● IN VIEW' : 'BELOW MASK'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">{s.gs.name}</div>
              <div className="grid grid-cols-2 gap-y-1.5 gap-x-2 text-[11px] font-mono tabular-nums mt-3 pt-2.5 border-t border-slate-800/80">
                <div>
                  <span className="text-slate-500">El:</span>{' '}
                  <span className={s.inView ? 'text-cyan-300' : 'text-slate-400'}>
                    {s.elevationDeg.toFixed(1)}°
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Az:</span>{' '}
                  <span className="text-slate-200">{s.azimuthDeg.toFixed(0)}°</span>
                </div>
                <div>
                  <span className="text-slate-500">Δf:</span>{' '}
                  <span className="text-amber-300">
                    {s.dopplerKhz >= 0 ? '+' : ''}
                    {s.dopplerKhz} kHz
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Margin:</span>{' '}
                  <span
                    className={
                      !s.inView
                        ? 'text-slate-500'
                        : s.linkMarginDb >= 3
                        ? 'text-emerald-400'
                        : s.linkMarginDb >= 0
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }
                  >
                    {s.inView
                      ? `${s.linkMarginDb >= 0 ? '+' : ''}${s.linkMarginDb} dB`
                      : '—'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* 24-Hour Timeline */}
        <div className="pt-2">
          <div className="relative h-10 bg-[#060912] border border-slate-800 rounded-lg overflow-hidden">
            {[0, 4, 8, 12, 16, 20, 24].map((hr) => (
              <div
                key={hr}
                style={{ left: `${(hr / 24) * 100}%` }}
                className="absolute top-0 bottom-0 border-l border-slate-800/80"
              />
            ))}
            {groundPasses.map((pass) => {
              const leftPct = (pass.aosMinute / 1440) * 100;
              const widthPct = Math.max(0.75, (pass.durationMinutes / 1440) * 100);
              const colorCls =
                pass.linkStatus === 'Negative'
                  ? 'bg-rose-500/85'
                  : pass.stationCode === 'BLR'
                  ? 'bg-emerald-400/90'
                  : 'bg-cyan-400/75';
              return (
                <button
                  type="button"
                  key={pass.id}
                  onClick={() => setProbeMinute(Math.round((pass.aosMinute + pass.losMinute) / 2))}
                  title={`${pass.stationName}: ${formatHrsMin(pass.aosMinute)} | Max El ${pass.maxElevationDeg.toFixed(0)}° | Margin ${pass.linkMarginDb >= 0 ? '+' : ''}${pass.linkMarginDb} dB`}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={`absolute top-1.5 bottom-1.5 ${colorCls} hover:brightness-125 rounded-sm transition-all cursor-pointer`}
                />
              );
            })}
            {/* Current Probe Marker */}
            <div
              style={{ left: `${(probeMinute / 1440) * 100}%` }}
              className="absolute top-0 bottom-0 w-0.5 bg-white pointer-events-none"
            />
          </div>
          <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-1.5">
            <span>00:00 (Emerald = BLR HQ · Cyan = Network · Rose = Negative Margin)</span>
            <span>12:00</span>
            <span>24:00</span>
          </div>
        </div>
      </div>

      {/* Main Split: RF Controls & ISTRAC Stations | Margin Chart & Pass Access Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 space-y-6">
          {/* RF Transceiver & Link Parameters */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-display font-semibold text-white flex items-center gap-2">
              <Antenna className="w-4 h-4 text-cyan-400" />
              S-Band / X-Band Transceiver & Link Tuning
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
                    <div className="text-[10px] text-slate-500 mt-0.5">{spec.frequencyMhz} MHz</div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 pt-2">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">RF Transmit Power</span>
                  <span className="font-mono text-cyan-300">{activeMission.comms.transmitPowerW.toFixed(1)} W</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={15}
                  step={0.5}
                  value={activeMission.comms.transmitPowerW}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateMission((prev) => ({
                      ...prev,
                      comms: { ...prev.comms, transmitPowerW: val },
                      power: { ...prev.power, commsTxPowerW: val },
                    }));
                  }}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Spacecraft Antenna Gain</span>
                  <span className="font-mono text-cyan-300">{activeMission.comms.satAntennaGainDbi.toFixed(1)} dBi</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={18}
                  step={0.5}
                  value={activeMission.comms.satAntennaGainDbi}
                  onChange={(e) =>
                    updateMission((prev) => ({
                      ...prev,
                      comms: { ...prev.comms, satAntennaGainDbi: Number(e.target.value) },
                    }))
                  }
                  className="w-full"
                />
              </div>
            </div>

            <div className="text-xs text-slate-400 space-y-1 pt-2 border-t border-slate-800/80">
              <div>
                <span className="text-slate-300">Antenna:</span> {activeMission.comms.antennaType}
              </div>
              <div>
                <span className="text-slate-300">Framing:</span> {activeMission.comms.protocol}
              </div>
            </div>
          </div>

          {/* ISTRAC Ground Station Network */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-display font-semibold text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-amber-400" />
              ISTRAC Ground Stations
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
                        {gs.lat.toFixed(2)}°, {gs.lon.toFixed(2)}° · G/T {gs.gOverTDbK} dB/K
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-cyan-400 shrink-0">{gs.code}</span>
                </label>
              ))}
            </div>

            <form onSubmit={addStation} className="pt-3 border-t border-slate-800 space-y-2.5">
              <div className="text-xs font-medium text-slate-300">Add Regional Ground Node</div>
              <input
                type="text"
                placeholder="e.g. Sriharikota SHAR Tracking"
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
          {/* Eb/N0 Link Margin Chart per Pass */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-display font-semibold text-white mb-4">
              Predicted Eb/N0 Link Margin (dB) Across ISTRAC Passes
            </h3>
            <div className="h-[225px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} unit="dB" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1222',
                      borderColor: '#1e293b',
                      fontSize: '12px',
                      borderRadius: '8px',
                    }}
                  />
                  <ReferenceLine y={0} stroke="#f43f5e" strokeDasharray="3 3" />
                  <ReferenceLine y={3} stroke="#10b981" strokeDasharray="3 3" />
                  <Bar dataKey="marginDb" name="Link Margin (dB)" radius={[3, 3, 0, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.marginDb < 0
                            ? '#f43f5e'
                            : entry.marginDb < 3
                            ? '#f59e0b'
                            : '#06b6d4'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Complete Access Pass Schedule with Az/El, Doppler, Eb/N0 */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-display font-semibold text-white">
              24-Hour ISTRAC Access Pass Table (Az/El, Δf Doppler & Eb/N0)
            </h3>

            <div className="overflow-x-auto max-h-[300px]">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800 sticky top-0 bg-[#0c1220]">
                  <tr>
                    <th className="pb-2 font-medium">Station</th>
                    <th className="pb-2 font-medium">AOS – LOS</th>
                    <th className="pb-2 font-medium text-right">Max El / Az</th>
                    <th className="pb-2 font-medium text-right">Δf Max</th>
                    <th className="pb-2 font-medium text-right">Eb/N0</th>
                    <th className="pb-2 font-medium text-right">Margin</th>
                    <th className="pb-2 font-medium text-right">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {groundPasses.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => setProbeMinute(Math.round((p.aosMinute + p.losMinute) / 2))}
                      className="text-slate-300 hover:bg-slate-800/40 cursor-pointer"
                    >
                      <td className="py-2 font-sans font-medium text-slate-200">{p.stationCode}</td>
                      <td className="py-2">
                        {formatHrsMin(p.aosMinute)}–{formatHrsMin(p.losMinute)}
                      </td>
                      <td className="py-2 text-right">
                        {p.maxElevationDeg.toFixed(0)}° / {p.azimuthAtMaxElDeg.toFixed(0)}°
                      </td>
                      <td className="py-2 text-right text-amber-300">±{p.maxDopplerKhz} kHz</td>
                      <td className="py-2 text-right text-cyan-300">{p.peakEbN0Db.toFixed(1)} dB</td>
                      <td
                        className={`py-2 text-right font-semibold ${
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
                      <td className="py-2 text-right text-slate-300">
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
                Link budget calculates Free-Space Path Loss (FSPL), elevation-dependent atmospheric & polarization loss, station G/T, and carrier Doppler shift from finite-difference range rate. Values represent simplified educational ISTRAC estimates.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
