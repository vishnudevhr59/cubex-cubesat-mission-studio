import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  ANTENNA_BAND_SPECS,
  FORM_FACTOR_SPECS,
  INDIAN_LAUNCH_PROFILES,
  computeADCSAnalysis,
  computeGroundPasses24h,
  computeObservationWindows24h,
  computeOrbitMetrics,
  computePowerAnalysis,
} from '../engine/orbitalPhysics';
import type {
  ADCSAnalysisResult,
  AntennaBand,
  CubeSatFormFactor,
  GroundPass,
  GroundStation,
  IndianLaunchProfileId,
  MissionConfig,
  ModuleId,
  ObservationWindow,
  OrbitMetrics,
  PowerAnalysisResult,
} from '../types/mission';

const STORAGE_KEY_MISSIONS = 'cubex_mission_studio_ursc_missions_v2';
const STORAGE_KEY_ACTIVE = 'cubex_mission_studio_ursc_active_id_v2';

export const DEFAULT_ISTRAC_STATIONS: GroundStation[] = [
  {
    id: 'gs-blr',
    code: 'BLR',
    name: 'Bengaluru (Peenya - ISTRAC HQ)',
    country: 'India',
    lat: 13.034,
    lon: 77.512,
    minElevationDeg: 10,
    antennaGainDbi: 44,
    gOverTDbK: 21.5,
    enabled: true,
  },
  {
    id: 'gs-lko',
    code: 'LKO',
    name: 'Lucknow (LKO - ISTRAC)',
    country: 'India',
    lat: 26.912,
    lon: 80.946,
    minElevationDeg: 10,
    antennaGainDbi: 40,
    gOverTDbK: 19.0,
    enabled: true,
  },
  {
    id: 'gs-mau',
    code: 'MAU',
    name: 'Mauritius (MAU - ISTRAC)',
    country: 'Mauritius',
    lat: -20.233,
    lon: 57.498,
    minElevationDeg: 10,
    antennaGainDbi: 42,
    gOverTDbK: 20.2,
    enabled: true,
  },
  {
    id: 'gs-bru',
    code: 'BRU',
    name: 'Brunei (BRU - ISTRAC)',
    country: 'Brunei',
    lat: 4.936,
    lon: 114.948,
    minElevationDeg: 10,
    antennaGainDbi: 41,
    gOverTDbK: 19.8,
    enabled: true,
  },
  {
    id: 'gs-svl',
    code: 'SVL',
    name: 'Svalbard (SVL - Polar Partner)',
    country: 'Norway',
    lat: 78.229,
    lon: 15.408,
    minElevationDeg: 10,
    antennaGainDbi: 44,
    gOverTDbK: 22.0,
    enabled: true,
  },
];

