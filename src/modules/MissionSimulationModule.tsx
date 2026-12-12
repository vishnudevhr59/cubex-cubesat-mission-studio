import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { OrbitalViewport3D } from '../components/three/OrbitalViewport3D';
import {
  EARTH_RADIUS_KM,
  computeElevationAngleDeg,
  computeInstantDopplerKhz,
  computeLinkBudgetDb,
  propagateSubSatellitePoint,
} from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';
import type { SimulationSnapshot } from '../types/mission';

function createInitialSnapshot(initialSoC: number): SimulationSnapshot {
  return {
    elapsedMinutes: 0,
    orbitNumber: 1,
    lat: 0,
    lon: 0,
    phase: 'Sunlit',
    batterySoC: initialSoC,
    batteryVoltage: 7.4 + (initialSoC / 100) * 1.0,
    solarOutputW: 0,
    powerDrawW: 0,
    temperatureC: 18,
    payloadActive: false,
    activeTargetName: null,
    commsActive: false,
    activeStationName: null,
    activeStationElDeg: 0,
    activeStationAzDeg: 0,
    activeDopplerKhz: 0,
    activeLinkMarginDb: null,
    dataBufferMb: 24,
    totalDownlinkedMb: 0,
    totalCapturedMb: 0,
    events: [
      {
        id: 'init',
        minute: 0,
        type: 'orbit',
        message: 'Simulation initialized at epoch T+00:00 (URSC / ISTRAC LEO Model).',
      },
    ],
  };
}

