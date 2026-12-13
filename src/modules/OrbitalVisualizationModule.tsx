import React, { useState } from 'react';
import { Compass, Info, Orbit, Rocket } from 'lucide-react';
import { OrbitalViewport3D, type OrbitalLiveTelemetry } from '../components/three/OrbitalViewport3D';
import { INDIAN_LAUNCH_PROFILES } from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';
import type { IndianLaunchProfileId } from '../types/mission';

const LAUNCH_PROFILE_ORDER: IndianLaunchProfileId[] = [
  'pslv-sso',
  'spadex-c60',
  'tds01-ep',
  'bas-spadex',
  'poem-platform',
  'sslv-leo',
];

export const OrbitalVisualizationModule: React.FC = () => {
  const { activeMission, updateMission, setLaunchProfile, orbitMetrics } = useMission();
  const [livePos, setLivePos] = useState<OrbitalLiveTelemetry>({
    elapsedMinutes: 0,
    lat: 0,
    lon: 0,
    isSunlit: true,
    activeStation: null,
    activeStationCode: null,
    elevationDeg: null,
    azimuthDeg: null,
    dopplerKhz: null,
    ebN0Db: null,
    linkMarginDb: null,
    instantSolarW: 0,
    instantLoadW: 0,
    solarWingAngleDeg: 0,
    spadexRangeM: null,
    idrssLinked: true,
    idrssThroughputMbps: 4.2,
    busTempC: 18.4,
    heaterActive: false,
    batterySoCPct: 91.5,
    batteryDoDPct: 8.5,
  });

  const setOrbitField = (field: 'altitudeKm' | 'inclinationDeg' | 'raanDeg', value: number) => {
    updateMission((prev) => ({
      ...prev,
      orbit: { ...prev.orbit, launchProfile: 'custom', [field]: value },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            3D Orbital Visualization & Indian Launch Profiles
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Configure PSLV 500 km SSO, SSLV 450 km LEO, POEM Hosted Platform, or BAS-1 / SpaDeX 400 km co-orbit rendezvous trajectories with live ISTRAC beams.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400">
          {INDIAN_LAUNCH_PROFILES[activeMission.orbit.launchProfile].name} · Simulated Circular LEO
        </div>
      </div>

      {/* Indian Launch Vehicle Orbit Preset Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {LAUNCH_PROFILE_ORDER.map((id) => {
          const prof = INDIAN_LAUNCH_PROFILES[id];
          const active = activeMission.orbit.launchProfile === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setLaunchProfile(id)}
              className={`text-left p-4 rounded-xl border transition-colors ${
                active
                  ? 'bg-cyan-500/12 border-cyan-500/50'
                  : 'bg-[#0c1220] border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-display font-semibold text-white flex items-center gap-2">
                  <Rocket className={`w-4 h-4 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
                  {prof.name}
                </span>
                <span className="text-[11px] font-mono text-cyan-300">
                  {prof.altitudeKm} km · {prof.inclinationDeg}°
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-400 mt-1">{prof.vehicle}</div>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">{prof.description}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* 3D Orbital Canvas */}
        <div className="xl:col-span-8 min-h-[540px]">
          <OrbitalViewport3D mission={activeMission} onTelemetryTick={setLivePos} />
        </div>

        {/* Orbital Parameters & Live Simulated Position */}
        <div className="xl:col-span-4 flex flex-col gap-5">
          {/* Live Propagated Telemetry */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-semibold text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-cyan-400" />
                Live Simulated Sub-Satellite Point
              </h2>
              <span
                className={`text-xs font-mono ${
                  livePos.isSunlit ? 'text-amber-300' : 'text-indigo-300'
                }`}
              >
                {livePos.isSunlit ? 'Sunlit Arc' : 'Eclipse Shadow'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-slate-400">Latitude</div>
                <div className="text-xl font-mono font-semibold text-white tabular-nums mt-0.5">
                  {livePos.lat.toFixed(2)}°
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Longitude</div>
                <div className="text-xl font-mono font-semibold text-white tabular-nums mt-0.5">
                  {livePos.lon.toFixed(2)}°
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Orbital Period</div>
                <div className="text-lg font-mono font-semibold text-cyan-300 tabular-nums mt-0.5">
                  {orbitMetrics.periodMinutes.toFixed(2)} <span className="text-xs text-slate-400">min</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Orbital Velocity</div>
                <div className="text-lg font-mono font-semibold text-cyan-300 tabular-nums mt-0.5">
                  {orbitMetrics.velocityKmS.toFixed(2)} <span className="text-xs text-slate-400">km/s</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">ISTRAC Link Status</span>
              <span className={`font-mono ${livePos.activeStation ? 'text-emerald-400' : 'text-slate-400'}`}>
                {livePos.activeStation ? `In View: ${livePos.activeStation}` : 'No Station in LOS'}
              </span>
            </div>
          </div>

          {/* Orbital Elements Controls */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-display font-semibold text-white flex items-center gap-2">
              <Orbit className="w-4 h-4 text-blue-400" />
              Orbital Geometry Parameters
            </h3>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Orbital Altitude</span>
                  <span className="font-mono tabular-nums text-cyan-300">{activeMission.orbit.altitudeKm} km</span>
                </div>
                <input
                  type="range"
                  min={320}
                  max={850}
                  step={10}
                  value={activeMission.orbit.altitudeKm}
                  onChange={(e) => setOrbitField('altitudeKm', Number(e.target.value))}
                  className="w-full"
                />
                <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                  <span>380 km (POEM)</span>
                  <span>400 km (BAS-1)</span>
                  <span>450 km (SSLV)</span>
                  <span>500 km (PSLV SSO)</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Inclination</span>
                  <span className="font-mono tabular-nums text-cyan-300">{activeMission.orbit.inclinationDeg.toFixed(1)}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={105}
                  step={0.1}
                  value={activeMission.orbit.inclinationDeg}
                  onChange={(e) => setOrbitField('inclinationDeg', Number(e.target.value))}
                  className="w-full"
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {[
                    { label: 'SSLV 37.2°', val: 37.2 },
                    { label: 'BAS-1 51.6°', val: 51.6 },
                    { label: 'POEM 55.0°', val: 55.0 },
                    { label: 'PSLV SSO 97.4°', val: 97.4 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setOrbitField('inclinationDeg', preset.val)}
                      className="px-2.5 py-1 text-[11px] font-mono bg-[#090e1a] border border-slate-700/80 rounded-md text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">RAAN (Ascending Node)</span>
                  <span className="font-mono tabular-nums text-cyan-300">{activeMission.orbit.raanDeg}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={355}
                  step={5}
                  value={activeMission.orbit.raanDeg}
                  onChange={(e) => setOrbitField('raanDeg', Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/80 text-xs text-slate-400 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-300 font-medium">
                <Info className="w-3.5 h-3.5 text-blue-400" />
                Demonstration Model Assumptions
              </div>
              <p className="leading-relaxed">
                Uses a circular Keplerian two-body orbit around a spherical Earth (R = 6,371 km) with constant sidereal rotation (15.04°/hr). Visual orbit altitude is radially exaggerated 2.5× for legibility. Does not connect to live ISTRAC or NORAD tracking feeds.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
