import React, { useState } from 'react';
import { Compass, Info, Orbit } from 'lucide-react';
import { OrbitalViewport3D } from '../components/three/OrbitalViewport3D';
import { useMission } from '../store/missionStore';

export const OrbitalVisualizationModule: React.FC = () => {
  const { activeMission, updateMission, orbitMetrics } = useMission();
  const [livePos, setLivePos] = useState({
    elapsedMinutes: 0,
    lat: 0,
    lon: 0,
    isSunlit: true,
    activeStation: null as string | null,
  });

  const setOrbitField = (field: 'altitudeKm' | 'inclinationDeg' | 'raanDeg', value: number) => {
    updateMission((prev) => ({
      ...prev,
      orbit: { ...prev.orbit, [field]: value },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            3D Orbital Visualization & Ground Track
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Simplified circular Low Earth Orbit (LEO) propagator illustrating inclination, Earth rotation westward shift, eclipse arc, and ground-station line-of-sight.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400">
          Simulated Two-Body Circular Model · J2 & Drag Omitted
        </div>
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
              <span className="text-slate-400">Ground Link Status</span>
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
                  <span>320 km (VLEO)</span>
                  <span>550 km (Nominal)</span>
                  <span>850 km (High LEO)</span>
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
                  step={0.5}
                  value={activeMission.orbit.inclinationDeg}
                  onChange={(e) => setOrbitField('inclinationDeg', Number(e.target.value))}
                  className="w-full"
                />
                <div className="flex gap-2 mt-2">
                  {[
                    { label: 'ISS 51.6°', val: 51.6 },
                    { label: 'Polar 90°', val: 90 },
                    { label: 'SSO 97.5°', val: 97.5 },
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
                Uses a circular Keplerian two-body orbit around a spherical Earth (R = 6,371 km) with constant sidereal rotation (15.04°/hr). Visual orbit altitude is radially exaggerated 2.5× for legibility. Does not connect to live NORAD TLE tracking feeds.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
