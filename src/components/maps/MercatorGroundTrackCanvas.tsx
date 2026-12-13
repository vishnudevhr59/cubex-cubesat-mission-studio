import React, { useEffect, useMemo, useRef } from 'react';
import {
  EARTH_RADIUS_KM,
  IDRSS_GEO_LON_DEG,
  computeElevationAngleDeg,
  computeIdrssRelayStatus,
  computeOrbitMetrics,
  propagateSubSatellitePoint,
} from '../../engine/orbitalPhysics';
import type { MissionConfig } from '../../types/mission';

interface MercatorGroundTrackCanvasProps {
  mission: MissionConfig;
  elapsedMinutes: number;
  activeStationCode: string | null;
  minHeightClass?: string;
}

const WORLD_POLYGONS: Array<Array<[number, number]>> = [
  // North America
  [
    [-168, 66], [-140, 70], [-95, 68], [-65, 60], [-56, 48], [-76, 36],
    [-82, 25], [-98, 22], [-90, 14], [-80, 9], [-105, 19], [-118, 32],
    [-125, 48], [-152, 60],
  ],
  // Greenland
  [[-52, 60], [-42, 60], [-20, 72], [-28, 82], [-58, 78]],
  // South America
  [
    [-78, 9], [-62, 11], [-35, -6], [-38, -22], [-55, -36],
    [-68, -54], [-75, -45], [-72, -18], [-81, -4],
  ],
  // Europe
  [
    [-10, 36], [5, 43], [16, 40], [28, 41], [42, 48], [60, 68],
    [28, 71], [6, 62], [-8, 52],
  ],
  // Svalbard
  [[11, 77], [24, 77], [26, 80], [13, 80]],
  // Africa
  [
    [-16, 15], [-6, 35], [11, 37], [32, 31], [43, 12], [51, 10],
    [40, -12], [32, -26], [19, -35], [12, -16], [8, 4], [-10, 5],
  ],
  // Asia + Indian Subcontinent
  [
    [40, 42], [60, 68], [105, 74], [145, 70], [170, 64], [156, 52],
    [135, 38], [122, 30], [108, 12], [100, 2], [96, 16], [89, 22],
    [85, 20], [80, 13], [77.5, 8], [74, 15], [72, 21], [68, 23],
    [66, 25], [52, 26], [36, 32],
  ],
  // Sri Lanka
  [[79.7, 9.5], [81.8, 7.5], [80.5, 6.0], [79.8, 7.2]],
  // Borneo / Brunei
  [[109, 1], [115, 5], [119, 5], [118, -3], [111, -3]],
  // Australia
  [[114, -22], [130, -12], [143, -12], [153, -28], [148, -38], [132, -33], [115, -34]],
  // Antarctica
  [[-180, -72], [-120, -74], [-60, -68], [0, -71], [70, -68], [140, -70], [180, -72], [180, -90], [-180, -90]],
];

