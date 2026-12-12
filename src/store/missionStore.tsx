import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  ANTENNA_BAND_SPECS,
  FORM_FACTOR_SPECS,
  computeGroundPasses24h,
  computeObservationWindows24h,
  computeOrbitMetrics,
  computePowerAnalysis,
} from '../engine/orbitalPhysics';
import type {
  AntennaBand,
  CubeSatFormFactor,
  GroundPass,
  MissionConfig,
  ModuleId,
  ObservationWindow,
  OrbitMetrics,
  PowerAnalysisResult,
} from '../types/mission';

const STORAGE_KEY_MISSIONS = 'cubex_mission_studio_missions_v1';
const STORAGE_KEY_ACTIVE = 'cubex_mission_studio_active_id_v1';

export const PRESET_MISSIONS: MissionConfig[] = [
  {
    id: 'preset-cubex-earthwatch',
    name: 'CubeX-1 EarthWatch',
    designation: 'CX-3U-EO01',
    objective: 'Earth Observation',
    objectiveSummary:
      'High-cadence multispectral coastal and urban land-use imaging across mid-latitude corridors in sun-synchronous LEO.',
    observationTargetSummary: 'Global coastal deltas, urban heat islands, and alpine glacier retreats',
    payloadType: 'Multispectral Optical Imager',
    formFactor: '3U',
    durationMonths: 24,
    dataRequirementMbPerDay: 420,
    collectionFrequencyPerDay: 6,
    orbit: {
      altitudeKm: 540,
      inclinationDeg: 97.5,
      raanDeg: 45,
      initialAnomalyDeg: 20,
    },
    power: {
      solarPeakGenerationW: 18.0,
      solarEfficiencyFactor: 0.78,
      batteryCapacityWh: 48,
      initialBatterySoC: 85,
      minSafeSoC: 30,
      obcPowerW: 0.75,
      adcsPowerW: 1.35,
      epsThermalPowerW: 0.65,
      commsRxPowerW: 0.35,
      commsTxPowerW: 4.2,
      payloadStandbyW: 0.3,
      payloadActiveW: 5.4,
      payloadDutyCyclePct: 18,
      commsDutyCyclePct: 12,
    },
    comms: {
      band: 'S-Band',
      ...ANTENNA_BAND_SPECS['S-Band'],
    },
    targets: [
      {
        id: 't-amazon',
        name: 'Amazon Basin Canopy',
        region: 'South America',
        lat: -3.46,
        lon: -62.21,
        priority: 'High',
        swathKm: 180,
        windowMinutesPerDay: 14,
        enabled: true,
      },
      {
        id: 't-med',
        name: 'Mediterranean Coastline',
        region: 'Europe / North Africa',
        lat: 37.98,
        lon: 15.28,
        priority: 'High',
        swathKm: 150,
        windowMinutesPerDay: 12,
        enabled: true,
      },
      {
        id: 't-bengal',
        name: 'Sundarbans Delta',
        region: 'South Asia',
        lat: 21.95,
        lon: 89.18,
        priority: 'Medium',
        swathKm: 140,
        windowMinutesPerDay: 10,
        enabled: true,
      },
      {
        id: 't-california',
        name: 'Sierra Nevada Watershed',
        region: 'North America',
        lat: 37.86,
        lon: -119.53,
        priority: 'Medium',
        swathKm: 160,
        windowMinutesPerDay: 11,
        enabled: true,
      },
      {
        id: 't-greatbarrier',
        name: 'Great Barrier Reef',
        region: 'Oceania',
        lat: -18.28,
        lon: 147.69,
        priority: 'Low',
        swathKm: 200,
        windowMinutesPerDay: 8,
        enabled: false,
      },
    ],
    groundStations: [
      {
        id: 'gs-svalbard',
        name: 'Svalbard KSAT (SvalSat)',
        country: 'Norway',
        lat: 78.23,
        lon: 15.4,
        minElevationDeg: 10,
        antennaGainDbi: 28,
        enabled: true,
      },
      {
        id: 'gs-bengaluru',
        name: 'Bengaluru ISTRAC',
        country: 'India',
        lat: 13.03,
        lon: 77.51,
        minElevationDeg: 10,
        antennaGainDbi: 26,
        enabled: true,
      },
      {
        id: 'gs-fairbanks',
        name: 'Fairbanks Polar Station',
        country: 'USA',
        lat: 64.86,
        lon: -147.85,
        minElevationDeg: 10,
        antennaGainDbi: 27,
        enabled: true,
      },
      {
        id: 'gs-santiago',
        name: 'Santiago Ground Node',
        country: 'Chile',
        lat: -33.45,
        lon: -70.66,
        minElevationDeg: 10,
        antennaGainDbi: 25,
        enabled: false,
      },
      {
        id: 'gs-canberra',
        name: 'Canberra Deep Space',
        country: 'Australia',
        lat: -35.4,
        lon: 148.98,
        minElevationDeg: 10,
        antennaGainDbi: 29,
        enabled: false,
      },
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-atmosense-1u',
    name: 'AtmoSense-1U EduSat',
    designation: 'CX-1U-AT04',
    objective: 'Atmospheric Observation',
    objectiveSummary:
      'University-class 1U CubeSat measuring upper-thermosphere electron density and GNSS radio occultation profiles.',
    observationTargetSummary: 'Equatorial & mid-latitude ionosphere scintillation zones',
    payloadType: 'GNSS Radio Occultation Receiver',
    formFactor: '1U',
    durationMonths: 12,
    dataRequirementMbPerDay: 14,
    collectionFrequencyPerDay: 8,
    orbit: {
      altitudeKm: 430,
      inclinationDeg: 51.6,
      raanDeg: 110,
      initialAnomalyDeg: 65,
    },
    power: {
      solarPeakGenerationW: 4.5,
      solarEfficiencyFactor: 0.72,
      batteryCapacityWh: 18,
      initialBatterySoC: 80,
      minSafeSoC: 35,
      obcPowerW: 0.45,
      adcsPowerW: 0.35,
      epsThermalPowerW: 0.25,
      commsRxPowerW: 0.2,
      commsTxPowerW: 1.8,
      payloadStandbyW: 0.15,
      payloadActiveW: 1.4,
      payloadDutyCyclePct: 35,
      commsDutyCyclePct: 14,
    },
    comms: {
      band: 'UHF',
      ...ANTENNA_BAND_SPECS.UHF,
    },
    targets: [
      {
        id: 't-eq-pac',
        name: 'Equatorial Ionosphere Belt',
        region: 'Pacific',
        lat: 2.1,
        lon: -140.5,
        priority: 'High',
        swathKm: 320,
        windowMinutesPerDay: 22,
        enabled: true,
      },
      {
        id: 't-south-atlantic',
        name: 'South Atlantic Anomaly',
        region: 'South Atlantic',
        lat: -26.0,
        lon: -42.0,
        priority: 'High',
        swathKm: 400,
        windowMinutesPerDay: 18,
        enabled: true,
      },
    ],
    groundStations: [
      {
        id: 'gs-bengaluru',
        name: 'Bengaluru ISTRAC',
        country: 'India',
        lat: 13.03,
        lon: 77.51,
        minElevationDeg: 10,
        antennaGainDbi: 16,
        enabled: true,
      },
      {
        id: 'gs-santiago',
        name: 'Santiago Ground Node',
        country: 'Chile',
        lat: -33.45,
        lon: -70.66,
        minElevationDeg: 10,
        antennaGainDbi: 16,
        enabled: true,
      },
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-agriscan-6u',
    name: 'AgriScan-6U Hyper',
    designation: 'CX-6U-AG09',
    objective: 'Agricultural Monitoring',
    objectiveSummary:
      '6U hyperspectral crop-health and soil-moisture monitoring constellation pathfinder with X-band payload downlink.',
    observationTargetSummary: 'Indo-Gangetic plain, US Midwest corn belt, and Nile Valley croplands',
    payloadType: 'Hyperspectral Vegetation Spectrometer',
    formFactor: '6U',
    durationMonths: 36,
    dataRequirementMbPerDay: 2400,
    collectionFrequencyPerDay: 10,
    orbit: {
      altitudeKm: 610,
      inclinationDeg: 97.8,
      raanDeg: 15,
      initialAnomalyDeg: 140,
    },
    power: {
      solarPeakGenerationW: 36.0,
      solarEfficiencyFactor: 0.8,
      batteryCapacityWh: 96,
      initialBatterySoC: 90,
      minSafeSoC: 30,
      obcPowerW: 1.2,
      adcsPowerW: 2.6,
      epsThermalPowerW: 1.4,
      commsRxPowerW: 0.6,
      commsTxPowerW: 8.5,
      payloadStandbyW: 0.8,
      payloadActiveW: 14.5,
      payloadDutyCyclePct: 24,
      commsDutyCyclePct: 10,
    },
    comms: {
      band: 'X-Band',
      ...ANTENNA_BAND_SPECS['X-Band'],
    },
    targets: [
      {
        id: 't-gangetic',
        name: 'Indo-Gangetic Plains',
        region: 'India',
        lat: 26.85,
        lon: 80.94,
        priority: 'High',
        swathKm: 220,
        windowMinutesPerDay: 16,
        enabled: true,
      },
      {
        id: 't-midwest',
        name: 'Midwest Corn Belt',
        region: 'USA',
        lat: 41.58,
        lon: -93.62,
        priority: 'High',
        swathKm: 240,
        windowMinutesPerDay: 16,
        enabled: true,
      },
      {
        id: 't-nile',
        name: 'Nile River Valley',
        region: 'Egypt',
        lat: 27.18,
        lon: 31.18,
        priority: 'Medium',
        swathKm: 160,
        windowMinutesPerDay: 12,
        enabled: true,
      },
    ],
    groundStations: [
      {
        id: 'gs-svalbard',
        name: 'Svalbard KSAT (SvalSat)',
        country: 'Norway',
        lat: 78.23,
        lon: 15.4,
        minElevationDeg: 10,
        antennaGainDbi: 34,
        enabled: true,
      },
      {
        id: 'gs-fairbanks',
        name: 'Fairbanks Polar Station',
        country: 'USA',
        lat: 64.86,
        lon: -147.85,
        minElevationDeg: 10,
        antennaGainDbi: 33,
        enabled: true,
      },
      {
        id: 'gs-canberra',
        name: 'Canberra Deep Space',
        country: 'Australia',
        lat: -35.4,
        lon: 148.98,
        minElevationDeg: 10,
        antennaGainDbi: 34,
        enabled: true,
      },
    ],
    updatedAt: new Date().toISOString(),
  },
];

interface MissionContextValue {
  missions: MissionConfig[];
  activeMission: MissionConfig;
  activeModule: ModuleId;
  setActiveModule: (mod: ModuleId) => void;
  selectMission: (id: string) => void;
  updateMission: (updater: (prev: MissionConfig) => MissionConfig) => void;
  setFormFactor: (ff: CubeSatFormFactor) => void;
  setAntennaBand: (band: AntennaBand) => void;
  createCustomMission: (name: string) => void;
  resetActiveMission: () => void;
  orbitMetrics: OrbitMetrics;
  powerAnalysis: PowerAnalysisResult;
  groundPasses: GroundPass[];
  observationWindows: ObservationWindow[];
  lastSavedToast: string | null;
  triggerSaveNow: () => void;
}

const MissionContext = createContext<MissionContextValue | null>(null);

function loadInitialMissions(): MissionConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MISSIONS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage parse error
  }
  return PRESET_MISSIONS;
}

