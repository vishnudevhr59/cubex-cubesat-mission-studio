import React, { useMemo, useState } from 'react';
import { Camera, Globe2, Plus, Trash2 } from 'lucide-react';
import { generateGroundTrack } from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';
import type { ObservationTarget } from '../types/mission';

function projectLonLat(lon: number, lat: number, width: number, height: number) {
  const x = ((lon + 180) / 360) * width;
  const y = ((90 - lat) / 180) * height;
  return { x, y };
}

// Simplified vector continent outlines for crisp equirectangular ground-track map
const MAP_CONTINENTS: Array<Array<[number, number]>> = [
  [[-168, 66], [-140, 70], [-95, 68], [-65, 60], [-56, 48], [-76, 36], [-82, 25], [-98, 22], [-90, 14], [-80, 9], [-105, 19], [-118, 32], [-125, 48], [-152, 60]],
  [[-52, 60], [-42, 60], [-20, 72], [-28, 82], [-58, 78]],
  [[-78, 9], [-62, 11], [-35, -6], [-38, -22], [-55, -36], [-68, -54], [-75, -45], [-72, -18], [-81, -4]],
  [[-10, 36], [5, 43], [16, 40], [28, 41], [42, 48], [60, 68], [28, 71], [6, 62], [-8, 52]],
  [[-16, 15], [-6, 35], [11, 37], [32, 31], [43, 12], [51, 10], [40, -12], [32, -26], [19, -35], [12, -16], [8, 4], [-10, 5]],
  [[40, 42], [60, 68], [105, 74], [145, 70], [170, 64], [156, 52], [135, 38], [122, 30], [108, 12], [100, 2], [94, 18], [78, 8], [67, 25], [52, 26], [36, 32]],
  [[114, -22], [130, -12], [143, -12], [153, -28], [148, -38], [132, -33], [115, -34]],
];