export const MissionSimulationModule: React.FC = () => {
  const { activeMission, orbitMetrics } = useMission();
  const [status, setStatus] = useState<'idle' | 'running' | 'paused'>('idle');
  const [simSpeed, setSimSpeed] = useState<number>(30);
  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() =>
    createInitialSnapshot(activeMission.power.initialBatterySoC)
  );
  const [history, setHistory] = useState<
    Array<{ minute: number; soc: number; solarW: number; loadW: number; bufferMb: number }>
  >([]);

  const missionRef = useRef(activeMission);
  missionRef.current = activeMission;
  const metricsRef = useRef(orbitMetrics);
  metricsRef.current = orbitMetrics;
  const speedRef = useRef(simSpeed);
  speedRef.current = simSpeed;

  const resetSim = () => {
    setStatus('idle');
    setSnapshot(createInitialSnapshot(activeMission.power.initialBatterySoC));
    setHistory([]);
  };

  useEffect(() => {
    if (status !== 'running') return;

    const tickMs = 250;
    const interval = window.setInterval(() => {
      const m = missionRef.current;
      const om = metricsRef.current;
      const dtSimMin = (speedRef.current / 12) * (tickMs / 1000);
      const dtHours = dtSimMin / 60;

      setSnapshot((prev) => {
        const nextMin = prev.elapsedMinutes + dtSimMin;
        const orbitNumber = Math.floor(nextMin / om.periodMinutes) + 1;
        const sub = propagateSubSatellitePoint(m, nextMin);
        const phase: 'Sunlit' | 'Eclipse' = sub.isSunlit ? 'Sunlit' : 'Eclipse';

        // Check active observation targets
        let activeTargetName: string | null = null;
        for (const t of m.targets) {
          if (!t.enabled) continue;
          const { centralAngleDeg } = computeElevationAngleDeg(
            sub.lat,
            sub.lon,
            m.orbit.altitudeKm,
            t.lat,
            t.lon
          );
          const distKm = (centralAngleDeg * Math.PI * EARTH_RADIUS_KM) / 180;
          if (distKm <= Math.max(t.swathKm * 2.5, 950)) {
            activeTargetName = t.name;
            break;
          }
        }

        // Check ISTRAC ground station LOS + Az/El + Doppler + Eb/N0 Link Margin
        let activeStationName: string | null = null;
        let activeStationElDeg = 0;
        let activeStationAzDeg = 0;
        let activeDopplerKhz = 0;
        let activeLinkMarginDb: number | null = null;

        for (const gs of m.groundStations) {
          if (!gs.enabled) continue;
          const geom = computeElevationAngleDeg(
            sub.lat,
            sub.lon,
            m.orbit.altitudeKm,
            gs.lat,
            gs.lon
          );
          if (geom.elevationDeg >= gs.minElevationDeg) {
            activeStationName = gs.name;
            activeStationElDeg = geom.elevationDeg;
            activeStationAzDeg = geom.azimuthDeg;
            activeDopplerKhz = computeInstantDopplerKhz(m, nextMin, gs.lat, gs.lon);
            const link = computeLinkBudgetDb({
              slantRangeKm: geom.slantRangeKm,
              elevationDeg: geom.elevationDeg,
              frequencyMhz: m.comms.frequencyMhz,
              transmitPowerW: m.comms.transmitPowerW,
              satAntennaGainDbi: m.comms.satAntennaGainDbi,
              gsGOverTDbK: gs.gOverTDbK,
              downlinkRateKbps: m.comms.downlinkRateKbps,
              requiredEbN0Db: m.comms.requiredEbN0Db,
            });
            activeLinkMarginDb = link.linkMarginDb;
            break;
          }
        }

        const payloadActive =
          m.power.busPowerMode !== 'Eclipse Safe Mode' &&
          Boolean(activeTargetName) &&
          prev.batterySoC > m.power.minSafeSoC;
        const commsActive =
          Boolean(activeStationName) &&
          (activeLinkMarginDb ?? -1) >= 0 &&
          prev.dataBufferMb > 1;

        const solarOutputW = sub.isSunlit
          ? m.power.solarPeakGenerationW *
            m.power.solarEfficiencyFactor *
            (0.76 + 0.24 * Math.sin((sub.phaseDeg * Math.PI) / 180))
          : 0;

        const powerDrawW =
          m.power.obcPowerW +
          m.power.adcsPowerW +
          m.power.epsThermalPowerW +
          (commsActive ? m.power.commsTxPowerW : m.power.commsRxPowerW) +
          (payloadActive ? m.power.payloadActiveW : m.power.payloadStandbyW);

        const netW = solarOutputW - powerDrawW;
        const deltaWh = netW >= 0 ? netW * dtHours * 0.88 : netW * dtHours;
        const nextSoC = Math.max(
          5,
          Math.min(100, prev.batterySoC + (deltaWh / Math.max(1, m.power.batteryCapacityWh)) * 100)
        );
        const batteryVoltage = 6.6 + (nextSoC / 100) * 1.8;

        // Smooth thermal excursion between sunlit (+32 C) and eclipse (-8 C)
        const targetTemp = sub.isSunlit ? 26 + powerDrawW * 0.6 : -6 + powerDrawW * 0.4;
        const temperatureC = prev.temperatureC + (targetTemp - prev.temperatureC) * 0.14;

        // Data capture & downlink buffer simulation
        const capturedDeltaMb = payloadActive ? 28 * dtSimMin : 0;
        const downlinkRateMbMin = (m.comms.downlinkRateKbps * 0.78 * 60) / (8 * 1024);
        const downlinkedDeltaMb = commsActive
          ? Math.min(prev.dataBufferMb + capturedDeltaMb, downlinkRateMbMin * dtSimMin)
          : 0;
        const nextBufferMb = Math.max(0, prev.dataBufferMb + capturedDeltaMb - downlinkedDeltaMb);

        const newEvents = [...prev.events];
        const pushEvent = (type: 'orbit' | 'payload' | 'comms' | 'power', message: string) => {
          newEvents.unshift({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            minute: nextMin,
            type,
            message,
          });
          if (newEvents.length > 24) newEvents.length = 24;
        };

        if (phase !== prev.phase) {
          pushEvent(
            'orbit',
            phase === 'Eclipse'
              ? 'Entered Earth umbra (Eclipse): switching to Li-Ion battery discharge.'
              : 'Exited eclipse into sunlight: solar arrays charging battery.'
          );
        }
        if (activeTargetName && activeTargetName !== prev.activeTargetName) {
          pushEvent('payload', `Payload capture started over ${activeTargetName}.`);
        }
        if (activeStationName && activeStationName !== prev.activeStationName) {
          pushEvent(
            'comms',
            `AOS established with ${activeStationName} (${m.comms.band} downlink).`
          );
        }
        if (nextSoC < m.power.minSafeSoC && prev.batterySoC >= m.power.minSafeSoC) {
          pushEvent(
            'power',
            `Warning: Battery SoC crossed safe floor (${m.power.minSafeSoC}%). Payload inhibited.`
          );
        }

        setHistory((h) => {
          const updated = [
            ...h,
            {
              minute: Number(nextMin.toFixed(1)),
              soc: Number(nextSoC.toFixed(1)),
              solarW: Number(solarOutputW.toFixed(2)),
              loadW: Number(powerDrawW.toFixed(2)),
              bufferMb: Number(nextBufferMb.toFixed(1)),
            },
          ];
          return updated.length > 80 ? updated.slice(updated.length - 80) : updated;
        });

        return {
          elapsedMinutes: nextMin,
          orbitNumber,
          lat: sub.lat,
          lon: sub.lon,
          phase,
          batterySoC: nextSoC,
          batteryVoltage,
          solarOutputW,
          powerDrawW,
          temperatureC,
          payloadActive,
          activeTargetName,
          commsActive,
          activeStationName,
          activeStationElDeg,
          activeStationAzDeg,
          activeDopplerKhz,
          activeLinkMarginDb,
          dataBufferMb: nextBufferMb,
          totalCapturedMb: prev.totalCapturedMb + capturedDeltaMb,
          totalDownlinkedMb: prev.totalDownlinkedMb + downlinkedDeltaMb,
          events: newEvents,
        };
      });
    }, tickMs);

    return () => clearInterval(interval);
  }, [status]);

  return (
    <div className="space-y-6">
      {/* Header & Simulation Playback Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            Interactive Mission Simulation
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Simulate coupled orbital motion, sunlit/eclipse power cycling, target imaging captures, and ground station downlink passes in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 bg-[#0c1220] border border-slate-800 rounded-xl px-3 py-2">
          {status === 'idle' && (
            <button
              type="button"
              onClick={() => setStatus('running')}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" /> Start Simulation
            </button>
          )}
          {status === 'running' && (
            <button
              type="button"
              onClick={() => setStatus('paused')}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-amber-200 bg-amber-500/20 border border-amber-500/40 hover:bg-amber-500/30 rounded-lg transition-colors whitespace-nowrap"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
          )}
          {status === 'paused' && (
            <button
              type="button"
              onClick={() => setStatus('running')}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-emerald-200 bg-emerald-500/20 border border-emerald-500/40 hover:bg-emerald-500/30 rounded-lg transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" /> Resume
            </button>
          )}
          <button
            type="button"
            onClick={resetSim}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-[#060912] border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>

          <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
            <span className="text-xs text-slate-400">Rate</span>
            <input
              type="range"
              min={10}
              max={120}
              step={10}
              value={simSpeed}
              onChange={(e) => setSimSpeed(Number(e.target.value))}
              className="w-20"
            />
            <span className="text-xs font-mono text-cyan-300 w-9">{simSpeed}×</span>
          </div>
        </div>
      </div>

      {/* Live Simulated KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Mission Elapsed Time</div>
          <div className="text-xl font-mono font-semibold text-white tabular-nums mt-1">
            T+{String(Math.floor(snapshot.elapsedMinutes / 60)).padStart(2, '0')}:
            {String(Math.floor(snapshot.elapsedMinutes % 60)).padStart(2, '0')}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            Orbit #{snapshot.orbitNumber} · {snapshot.phase}
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Battery SoC</div>
          <div
            className={`text-xl font-mono font-semibold tabular-nums mt-1 ${
              snapshot.batterySoC < activeMission.power.minSafeSoC
                ? 'text-rose-400'
                : 'text-emerald-400'
            }`}
          >
            {snapshot.batterySoC.toFixed(1)}%
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            {snapshot.batteryVoltage.toFixed(2)} V · {snapshot.temperatureC.toFixed(1)} °C
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Solar Output / Load</div>
          <div className="text-xl font-mono font-semibold text-cyan-300 tabular-nums mt-1">
            {snapshot.solarOutputW.toFixed(1)} / {snapshot.powerDrawW.toFixed(1)} W
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            Net {(snapshot.solarOutputW - snapshot.powerDrawW).toFixed(1)} W
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Payload Operations</div>
          <div
            className={`text-base font-mono font-semibold mt-1 truncate ${
              snapshot.payloadActive ? 'text-purple-300' : 'text-slate-400'
            }`}
          >
            {snapshot.payloadActive ? 'CAPTURING' : 'STANDBY'}
          </div>
          <div className="text-[11px] text-slate-500 truncate mt-0.5">
            {snapshot.activeTargetName ?? 'No target in swath'}
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">ISTRAC Ground Link</div>
          <div
            className={`text-base font-mono font-semibold mt-1 truncate ${
              snapshot.commsActive ? 'text-emerald-400' : 'text-slate-400'
            }`}
          >
            {snapshot.commsActive
              ? `TX (${snapshot.activeLinkMarginDb !== null ? `${snapshot.activeLinkMarginDb >= 0 ? '+' : ''}${snapshot.activeLinkMarginDb} dB` : 'LOCK'})`
              : snapshot.activeStationName
              ? 'LOS / NO MARGIN'
              : 'IDLE RX'}
          </div>
          <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
            {snapshot.activeStationName
              ? `El ${snapshot.activeStationElDeg.toFixed(0)}° Az ${snapshot.activeStationAzDeg.toFixed(0)}° · Δf ${snapshot.activeDopplerKhz}k`
              : 'Out of ISTRAC LOS'}
          </div>
        </div>

        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Onboard Data Buffer</div>
          <div className="text-xl font-mono font-semibold text-blue-300 tabular-nums mt-1">
            {snapshot.dataBufferMb.toFixed(1)} <span className="text-xs text-slate-400">MB</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            Downlinked {snapshot.totalDownlinkedMb.toFixed(1)} MB
          </div>
        </div>
      </div>

      {/* Synchronized 3D Orbit + Live Telemetry Chart & Event Timeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 min-h-[460px]">
          <OrbitalViewport3D
            mission={activeMission}
            externalElapsedMinutes={snapshot.elapsedMinutes}
          />
        </div>

        <div className="xl:col-span-5 flex flex-col gap-5">
          {/* Real-time SoC & Solar Plot */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
            <h2 className="text-sm font-display font-semibold text-white mb-3">
              Real-Time Simulated Battery & Power Trace
            </h2>
            <div className="h-[195px] w-full">
              {history.length < 2 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  Press &ldquo;Start Simulation&rdquo; to plot live orbital telemetry.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={history} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="minute"
                      stroke="#64748b"
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      tickFormatter={(v) => `${v}m`}
                    />
                    <YAxis
                      domain={[0, 100]}
                      stroke="#64748b"
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0b1222',
                        borderColor: '#1e293b',
                        fontSize: '12px',
                        borderRadius: '8px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="soc"
                      name="Battery SoC (%)"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.18}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Chronological Mission Event Timeline */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 flex-1 flex flex-col">
            <h2 className="text-sm font-display font-semibold text-white mb-3">
              Mission Timeline Event Log
            </h2>
            <div className="space-y-2 overflow-y-auto max-h-[225px] pr-1">
              {snapshot.events.map((ev) => (
                <div
                  key={ev.id}
                  className="text-xs flex items-start gap-2.5 pb-2 border-b border-slate-800/60"
                >
                  <span className="font-mono text-slate-500 shrink-0 tabular-nums">
                    T+{ev.minute.toFixed(1)}m
                  </span>
                  <span
                    className={
                      ev.type === 'power'
                        ? 'text-rose-300'
                        : ev.type === 'comms'
                        ? 'text-emerald-300'
                        : ev.type === 'payload'
                        ? 'text-purple-300'
                        : 'text-slate-300'
                    }
                  >
                    {ev.message}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