export const MissionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [missions, setMissions] = useState<MissionConfig[]>(loadInitialMissions);
  const [activeId, setActiveId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ACTIVE);
      if (saved) return saved;
    } catch {
      // ignore
    }
    return PRESET_MISSIONS[0].id;
  });
  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [lastSavedToast, setLastSavedToast] = useState<string | null>(null);

  const activeMission = useMemo(
    () => missions.find((m) => m.id === activeId) ?? missions[0],
    [missions, activeId]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_MISSIONS, JSON.stringify(missions));
      localStorage.setItem(STORAGE_KEY_ACTIVE, activeMission.id);
    } catch {
      // Ignore quota errors
    }
  }, [missions, activeMission.id]);

  const updateMission = (updater: (prev: MissionConfig) => MissionConfig) => {
    setMissions((prevList) =>
      prevList.map((m) =>
        m.id === activeMission.id
          ? { ...updater(m), updatedAt: new Date().toISOString() }
          : m
      )
    );
  };

  const setFormFactor = (ff: CubeSatFormFactor) => {
    const spec = FORM_FACTOR_SPECS[ff];
    updateMission((prev) => ({
      ...prev,
      formFactor: ff,
      power: {
        ...prev.power,
        solarPeakGenerationW: spec.typicalSolarPeakW,
        batteryCapacityWh: spec.typicalBatteryWh,
      },
    }));
  };

  const setAntennaBand = (band: AntennaBand) => {
    const spec = ANTENNA_BAND_SPECS[band];
    updateMission((prev) => ({
      ...prev,
      comms: {
        band,
        ...spec,
      },
      power: {
        ...prev.power,
        commsTxPowerW: spec.transmitPowerW,
      },
    }));
  };

  const createCustomMission = (name: string) => {
    const trimmed = name.trim() || `CubeX-Custom-${missions.length + 1}`;
    const clone: MissionConfig = {
      ...JSON.parse(JSON.stringify(activeMission)),
      id: `custom-${Date.now()}`,
      name: trimmed,
      designation: `CX-${activeMission.formFactor}-${String(missions.length + 1).padStart(2, '0')}`,
      updatedAt: new Date().toISOString(),
    };
    setMissions((prev) => [clone, ...prev]);
    setActiveId(clone.id);
    setLastSavedToast(`Created "${trimmed}" in local storage`);
    setTimeout(() => setLastSavedToast(null), 2600);
  };

  const resetActiveMission = () => {
    const presetMatch = PRESET_MISSIONS.find((p) => p.id === activeMission.id) ?? PRESET_MISSIONS[0];
    setMissions((prev) =>
      prev.map((m) =>
        m.id === activeMission.id
          ? { ...JSON.parse(JSON.stringify(presetMatch)), id: m.id, updatedAt: new Date().toISOString() }
          : m
      )
    );
    setLastSavedToast('Restored default mission baseline');
    setTimeout(() => setLastSavedToast(null), 2600);
  };

  const triggerSaveNow = () => {
    try {
      localStorage.setItem(STORAGE_KEY_MISSIONS, JSON.stringify(missions));
      localStorage.setItem(STORAGE_KEY_ACTIVE, activeMission.id);
      setLastSavedToast(`Saved "${activeMission.name}" locally`);
      setTimeout(() => setLastSavedToast(null), 2400);
    } catch {
      setLastSavedToast('Local storage save failed');
      setTimeout(() => setLastSavedToast(null), 2400);
    }
  };

  const orbitMetrics = useMemo(() => computeOrbitMetrics(activeMission), [activeMission]);
  const powerAnalysis = useMemo(() => computePowerAnalysis(activeMission), [activeMission]);
  const groundPasses = useMemo(() => computeGroundPasses24h(activeMission), [activeMission]);
  const observationWindows = useMemo(
    () => computeObservationWindows24h(activeMission),
    [activeMission]
  );

  return (
    <MissionContext.Provider
      value={{
        missions,
        activeMission,
        activeModule,
        setActiveModule,
        selectMission: setActiveId,
        updateMission,
        setFormFactor,
        setAntennaBand,
        createCustomMission,
        resetActiveMission,
        orbitMetrics,
        powerAnalysis,
        groundPasses,
        observationWindows,
        lastSavedToast,
        triggerSaveNow,
      }}
    >
      {children}
    </MissionContext.Provider>
  );
};

export function useMission() {
  const ctx = useContext(MissionContext);
  if (!ctx) throw new Error('useMission must be used inside MissionProvider');
  return ctx;
}
