import React, { useMemo, useState } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { Radio, Satellite } from 'lucide-react';
import {
  IDRSS_GEO_LON_DEG,
  computeElevationAngleDeg,
  computeIdrssRelayStatus,
  propagateSubSatellitePoint,
} from '../../engine/orbitalPhysics';
import type { MissionConfig } from '../../types/mission';

interface GoogleMapsIstracViewProps {
  mission: MissionConfig;
  elapsedMinutes: number;
  activeStationCode: string | null;
  minHeightClass?: string;
}

const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export const GoogleMapsIstracView: React.FC<GoogleMapsIstracViewProps> = ({
  mission,
  elapsedMinutes,
  activeStationCode,
  minHeightClass = 'h-[500px] lg:h-[540px]',
}) => {
  const [selectedCode, setSelectedCode] = useState<string>('BLR');

  const sub = useMemo(
    () => propagateSubSatellitePoint(mission, elapsedMinutes),
    [mission, elapsedMinutes]
  );

  const idrss = useMemo(
    () => computeIdrssRelayStatus(sub.lat, sub.lon, mission.orbit.altitudeKm),
    [sub.lat, sub.lon, mission.orbit.altitudeKm]
  );

  const selectedStation = useMemo(
    () => mission.groundStations.find((gs) => gs.code === selectedCode) ?? mission.groundStations[0],
    [mission.groundStations, selectedCode]
  );

  const selectedGeom = useMemo(() => {
    if (!selectedStation) return null;
    return computeElevationAngleDeg(
      sub.lat,
      sub.lon,
      mission.orbit.altitudeKm,
      selectedStation.lat,
      selectedStation.lon
    );
  }, [sub.lat, sub.lon, mission.orbit.altitudeKm, selectedStation]);

  if (!GOOGLE_MAPS_KEY) {
    return (
      <div
        className={`relative w-full ${minHeightClass} bg-[#060b16] rounded-xl border border-slate-800/90 flex flex-col items-center justify-center p-6 text-center space-y-2`}
      >
        <Radio className="w-7 h-7 text-cyan-400" />
        <div className="text-sm font-display font-semibold text-white">
          Google Maps ISTRAC Network View Unavailable
        </div>
        <p className="text-xs text-slate-400 max-w-md">
          VITE_GOOGLE_MAPS_API_KEY is not configured in this environment. Switch to the 3D Earth Globe or 2D Mercator Ground-Track canvas above.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${minHeightClass} bg-[#040710] rounded-xl border border-slate-800/90 overflow-hidden`}
    >
      <APIProvider apiKey={GOOGLE_MAPS_KEY}>
        <GoogleMap
          style={{ width: '100%', height: '100%' }}
          defaultCenter={{ lat: 13.034, lng: 77.512 }}
          defaultZoom={3}
          mapId="DEMO_MAP_ID"
          colorScheme="DARK"
          gestureHandling="greedy"
          disableDefaultUI={false}
          streetViewControl={false}
          mapTypeControl={true}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        >
          {/* ISTRAC Global Ground Stations */}
          {mission.groundStations
            .filter((gs) => gs.enabled)
            .map((gs) => {
              const isLocked = activeStationCode === gs.code;
              const isBlr = gs.code === 'BLR';
              return (
                <AdvancedMarker
                  key={gs.id}
                  position={{ lat: gs.lat, lng: gs.lon }}
                  title={`${gs.name} (${gs.code})`}
                  onClick={() => setSelectedCode(gs.code)}
                >
                  <Pin
                    background={isLocked ? '#10b981' : isBlr ? '#06b6d4' : '#f59e0b'}
                    borderColor={isLocked ? '#a7f3d0' : '#0f172a'}
                    glyphColor="#050914"
                    glyph={gs.code}
                  />
                </AdvancedMarker>
              );
            })}

          {/* IDRSS-1 GEO Data Relay Sub-Satellite Point (0°N, 83°E) */}
          <AdvancedMarker
            position={{ lat: 0, lng: IDRSS_GEO_LON_DEG }}
            title="IDRSS-1 GEO Data Relay Satellite (83°E)"
            onClick={() => setSelectedCode('IDRSS')}
          >
            <Pin
              background={idrss.linked ? '#a855f7' : '#475569'}
              borderColor="#e9d5ff"
              glyphColor="#ffffff"
              glyph="GEO"
            />
          </AdvancedMarker>

          {/* Live Propagated Spacecraft Sub-Satellite Point */}
          <AdvancedMarker
            position={{ lat: sub.lat, lng: sub.lon }}
            title={`${mission.designation} (${sub.lat.toFixed(2)}°, ${sub.lon.toFixed(2)}°)`}
          >
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#050914]/95 border-2 border-cyan-400 text-[11px] font-mono font-bold text-cyan-200 shadow-lg">
              <Satellite className="w-3.5 h-3.5 text-amber-300" />
              <span>{mission.designation}</span>
            </div>
          </AdvancedMarker>
        </GoogleMap>
      </APIProvider>

      {/* Top-Left Live ISTRAC Overlay */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 bg-[#050914]/90 border border-slate-800 rounded-lg px-3 py-2 space-y-0.5">
        <div className="text-xs font-mono font-semibold text-cyan-300">
          ISTRAC Ground Segment Map · {mission.designation}
        </div>
        <div className="text-[11px] font-mono text-slate-300 tabular-nums">
          Sub-Sat: {sub.lat.toFixed(2)}°, {sub.lon.toFixed(2)}° · IDRSS-1:{' '}
          <span className={idrss.linked ? 'text-purple-300' : 'text-slate-500'}>
            {idrss.linked ? `LOCKED (${idrss.throughputMbps} Mbps)` : 'OCCULTED'}
          </span>
        </div>
      </div>

      {/* Bottom Selected Station Telemetry Strip */}
      <div className="absolute bottom-3 left-3 right-14 z-10 bg-[#050914]/92 border border-slate-700/80 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        {selectedCode === 'IDRSS' ? (
          <>
            <span className="text-purple-300 font-semibold">
              IDRSS-1 GEO Data Relay (0.0°N, 83.0°E · 35,786 km)
            </span>
            <span className="text-slate-300 tabular-nums">
              Status: {idrss.linked ? 'RELAY LOCKED' : 'EARTH OCCULTED'} · Slant {idrss.slantRangeKm.toLocaleString()} km
            </span>
          </>
        ) : selectedStation && selectedGeom ? (
          <>
            <span className="text-cyan-200 font-semibold">
              {selectedStation.name} ({selectedStation.lat.toFixed(2)}°N, {selectedStation.lon.toFixed(2)}°E)
            </span>
            <span className="text-slate-300 tabular-nums">
              El {selectedGeom.elevationDeg.toFixed(1)}° · Az {selectedGeom.azimuthDeg.toFixed(0)}° · Range{' '}
              {Math.round(selectedGeom.slantRangeKm)} km · G/T {selectedStation.gOverTDbK} dB/K
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
};