export const PayloadObservationModule: React.FC = () => {
  const { activeMission, updateMission, orbitMetrics, observationWindows } = useMission();
  const [newName, setNewName] = useState('');
  const [newLat, setNewLat] = useState(28.6);
  const [newLon, setNewLon] = useState(77.2);
  const [newSwath, setNewSwath] = useState(180);

  const track = useMemo(
    () => generateGroundTrack(activeMission, Math.round(orbitMetrics.periodMinutes * 3), 1.5),
    [activeMission, orbitMetrics.periodMinutes]
  );

  // Split polyline segments whenever longitude wraps across +/-180 deg
  const trackPaths = useMemo(() => {
    const W = 900;
    const H = 450;
    const segments: string[] = [];
    let current = '';
    for (let i = 0; i < track.length; i++) {
      const pt = track[i];
      const { x, y } = projectLonLat(pt.lon, pt.lat, W, H);
      if (i === 0 || Math.abs(pt.lon - track[i - 1].lon) > 120) {
        if (current) segments.push(current);
        current = `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      } else {
        current += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
      }
    }
    if (current) segments.push(current);
    return segments;
  }, [track]);

  const totalEstimatedMbDay = observationWindows.reduce((s, w) => s + w.estimatedDataMb, 0);

  const toggleTarget = (id: string) => {
    updateMission((prev) => ({
      ...prev,
      targets: prev.targets.map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t)),
    }));
  };

  const removeTarget = (id: string) => {
    updateMission((prev) => ({
      ...prev,
      targets: prev.targets.filter((t) => t.id !== id),
    }));
  };

  const addTarget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const item: ObservationTarget = {
      id: `t-${Date.now()}`,
      name: newName.trim(),
      region: 'Custom ROI',
      lat: Math.max(-85, Math.min(85, newLat)),
      lon: Math.max(-180, Math.min(180, newLon)),
      priority: 'High',
      swathKm: newSwath,
      windowMinutesPerDay: 10,
      enabled: true,
    };
    updateMission((prev) => ({
      ...prev,
      targets: [...prev.targets, item],
    }));
    setNewName('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            Payload & Observation Planning
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Select global observation regions, inspect 3-orbit ground track intersections, and estimate daily science data volumes.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono text-slate-400">
          <span>Payload: {activeMission.payloadType}</span>
          <span aria-hidden="true">·</span>
          <span className="text-cyan-300">Est. Capture: {totalEstimatedMbDay.toFixed(1)} MB/day</span>
        </div>
      </div>

      {/* Interactive World Observation Map */}
      <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-cyan-400" />
            Interactive Observation Region & Ground Track Map
          </h2>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="text-cyan-400">— 3-Orbit Ground Track</span>
            <span className="text-purple-400">● Active Target ROI</span>
            <span className="text-slate-500">○ Inactive Target</span>
            <span>Click any target marker to toggle</span>
          </div>
        </div>

        <div className="w-full overflow-hidden rounded-lg border border-slate-800 bg-[#050a15]">
          <svg viewBox="0 0 900 450" className="w-full h-auto block">
            {/* Latitude / Longitude Graticule */}
            {[-120, -60, 0, 60, 120].map((lon) => {
              const { x } = projectLonLat(lon, 0, 900, 450);
              return (
                <line
                  key={`lon-${lon}`}
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={450}
                  stroke="#1e293b"
                  strokeWidth={lon === 0 ? 1.2 : 0.7}
                  strokeDasharray={lon === 0 ? undefined : '3 3'}
                />
              );
            })}
            {[-60, -30, 0, 30, 60].map((lat) => {
              const { y } = projectLonLat(0, lat, 900, 450);
              return (
                <line
                  key={`lat-${lat}`}
                  x1={0}
                  y1={y}
                  x2={900}
                  y2={y}
                  stroke="#1e293b"
                  strokeWidth={lat === 0 ? 1.2 : 0.7}
                  strokeDasharray={lat === 0 ? undefined : '3 3'}
                />
              );
            })}

            {/* Continents */}
            {MAP_CONTINENTS.map((poly, idx) => {
              const pts = poly
                .map(([lon, lat]) => {
                  const p = projectLonLat(lon, lat, 900, 450);
                  return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                })
                .join(' ');
              return (
                <polygon
                  key={idx}
                  points={pts}
                  fill="#13253a"
                  stroke="#244260"
                  strokeWidth={1.1}
                />
              );
            })}

            {/* Ground Track Segments */}
            {trackPaths.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="none"
                stroke="#06b6d4"
                strokeWidth={1.6}
                strokeOpacity={0.75}
              />
            ))}

            {/* Observation Target Markers */}
            {activeMission.targets.map((target) => {
              const { x, y } = projectLonLat(target.lon, target.lat, 900, 450);
              const radius = Math.max(10, Math.min(24, target.swathKm / 12));
              return (
                <g
                  key={target.id}
                  onClick={() => toggleTarget(target.id)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={x}
                    cy={y}
                    r={radius}
                    fill={target.enabled ? 'rgba(168, 85, 247, 0.22)' : 'rgba(100, 116, 139, 0.1)'}
                    stroke={target.enabled ? '#a855f7' : '#64748b'}
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={3.5}
                    fill={target.enabled ? '#d8b4fe' : '#64748b'}
                  />
                  <text
                    x={x + radius + 5}
                    y={y + 4}
                    fill={target.enabled ? '#e2e8f0' : '#64748b'}
                    fontSize={11}
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {target.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Target Manager + Collection Schedule */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Target List & Add Form */}
        <div className="xl:col-span-5 bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-display font-semibold text-white flex items-center gap-2">
              <Camera className="w-4 h-4 text-purple-400" />
              Observation Targets ({activeMission.targets.filter((t) => t.enabled).length} Active)
            </h3>
          </div>

          <div className="space-y-2">
            {activeMission.targets.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-[#090e1a] border border-slate-800"
              >
                <label className="flex items-center gap-3 cursor-pointer min-w-0">
                  <input
                    type="checkbox"
                    checked={t.enabled}
                    onChange={() => toggleTarget(t.id)}
                    className="rounded border-slate-600 accent-purple-500"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-200 truncate">{t.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {t.lat.toFixed(1)}°, {t.lon.toFixed(1)}° · Swath {t.swathKm} km
                    </div>
                  </div>
                </label>
                <button
                  type="button"
                  onClick={() => removeTarget(t.id)}
                  title="Remove Target"
                  className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={addTarget} className="pt-4 border-t border-slate-800 space-y-3">
            <div className="text-xs font-medium text-slate-300">Add Custom Observation Region</div>
            <input
              type="text"
              placeholder="Region name (e.g. Himalayan Glaciers)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#060912] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-500"
            />
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Lat (°)</label>
                <input
                  type="number"
                  step="0.5"
                  min={-85}
                  max={85}
                  value={newLat}
                  onChange={(e) => setNewLat(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#060912] border border-slate-700 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Lon (°)</label>
                <input
                  type="number"
                  step="0.5"
                  min={-180}
                  max={180}
                  value={newLon}
                  onChange={(e) => setNewLon(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#060912] border border-slate-700 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Swath (km)</label>
                <input
                  type="number"
                  step="20"
                  min={40}
                  max={500}
                  value={newSwath}
                  onChange={(e) => setNewSwath(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#060912] border border-slate-700 rounded-lg text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Observation Target
            </button>
          </form>
        </div>

        {/* Observation Schedule Table */}
        <div className="xl:col-span-7 bg-[#0c1220] border border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-display font-semibold text-white">
                24-Hour Predicted Observation Schedule
              </h3>
              <p className="text-xs text-slate-400">
                Computed from simplified circular ground-track proximity to active target regions
              </p>
            </div>
            <div className="text-xs font-mono text-cyan-300">
              {observationWindows.length} Windows · {totalEstimatedMbDay.toFixed(1)} MB/day
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="pb-2.5 font-medium">Target Region</th>
                  <th className="pb-2.5 font-medium">Orbit</th>
                  <th className="pb-2.5 font-medium">Start (Elapsed)</th>
                  <th className="pb-2.5 font-medium text-right">Window</th>
                  <th className="pb-2.5 font-medium text-right">Min Offset</th>
                  <th className="pb-2.5 font-medium text-right">Est. Volume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {observationWindows.map((w) => (
                  <tr key={w.id} className="text-slate-300 hover:bg-slate-800/30">
                    <td className="py-2.5 font-sans font-medium text-slate-200">{w.targetName}</td>
                    <td className="py-2.5 text-slate-400">#{w.orbitNumber}</td>
                    <td className="py-2.5">
                      T+{String(Math.floor(w.startMinute / 60)).padStart(2, '0')}h{' '}
                      {String(Math.round(w.startMinute % 60)).padStart(2, '0')}m
                    </td>
                    <td className="py-2.5 text-right">{w.durationMinutes} min</td>
                    <td className="py-2.5 text-right text-slate-400">{w.minRangeKm} km</td>
                    <td className="py-2.5 text-right text-cyan-300">{w.estimatedDataMb} MB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