export const PRESET_MISSIONS: MissionConfig[] = [
  {
    id: 'preset-ursc-earthwatch-6u',
    name: 'URSC-6U BharatWatch SSO',
    designation: 'URSC-6U-EO01',
    objective: 'Earth Observation',
    objectiveSummary:
      'PSLV Sun-Synchronous 6U multispectral imaging spacecraft with LEOS Micro Star Sensor and ISTRAC S/X-Band telemetry & payload downlink.',
    observationTargetSummary: 'Indian subcontinent coastal zones, Western Ghats, Indo-Gangetic basin, and Bay of Bengal',
    payloadType: 'Multispectral Optical Imager',
    formFactor: '6U',
    durationMonths: 36,
    dataRequirementMbPerDay: 950,
    collectionFrequencyPerDay: 8,
    orbit: {
      launchProfile: 'pslv-sso',
      altitudeKm: 550,
      inclinationDeg: 97.6,
      raanDeg: 42,
      initialAnomalyDeg: 20,
    },
    power: {
      busPowerMode: 'Nominal',
      solarCellAreaM2: 0.105,
      solarCellEfficiencyPct: 29.5,
      solarPeakGenerationW: 38.0,
      solarEfficiencyFactor: 0.8,
      batteryCapacityWh: 104,
      initialBatterySoC: 88,
      minSafeSoC: 30,
      obcPowerW: 1.1,
      adcsPowerW: 2.2,
      epsThermalPowerW: 1.15,
      commsRxPowerW: 0.45,
      commsTxPowerW: 8.5,
      payloadStandbyW: 0.55,
      payloadActiveW: 11.5,
      payloadDutyCyclePct: 20,
      commsDutyCyclePct: 12,
    },
    adcs: {
      starTrackerModel: 'LEOS Micro Star Sensor (MSS)',
      sunSensorModel: 'LEOS Digital Fine Sun Sensor (DFSS)',
      pointingAccuracyArcsec: 18,
      jitterArcsecPerSec: 1.8,
      reactionWheelMaxNms: 0.05,
      initialMomentumNms: 0.012,
      disturbanceTorqueMicroNm: 1.9,
      slewDutyCyclePct: 22,
      magnetorquerEnabled: true,
      magnetorquerDipoleAm2: 0.85,
      ccsdsApidHex: '0x024',
    },
    comms: {
      band: 'X-Band',
      ...ANTENNA_BAND_SPECS['X-Band'],
    },
    targets: [
      {
        id: 't-gangetic',
        name: 'Indo-Gangetic Basin',
        region: 'India',
        lat: 26.85,
        lon: 80.94,
        priority: 'High',
        swathKm: 200,
        windowMinutesPerDay: 14,
        enabled: true,
      },
      {
        id: 't-ghats',
        name: 'Western Ghats & Bengaluru',
        region: 'India',
        lat: 13.03,
        lon: 77.51,
        priority: 'High',
        swathKm: 180,
        windowMinutesPerDay: 12,
        enabled: true,
      },
      {
        id: 't-sundarbans',
        name: 'Sundarbans Coastal Delta',
        region: 'Bay of Bengal',
        lat: 21.95,
        lon: 89.18,
        priority: 'High',
        swathKm: 160,
        windowMinutesPerDay: 11,
        enabled: true,
      },
      {
        id: 't-himalaya',
        name: 'Himalayan Cryosphere',
        region: 'Northern India',
        lat: 32.24,
        lon: 77.18,
        priority: 'Medium',
        swathKm: 190,
        windowMinutesPerDay: 10,
        enabled: true,
      },
    ],
    groundStations: DEFAULT_ISTRAC_STATIONS.map((s) => ({ ...s })),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-sslv-3u-disaster',
    name: 'SSLV-3U CycloneWatch LEO',
    designation: 'URSC-3U-DM04',
    objective: 'Disaster Observation Support',
    objectiveSummary:
      'Rapid-deployment 3U CubeSat launched on SSLV into 450 km circular LEO for cyclone & flood imaging with S-Band ISTRAC downlinks.',
    observationTargetSummary: 'Indian Ocean cyclone basins, coastal Andhra, Odisha, and Mauritius corridors',
    payloadType: 'Wide-Swath RGB Disaster Camera',
    formFactor: '3U',
    durationMonths: 18,
    dataRequirementMbPerDay: 380,
    collectionFrequencyPerDay: 7,
    orbit: {
      launchProfile: 'sslv-leo',
      altitudeKm: 450,
      inclinationDeg: 37.2,
      raanDeg: 95,
      initialAnomalyDeg: 45,
    },
    power: {
      busPowerMode: 'Nominal',
      solarCellAreaM2: 0.052,
      solarCellEfficiencyPct: 29.5,
      solarPeakGenerationW: 18.5,
      solarEfficiencyFactor: 0.78,
      batteryCapacityWh: 52,
      initialBatterySoC: 84,
      minSafeSoC: 30,
      obcPowerW: 0.75,
      adcsPowerW: 1.4,
      epsThermalPowerW: 0.7,
      commsRxPowerW: 0.35,
      commsTxPowerW: 4.5,
      payloadStandbyW: 0.3,
      payloadActiveW: 5.8,
      payloadDutyCyclePct: 18,
      commsDutyCyclePct: 14,
    },
    adcs: {
      starTrackerModel: 'LEOS Nano Star Tracker (NST)',
      sunSensorModel: 'LEOS Digital Fine Sun Sensor (DFSS)',
      pointingAccuracyArcsec: 32,
      jitterArcsecPerSec: 3.2,
      reactionWheelMaxNms: 0.018,
      initialMomentumNms: 0.006,
      disturbanceTorqueMicroNm: 1.4,
      slewDutyCyclePct: 28,
      magnetorquerEnabled: true,
      magnetorquerDipoleAm2: 0.4,
      ccsdsApidHex: '0x024',
    },
    comms: {
      band: 'S-Band',
      ...ANTENNA_BAND_SPECS['S-Band'],
    },
    targets: [
      {
        id: 't-bay-bengal',
        name: 'Bay of Bengal Cyclone Basin',
        region: 'Indian Ocean',
        lat: 16.5,
        lon: 86.2,
        priority: 'High',
        swathKm: 240,
        windowMinutesPerDay: 18,
        enabled: true,
      },
      {
        id: 't-arabian-sea',
        name: 'Arabian Sea Coastal Shelf',
        region: 'Western India',
        lat: 19.07,
        lon: 72.87,
        priority: 'High',
        swathKm: 220,
        windowMinutesPerDay: 15,
        enabled: true,
      },
    ],
    groundStations: DEFAULT_ISTRAC_STATIONS.map((s) => ({
      ...s,
      enabled: s.code !== 'SVL', // Mid-inclination SSLV uses BLR, LKO, MAU, BRU
    })),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-ursc-12u-hyperspec',
    name: 'URSC-12U AgriHyper MicroSat',
    designation: 'URSC-12U-AG12',
    objective: 'Agricultural Monitoring',
    objectiveSummary:
      'High-capability 12U microsatellite bus in PSLV 580 km SSO carrying a hyperspectral spectrometer, precision LEOS star trackers, and X-Band downlink.',
    observationTargetSummary: 'National crop belts, river catchment irrigation zones, and soil moisture transects',
    payloadType: 'Hyperspectral Vegetation Spectrometer',
    formFactor: '12U',
    durationMonths: 48,
    dataRequirementMbPerDay: 2800,
    collectionFrequencyPerDay: 12,
    orbit: {
      launchProfile: 'pslv-sso',
      altitudeKm: 580,
      inclinationDeg: 97.7,
      raanDeg: 28,
      initialAnomalyDeg: 110,
    },
    power: {
      busPowerMode: 'Payload Imaging',
      solarCellAreaM2: 0.205,
      solarCellEfficiencyPct: 30.0,
      solarPeakGenerationW: 74.0,
      solarEfficiencyFactor: 0.82,
      batteryCapacityWh: 196,
      initialBatterySoC: 90,
      minSafeSoC: 30,
      obcPowerW: 1.8,
      adcsPowerW: 3.4,
      epsThermalPowerW: 1.9,
      commsRxPowerW: 0.7,
      commsTxPowerW: 9.5,
      payloadStandbyW: 1.2,
      payloadActiveW: 18.5,
      payloadDutyCyclePct: 24,
      commsDutyCyclePct: 12,
    },
    adcs: {
      starTrackerModel: 'LEOS Dual-Head Micro Star Sensor (MSS-2)',
      sunSensorModel: 'LEOS Redundant Fine Sun Sensor (DFSS)',
      pointingAccuracyArcsec: 11,
      jitterArcsecPerSec: 1.1,
      reactionWheelMaxNms: 0.12,
      initialMomentumNms: 0.025,
      disturbanceTorqueMicroNm: 3.2,
      slewDutyCyclePct: 25,
      magnetorquerEnabled: true,
      magnetorquerDipoleAm2: 1.8,
      ccsdsApidHex: '0x040',
    },
    comms: {
      band: 'X-Band',
      ...ANTENNA_BAND_SPECS['X-Band'],
      transmitPowerW: 9.5,
      satAntennaGainDbi: 12.5,
    },
    targets: [
      {
        id: 't-punjab',
        name: 'Punjab-Haryana Grain Belt',
        region: 'India',
        lat: 30.73,
        lon: 76.78,
        priority: 'High',
        swathKm: 240,
        windowMinutesPerDay: 16,
        enabled: true,
      },
      {
        id: 't-deccan',
        name: 'Deccan Plateau Agro Zone',
        region: 'India',
        lat: 17.38,
        lon: 78.48,
        priority: 'High',
        swathKm: 240,
        windowMinutesPerDay: 15,
        enabled: true,
      },
      {
        id: 't-cauvery',
        name: 'Cauvery River Delta',
        region: 'Southern India',
        lat: 10.79,
        lon: 79.13,
        priority: 'Medium',
        swathKm: 180,
        windowMinutesPerDay: 12,
        enabled: true,
      },
    ],
    groundStations: DEFAULT_ISTRAC_STATIONS.map((s) => ({ ...s })),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-bas1-spadex-6u',
    name: 'BAS-1 / SpaDeX BDS Rendezvous',
    designation: 'URSC-6U-SDX01',
    objective: 'Scientific Data Collection',
    objectiveSummary:
      'Bharatiya Antariksh Station (BAS-1) 400 km, 51.6° LEO co-orbit spacecraft demonstrating SpaDeX Bharatiya Docking System (BDS) proximity navigation, lidar alignment, and power transfer.',
    observationTargetSummary: 'BAS-1 co-orbital rendezvous corridor, SDSC SHAR ascent track, and Peenya ISTRAC ground passes',
    payloadType: 'Wide-Swath RGB Disaster Camera',
    formFactor: '6U',
    durationMonths: 24,
    dataRequirementMbPerDay: 480,
    collectionFrequencyPerDay: 8,
    orbit: {
      launchProfile: 'bas-spadex',
      altitudeKm: 400,
      inclinationDeg: 51.6,
      raanDeg: 74,
      initialAnomalyDeg: 18,
    },
    power: {
      busPowerMode: 'Nominal',
      solarCellAreaM2: 0.105,
      solarCellEfficiencyPct: 29.5,
      solarPeakGenerationW: 38.0,
      solarEfficiencyFactor: 0.8,
      batteryCapacityWh: 104,
      initialBatterySoC: 88,
      minSafeSoC: 30,
      obcPowerW: 1.2,
      adcsPowerW: 2.8,
      epsThermalPowerW: 1.1,
      commsRxPowerW: 0.45,
      commsTxPowerW: 4.5,
      payloadStandbyW: 0.5,
      payloadActiveW: 8.5,
      payloadDutyCyclePct: 18,
      commsDutyCyclePct: 14,
    },
    adcs: {
      starTrackerModel: 'LEOS Micro Star Sensor (MSS) + Rendezvous Lidar',
      sunSensorModel: 'LEOS Digital Fine Sun Sensor (DFSS)',
      pointingAccuracyArcsec: 14,
      jitterArcsecPerSec: 1.2,
      reactionWheelMaxNms: 0.05,
      initialMomentumNms: 0.01,
      disturbanceTorqueMicroNm: 2.3,
      slewDutyCyclePct: 26,
      magnetorquerEnabled: true,
      magnetorquerDipoleAm2: 0.9,
      ccsdsApidHex: '0x024',
    },
    comms: {
      band: 'S-Band',
      ...ANTENNA_BAND_SPECS['S-Band'],
    },
    targets: [
      {
        id: 't-shar',
        name: 'SDSC SHAR Sriharikota',
        region: 'India',
        lat: 13.72,
        lon: 80.23,
        priority: 'High',
        swathKm: 180,
        windowMinutesPerDay: 14,
        enabled: true,
      },
      {
        id: 't-blr-peenya',
        name: 'ISTRAC Peenya Corridor',
        region: 'India',
        lat: 13.03,
        lon: 77.51,
        priority: 'High',
        swathKm: 180,
        windowMinutesPerDay: 14,
        enabled: true,
      },
    ],
    groundStations: DEFAULT_ISTRAC_STATIONS.map((s) => ({ ...s })),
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
  setLaunchProfile: (profileId: IndianLaunchProfileId) => void;
  setAntennaBand: (band: AntennaBand) => void;
  createCustomMission: (name: string) => void;
  resetActiveMission: () => void;
  orbitMetrics: OrbitMetrics;
  powerAnalysis: PowerAnalysisResult;
  adcsAnalysis: ADCSAnalysisResult;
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
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].adcs && parsed[0].orbit?.launchProfile) {
        const hasBas = parsed.some((m: MissionConfig) => m.id === 'preset-bas1-spadex-6u');
        if (!hasBas) {
          return [...parsed, PRESET_MISSIONS[PRESET_MISSIONS.length - 1]];
        }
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
        solarCellAreaM2: spec.typicalSolarAreaM2,
        batteryCapacityWh: spec.typicalBatteryWh,
      },
      adcs: {
        ...prev.adcs,
        reactionWheelMaxNms: spec.typicalRwMaxNms,
        magnetorquerDipoleAm2: spec.typicalMtqAm2,
      },
    }));
  };

  const setLaunchProfile = (profileId: IndianLaunchProfileId) => {
    const profile = INDIAN_LAUNCH_PROFILES[profileId];
    updateMission((prev) => ({
      ...prev,
      orbit: {
        ...prev.orbit,
        launchProfile: profileId,
        altitudeKm: profileId === 'custom' ? prev.orbit.altitudeKm : profile.altitudeKm,
        inclinationDeg: profileId === 'custom' ? prev.orbit.inclinationDeg : profile.inclinationDeg,
        raanDeg: profileId === 'custom' ? prev.orbit.raanDeg : profile.raanDeg,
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
    const trimmed = name.trim() || `URSC-Custom-${missions.length + 1}`;
    const clone: MissionConfig = {
      ...JSON.parse(JSON.stringify(activeMission)),
      id: `custom-${Date.now()}`,
      name: trimmed,
      designation: `URSC-${activeMission.formFactor}-${String(missions.length + 1).padStart(2, '0')}`,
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
    setLastSavedToast('Restored URSC/ISTRAC mission baseline');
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
  const adcsAnalysis = useMemo(() => computeADCSAnalysis(activeMission), [activeMission]);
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
        setLaunchProfile,
        setAntennaBand,
        createCustomMission,
        resetActiveMission,
        orbitMetrics,
        powerAnalysis,
        adcsAnalysis,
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