export const MercatorGroundTrackCanvas: React.FC<MercatorGroundTrackCanvasProps> = ({
  mission,
  elapsedMinutes,
  activeStationCode,
  minHeightClass = 'min-h-[500px] lg:min-h-[540px]',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const metrics = useMemo(() => computeOrbitMetrics(mission), [mission]);

  // Precompute 2-orbit ground track anchored around current time window
  const trackPoints = useMemo(() => {
    const startT = Math.max(0, Math.floor(elapsedMinutes / metrics.periodMinutes) * metrics.periodMinutes);
    const duration = metrics.periodMinutes * 2.05;
    const pts: Array<{ lat: number; lon: number; isSunlit: boolean }> = [];
    for (let dt = 0; dt <= duration; dt += 0.6) {
      const p = propagateSubSatellitePoint(mission, startT + dt);
      pts.push({ lat: p.lat, lon: p.lon, isSunlit: p.isSunlit });
    }
    return pts;
  }, [mission, metrics.periodMinutes, Math.floor(elapsedMinutes / Math.max(1, metrics.periodMinutes))]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = container.clientWidth || 820;
    const height = container.clientHeight || 520;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const lonToX = (lon: number) => ((lon + 180) / 360) * width;
    const latToY = (lat: number) => ((90 - lat) / 180) * height;

    // 1. Deep Ocean Space Backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#071429');
    bgGrad.addColorStop(0.5, '#051024');
    bgGrad.addColorStop(1, '#071429');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Graticule Grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    for (let lon = -150; lon <= 150; lon += 30) {
      const x = lonToX(lon);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const y = latToY(lat);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    // Equator highlight
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, latToY(0));
    ctx.lineTo(width, latToY(0));
    ctx.stroke();

    // 3. Continents
    WORLD_POLYGONS.forEach((poly, idx) => {
      ctx.beginPath();
      poly.forEach(([lon, lat], i) => {
        const x = lonToX(lon);
        const y = latToY(lat);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fillStyle = idx === WORLD_POLYGONS.length - 1 ? 'rgba(148, 163, 184, 0.22)' : '#12314a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    });

    // 4. Day/Night Terminator Shading (Sub-solar longitude drifts -15°/hr from 10:30 AM India ~ 95°E)
    const sunLon = ((((95 - elapsedMinutes * 0.25) + 180) % 360) + 360) % 360 - 180;
    const sunLat = 12.0; // Vernal/Summer solar declination (~12°N)
    const sunLatRad = (sunLat * Math.PI) / 180;

    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 18, 0.56)';
    ctx.beginPath();
    const termSteps = 120;
    for (let i = 0; i <= termSteps; i++) {
      const lon = -180 + (i / termSteps) * 360;
      const dLonRad = ((lon - sunLon) * Math.PI) / 180;
      const termLatRad = Math.atan(-Math.cos(dLonRad) / Math.tan(sunLatRad));
      const termLat = (termLatRad * 180) / Math.PI;
      const x = lonToX(lon);
      const y = latToY(termLat);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    // Shade the night side (southern side when sunLat > 0)
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Glowing terminator edge
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    for (let i = 0; i <= termSteps; i++) {
      const lon = -180 + (i / termSteps) * 360;
      const dLonRad = ((lon - sunLon) * Math.PI) / 180;
      const termLat = (Math.atan(-Math.cos(dLonRad) / Math.tan(sunLatRad)) * 180) / Math.PI;
      const x = lonToX(lon);
      const y = latToY(termLat);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Sub-solar Sun-Vector Marker
    const sunX = lonToX(sunLon);
    const sunY = latToY(sunLat);
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 18);
    sunGlow.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
    sunGlow.addColorStop(0.5, 'rgba(245, 158, 11, 0.4)');
    sunGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText('☀ SUN', sunX + 12, sunY + 3);

    // 5. ISTRAC Ground Station Visibility Cones (Footprint Circles)
    const rSat = EARTH_RADIUS_KM + mission.orbit.altitudeKm;
    const minElRad = (10 * Math.PI) / 180;
    const visCentralAngleDeg =
      ((Math.acos((EARTH_RADIUS_KM * Math.cos(minElRad)) / rSat) - minElRad) * 180) / Math.PI;
    const radiusPxY = (visCentralAngleDeg / 180) * height;

    mission.groundStations
      .filter((gs) => gs.enabled)
      .forEach((gs) => {
        const gx = lonToX(gs.lon);
        const gy = latToY(gs.lat);
        const isLocked = activeStationCode === gs.code;
        const isBlr = gs.code === 'BLR';
        const cosLat = Math.max(0.28, Math.cos((gs.lat * Math.PI) / 180));
        const radiusPxX = Math.min(width * 0.22, ((visCentralAngleDeg / cosLat) / 360) * width);

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(gx, gy, radiusPxX, radiusPxY, 0, 0, Math.PI * 2);
        ctx.fillStyle = isLocked
          ? 'rgba(16, 185, 129, 0.24)'
          : isBlr
          ? 'rgba(6, 182, 212, 0.14)'
          : 'rgba(245, 158, 11, 0.09)';
        ctx.fill();
        ctx.strokeStyle = isLocked
          ? '#34d399'
          : isBlr
          ? 'rgba(34, 211, 238, 0.7)'
          : 'rgba(251, 191, 36, 0.55)';
        ctx.lineWidth = isLocked ? 2 : 1.1;
        ctx.stroke();

        // Station dot
        ctx.fillStyle = isLocked ? '#34d399' : isBlr ? '#22d3ee' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(gx, gy, isLocked ? 5 : 3.8, 0, Math.PI * 2);
        ctx.fill();

        // Callsign badge
        ctx.fillStyle = isLocked ? '#ecfdf5' : '#e2e8f0';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(gs.code, gx + 7, gy - 5);
        ctx.restore();
      });

    // 6. IDRSS-1 GEO Data Relay Satellite Node (0°N, 83°E)
    const idrssX = lonToX(IDRSS_GEO_LON_DEG);
    const idrssY = latToY(0);
    ctx.save();
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(idrssX, idrssY, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.moveTo(idrssX, idrssY - 6);
    ctx.lineTo(idrssX + 6, idrssY);
    ctx.lineTo(idrssX, idrssY + 6);
    ctx.lineTo(idrssX - 6, idrssY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e9d5ff';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText('IDRSS-1 (83°E GEO)', idrssX + 10, idrssY + 14);
    ctx.restore();

    // 7. Two-Orbit Ground Track + Camera Swath Footprint Ribbon
    const swathWidthPx = Math.max(8, Math.min(26, (metrics.swathFootprintKm / 111.32) * (height / 180) * 1.4));
    ctx.save();
    for (let i = 1; i < trackPoints.length; i++) {
      const prev = trackPoints[i - 1];
      const curr = trackPoints[i];
      if (Math.abs(curr.lon - prev.lon) > 180) continue; // skip antimeridian wrap
      const x1 = lonToX(prev.lon);
      const y1 = latToY(prev.lat);
      const x2 = lonToX(curr.lon);
      const y2 = latToY(curr.lat);

      // Swath ribbon translucent stroke
      ctx.strokeStyle = curr.isSunlit ? 'rgba(6, 182, 212, 0.16)' : 'rgba(99, 102, 241, 0.12)';
      ctx.lineWidth = swathWidthPx;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Centerline track
      ctx.strokeStyle = curr.isSunlit ? '#22d3ee' : '#818cf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();

    // 8. Live Spacecraft Position, Swath Box, Active ISTRAC RF Beam & IDRSS Relay Link
    const sub = propagateSubSatellitePoint(mission, elapsedMinutes);
    const sx = lonToX(sub.lon);
    const sy = latToY(sub.lat);

    // IDRSS relay arc when visible
    const idrssStatus = computeIdrssRelayStatus(sub.lat, sub.lon, mission.orbit.altitudeKm);
    if (idrssStatus.linked && (mission.specialOps?.idrssRelayEnabled ?? true)) {
      ctx.save();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + idrssX) / 2, Math.min(sy, idrssY) - 36, idrssX, idrssY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Active ISTRAC station RF beam + animated data packets
    const lockedGs = mission.groundStations.find((gs) => gs.code === activeStationCode);
    if (lockedGs) {
      const gx = lonToX(lockedGs.lon);
      const gy = latToY(lockedGs.lat);
      ctx.save();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(gx, gy);
      ctx.stroke();

      // Animated downlink packet dots
      const phase = ((performance.now() * 0.0012) % 1);
      for (let k = 0; k < 3; k++) {
        const t = (phase + k / 3) % 1;
        const px = sx + (gx - sx) * t;
        const py = sy + (gy - sy) * t;
        ctx.fillStyle = k % 2 === 0 ? '#34d399' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Camera swath footprint box around satellite
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.fillRect(sx - 11, sy - 11, 22, 22);
    ctx.strokeRect(sx - 11, sy - 11, 22, 22);

    // Spacecraft core icon
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Spacecraft callout
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillText(
      `${mission.designation} (${sub.lat.toFixed(1)}°, ${sub.lon.toFixed(1)}°)`,
      Math.min(width - 175, sx + 14),
      Math.max(18, sy - 10)
    );
    ctx.restore();
  }, [mission, elapsedMinutes, activeStationCode, trackPoints, metrics.swathFootprintKm]);

  const currentSub = propagateSubSatellitePoint(mission, elapsedMinutes);
  const idrss = computeIdrssRelayStatus(currentSub.lat, currentSub.lon, mission.orbit.altitudeKm);
  const blrGeom = computeElevationAngleDeg(
    currentSub.lat,
    currentSub.lon,
    mission.orbit.altitudeKm,
    13.034,
    77.512
  );

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full ${minHeightClass} bg-[#040710] rounded-xl border border-slate-800/90 overflow-hidden select-none`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Top-Left Map Legend */}
      <div className="pointer-events-none absolute top-3.5 left-4 z-10 space-y-1 bg-[#050914]/90 border border-slate-800/90 rounded-lg px-3 py-2">
        <div className="text-xs font-mono text-cyan-300">
          2D Mercator Ground-Track · {mission.orbit.altitudeKm} km · {mission.orbit.inclinationDeg.toFixed(1)}°
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
          <span className="text-amber-300">☀ Terminator &amp; Sun</span>
          <span className="text-cyan-300">■ Swath ({metrics.swathFootprintKm.toFixed(0)} km)</span>
          <span className="text-emerald-400">● ISTRAC Cones</span>
          <span className="text-purple-300">◆ IDRSS-1 ({idrss.linked ? 'LOCKED' : 'OCCULTED'})</span>
        </div>
      </div>

      {/* Bottom-Right Live BLR & IDRSS Summary */}
      <div className="pointer-events-none absolute bottom-3.5 right-4 z-10 bg-[#050914]/90 border border-slate-800/90 rounded-lg px-3 py-1.5 text-[11px] font-mono text-slate-300 tabular-nums">
        BLR Slant: {Math.round(blrGeom.slantRangeKm)} km · El {blrGeom.elevationDeg.toFixed(1)}° · IDRSS Range: {idrss.slantRangeKm.toLocaleString()} km
      </div>
    </div>
  );
};
