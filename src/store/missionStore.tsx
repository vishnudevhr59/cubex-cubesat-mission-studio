import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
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
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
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
  SpecialOpsConfig,
} from '../types/mission';

const STORAGE_KEY_MISSIONS = 'cubex_mission_studio_ursc_missions_v3';
const STORAGE_KEY_ACTIVE = 'cubex_mission_studio_ursc_active_id_v3';

export const DEFAULT_SPECIAL_OPS: SpecialOpsConfig = {
  idrssRelayEnabled: true,
  spadexPowerTransferOn: true,
  spadexClosingRateMs: 0.15,
  tdsEpActive: true,
  tdsQkdActive: true,
};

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
    id: 'preset-isl-3u-sso',
    name: 'ISL 3U SSO Earth Observation',
    designation: 'URSC-3U-EO26',
    objective: 'Earth Observation',
    objectiveSummary:
      'PSLV 500 km Sun-Synchronous 3U CubeSat baseline: 20 W GaAs solar panels, 40 Wh Li-Ion battery (DoD ≤ 20%), 10 m GSD VNIR camera, and 360 MB/day S-Band ISTRAC downlink.',
    observationTargetSummary: 'Bengaluru Peenya, Western Ghats, Indo-Gangetic agricultural corridor, and Sundarbans delta',
    payloadType: 'Multispectral Optical Imager',
    formFactor: '3U',
    durationMonths: 24,
    dataRequirementMbPerDay: 360,
    collectionFrequencyPerDay: 6,
    orbit: {
      launchProfile: 'pslv-sso',
      altitudeKm: 500,
      inclinationDeg: 97.4,
      raanDeg: 42,
      initialAnomalyDeg: 18,
    },
    power: {
      busPowerMode: 'Nominal',
      solarCellAreaM2: 0.056,
      solarCellEfficiencyPct: 29.8,
      solarPeakGenerationW: 20.0,
      solarEfficiencyFactor: 0.85,
      batteryCapacityWh: 40,
      initialBatterySoC: 92,
      minSafeSoC: 80, // Enforces Li-Ion DoD <= 20%
      obcPowerW: 0.65,
      adcsPowerW: 1.15,
      epsThermalPowerW: 0.55,
      commsRxPowerW: 0.3,
      commsTxPowerW: 4.2,
      payloadStandbyW: 0.25,
      payloadActiveW: 5.2,
      payloadDutyCyclePct: 14,
      commsDutyCyclePct: 11,
    },
    adcs: {
      starTrackerModel: 'LEOS Nano Star Tracker (NST)',
      sunSensorModel: 'LEOS Digital Fine Sun Sensor (DFSS)',
      pointingAccuracyArcsec: 24,
      jitterArcsecPerSec: 2.1,
      reactionWheelMaxNms: 0.018,
      initialMomentumNms: 0.004,
      disturbanceTorqueMicroNm: 1.2,
      slewDutyCyclePct: 18,
      magnetorquerEnabled: true,
      magnetorquerDipoleAm2: 0.45,
      ccsdsApidHex: '0x024',
    },
    comms: {
      band: 'S-Band',
      ...ANTENNA_BAND_SPECS['S-Band'],
      downlinkRateKbps: 2048,
      transmitPowerW: 4.2,
      satAntennaGainDbi: 6.5,
    },
    targets: [
      {
        id: 't-blr-ghats',
        name: 'Bengaluru & Western Ghats',
        region: 'Southern India',
        lat: 13.03,
        lon: 77.51,
        priority: 'High',
        swathKm: 165,
        windowMinutesPerDay: 12,
        enabled: true,
      },
      {
        id: 't-gangetic',
        name: 'Indo-Gangetic Basin',
        region: 'Northern India',
        lat: 26.85,
        lon: 80.94,
        priority: 'High',
        swathKm: 180,
        windowMinutesPerDay: 14,
        enabled: true,
      },
      {
        id: 't-sundarbans',
        name: 'Sundarbans Coastal Delta',
        region: 'Bay of Bengal',
        lat: 21.95,
        lon: 89.18,
        priority: 'Medium',
        swathKm: 150,
        windowMinutesPerDay: 10,
        enabled: true,
      },
    ],
    groundStations: DEFAULT_ISTRAC_STATIONS.map((s) => ({ ...s })),
    specialOps: { ...DEFAULT_SPECIAL_OPS },
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-spadex-c60',
    name: 'PSLV-C60 / SpaDeX Autonomous Docking',
    designation: 'ISRO-SDX01-02',
    objective: 'Scientific Data Collection',
    objectiveSummary:
      'Twin-spacecraft Space Docking Experiment (SDX-01 Chaser & SDX-02 Target) at 470 km, 55.0° demonstrating Bharatiya Docking System (BDS) closed-loop rendezvous and inter-satellite power transfer.',
    observationTargetSummary: 'SDX-01/SDX-02 proximity rendezvous corridor, ISTRAC Peenya, Lucknow, Mauritius, and Brunei',
    payloadType: 'Wide-Swath RGB Disaster Camera',
    formFactor: '6U',
    durationMonths: 24,
    dataRequirementMbPerDay: 420,
    collectionFrequencyPerDay: 8,
    orbit: {
      launchProfile: 'spadex-c60',
      altitudeKm: 470,
      inclinationDeg: 55.0,
      raanDeg: 64,
      initialAnomalyDeg: 24,
    },
    power: {
      busPowerMode: 'Nominal',
      solarCellAreaM2: 0.105,
      solarCellEfficiencyPct: 29.5,
      solarPeakGenerationW: 38.0,
      solarEfficiencyFactor: 0.84,
      batteryCapacityWh: 104,
      initialBatterySoC: 90,
      minSafeSoC: 78,
      obcPowerW: 1.2,
      adcsPowerW: 2.6,
      epsThermalPowerW: 1.0,
      commsRxPowerW: 0.45,
      commsTxPowerW: 4.5,
      payloadStandbyW: 0.45,
      payloadActiveW: 7.5,
      payloadDutyCyclePct: 16,
      commsDutyCyclePct: 14,
    },
    adcs: {
      starTrackerModel: 'LEOS Micro Star Sensor + Proximity Lidar',
      sunSensorModel: 'LEOS Digital Fine Sun Sensor (DFSS)',
      pointingAccuracyArcsec: 12,
      jitterArcsecPerSec: 1.1,
      reactionWheelMaxNms: 0.05,
      initialMomentumNms: 0.009,
      disturbanceTorqueMicroNm: 1.8,
      slewDutyCyclePct: 24,
      magnetorquerEnabled: true,
      magnetorquerDipoleAm2: 0.9,
      ccsdsApidHex: '0x040',
    },
    comms: {
      band: 'S-Band',
      ...ANTENNA_BAND_SPECS['S-Band'],
      downlinkRateKbps: 2048,
    },
    targets: [
      {
        id: 't-shar-sdx',
        name: 'SDSC SHAR Launch Corridor',
        region: 'India',
        lat: 13.72,
        lon: 80.23,
        priority: 'High',
        swathKm: 180,
        windowMinutesPerDay: 14,
        enabled: true,
      },
      {
        id: 't-peenya-sdx',
        name: 'ISTRAC Peenya Docking Ops',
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
    specialOps: {
      idrssRelayEnabled: true,
      spadexPowerTransferOn: true,
      spadexClosingRateMs: 0.18,
      tdsEpActive: false,
      tdsQkdActive: false,
    },
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-tds01-ep',
    name: 'PSLV-C63 / TDS-01 EP & QKD Demo',
    designation: 'URSC-TDS01-26',
    objective: 'Scientific Data Collection',
    objectiveSummary:
      'Technology Demonstrator Satellite-01 at 520 km, 97.5° SSO showcasing indigenous 300 mN Hall-effect Electric Propulsion orbit-raising and free-space Quantum Key Distribution (QKD) optical/RF secure links.',
    observationTargetSummary: 'SAC Ahmedabad Optical QKD Terminal, ISTRAC Bengaluru, and Polar Svalbard passes',
    payloadType: 'Langmuir Plasma & Magnetometer Suite',
    formFactor: '12U',
    durationMonths: 36,
    dataRequirementMbPerDay: 1450,
    collectionFrequencyPerDay: 10,
    orbit: {
      launchProfile: 'tds01-ep',
      altitudeKm: 520,
      inclinationDeg: 97.5,
      raanDeg: 36,
      initialAnomalyDeg: 40,
    },
    power: {
      busPowerMode: 'Nominal',
      solarCellAreaM2: 0.21,
      solarCellEfficiencyPct: 30.2,
      solarPeakGenerationW: 76.0,
      solarEfficiencyFactor: 0.84,
      batteryCapacityWh: 196,
      initialBatterySoC: 92,
      minSafeSoC: 76,
      obcPowerW: 1.6,
      adcsPowerW: 3.1,
      epsThermalPowerW: 1.7,
      commsRxPowerW: 0.65,
      commsTxPowerW: 8.8,
      payloadStandbyW: 1.1,
      payloadActiveW: 16.5,
      payloadDutyCyclePct: 20,
      commsDutyCyclePct: 12,
    },
    adcs: {
      starTrackerModel: 'LEOS Dual-Head Micro Star Sensor (MSS-2)',
      sunSensorModel: 'LEOS Redundant Fine Sun Sensor (DFSS)',
      pointingAccuracyArcsec: 9,
      jitterArcsecPerSec: 0.9,
      reactionWheelMaxNms: 0.12,
      initialMomentumNms: 0.02,
      disturbanceTorqueMicroNm: 2.6,
      slewDutyCyclePct: 20,
      magnetorquerEnabled: true,
      magnetorquerDipoleAm2: 1.8,
      ccsdsApidHex: '0x07F',
    },
    comms: {
      band: 'X-Band',
      ...ANTENNA_BAND_SPECS['X-Band'],
    },
    targets: [
      {
        id: 't-sac-qkd',
        name: 'SAC Ahmedabad QKD Optical Ground Station',
        region: 'Gujarat, India',
        lat: 23.02,
        lon: 72.52,
        priority: 'High',
        swathKm: 210,
        windowMinutesPerDay: 14,
        enabled: true,
      },
      {
        id: 't-blr-qkd',
        name: 'ISTRAC Bengaluru Peenya HQ',
        region: 'Karnataka, India',
        lat: 13.03,
        lon: 77.51,
        priority: 'High',
        swathKm: 200,
        windowMinutesPerDay: 14,
        enabled: true,
      },
    ],
    groundStations: DEFAULT_ISTRAC_STATIONS.map((s) => ({ ...s })),
    specialOps: {
      idrssRelayEnabled: true,
      spadexPowerTransferOn: false,
      spadexClosingRateMs: 0.1,
      tdsEpActive: true,
      tdsQkdActive: true,
    },
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-bas1-spadex-6u',
    name: 'Bharatiya Antariksh Station (BAS-1)',
    designation: 'ISRO-BAS1-LEO',
    objective: 'Scientific Data Collection',
    objectiveSummary:
      'Bharatiya Antariksh Station (BAS-1) 400 km, 51.6° LEO co-orbit spacecraft supporting visiting crew/cargo rendezvous, Bharatiya Docking System (BDS), and IDRSS GEO relay telemetry.',
    observationTargetSummary: 'BAS-1 co-orbital rendezvous corridor, SDSC SHAR ascent track, and Peenya ISTRAC ground passes',
    payloadType: 'Wide-Swath RGB Disaster Camera',
    formFactor: '6U',
    durationMonths: 36,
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
      solarEfficiencyFactor: 0.84,
      batteryCapacityWh: 104,
      initialBatterySoC: 90,
      minSafeSoC: 78,
      obcPowerW: 1.2,
      adcsPowerW: 2.6,
      epsThermalPowerW: 1.1,
      commsRxPowerW: 0.45,
      commsTxPowerW: 4.5,
      payloadStandbyW: 0.5,
      payloadActiveW: 8.2,
      payloadDutyCyclePct: 16,
      commsDutyCyclePct: 14,
    },
    adcs: {
      starTrackerModel: 'LEOS Micro Star Sensor (MSS) + Rendezvous Lidar',
      sunSensorModel: 'LEOS Digital Fine Sun Sensor (DFSS)',
      pointingAccuracyArcsec: 14,
      jitterArcsecPerSec: 1.2,
      reactionWheelMaxNms: 0.05,
      initialMomentumNms: 0.01,
      disturbanceTorqueMicroNm: 2.2,
      slewDutyCyclePct: 22,
      magnetorquerEnabled: true,
      magnetorquerDipoleAm2: 0.9,
      ccsdsApidHex: '0x024',
    },
    comms: {
      band: 'S-Band',
      ...ANTENNA_BAND_SPECS['S-Band'],
      downlinkRateKbps: 2048,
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
    specialOps: { ...DEFAULT_SPECIAL_OPS },
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-poem4-hosted',
    name: 'POEM-4 Hosted Payload Platform',
    designation: 'PSLV-POEM4-PS4',
    objective: 'Environmental Monitoring',
    objectiveSummary:
      'Stabilized PSLV PS4 upper-stage orbital testbed (380 km, 55.0°) hosting IN-SPACe startup & university experiments with shared solar power, NGC attitude control, and S-Band ISTRAC downlink.',
    observationTargetSummary: 'Indian Ocean atmospheric tracks, SHAR, Bengaluru Peenya, and Lucknow ground stations',
    payloadType: 'GNSS Radio Occultation Receiver',
    formFactor: '6U',
    durationMonths: 6,
    dataRequirementMbPerDay: 280,
    collectionFrequencyPerDay: 6,
    orbit: {
      launchProfile: 'poem-platform',
      altitudeKm: 380,
      inclinationDeg: 55.0,
      raanDeg: 68,
      initialAnomalyDeg: 32,
    },
    power: {
      busPowerMode: 'Nominal',
      solarCellAreaM2: 0.11,
      solarCellEfficiencyPct: 29.5,
      solarPeakGenerationW: 36.0,
      solarEfficiencyFactor: 0.82,
      batteryCapacityWh: 96,
      initialBatterySoC: 90,
      minSafeSoC: 76,
      obcPowerW: 1.0,
      adcsPowerW: 1.9,
      epsThermalPowerW: 0.9,
      commsRxPowerW: 0.4,
      commsTxPowerW: 4.5,
      payloadStandbyW: 0.4,
      payloadActiveW: 6.4,
      payloadDutyCyclePct: 18,
      commsDutyCyclePct: 12,
    },
    adcs: {
      starTrackerModel: 'LEOS Micro Star Sensor (PS4 NGC)',
      sunSensorModel: 'LEOS Digital Fine Sun Sensor (DFSS)',
      pointingAccuracyArcsec: 28,
      jitterArcsecPerSec: 2.5,
      reactionWheelMaxNms: 0.05,
      initialMomentumNms: 0.008,
      disturbanceTorqueMicroNm: 2.4,
      slewDutyCyclePct: 18,
      magnetorquerEnabled: true,
      magnetorquerDipoleAm2: 0.85,
      ccsdsApidHex: '0x010',
    },
    comms: {
      band: 'S-Band',
      ...ANTENNA_BAND_SPECS['S-Band'],
      downlinkRateKbps: 1024,
    },
    targets: [
      {
        id: 't-poem-blr',
        name: 'Bengaluru Peenya Telemetry Zone',
        region: 'India',
        lat: 13.03,
        lon: 77.51,
        priority: 'High',
        swathKm: 200,
        windowMinutesPerDay: 14,
        enabled: true,
      },
      {
        id: 't-poem-lko',
        name: 'Lucknow Atmospheric Calibration Site',
        region: 'India',
        lat: 26.91,
        lon: 80.95,
        priority: 'Medium',
        swathKm: 200,
        windowMinutesPerDay: 12,
        enabled: true,
      },
    ],
    groundStations: DEFAULT_ISTRAC_STATIONS.map((s) => ({ ...s })),
    specialOps: { ...DEFAULT_SPECIAL_OPS },
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-ursc-earthwatch-6u',
    name: 'URSC-6U BharatWatch SSO',
    designation: 'URSC-6U-EO01',
    objective: 'Earth Observation',
    objectiveSummary:
      'PSLV Sun-Synchronous 6U multispectral imaging spacecraft with LEOS Micro Star Sensor and ISTRAC X-Band payload downlink.',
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
      solarEfficiencyFactor: 0.84,
      batteryCapacityWh: 104,
      initialBatterySoC: 90,
      minSafeSoC: 76,
      obcPowerW: 1.1,
      adcsPowerW: 2.2,
      epsThermalPowerW: 1.15,
      commsRxPowerW: 0.45,
      commsTxPowerW: 8.5,
      payloadStandbyW: 0.55,
      payloadActiveW: 11.5,
      payloadDutyCyclePct: 18,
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
    ],
    groundStations: DEFAULT_ISTRAC_STATIONS.map((s) => ({ ...s })),
    specialOps: { ...DEFAULT_SPECIAL_OPS },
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
  // Cloud Sync (Firebase Auth + Firestore)
  user: User | null;
  cloudSyncing: boolean;
  cloudMissionIds: string[];
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  saveActiveMissionToCloud: () => Promise<void>;
  deleteCloudMission: (missionId: string) => Promise<void>;
}

const MissionContext = createContext<MissionContextValue | null>(null);

function loadInitialMissions(): MissionConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MISSIONS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].adcs && parsed[0].orbit?.launchProfile) {
        const existingIds = new Set(parsed.map((m: MissionConfig) => m.id));
        const missingPresets = PRESET_MISSIONS.filter((p) => !existingIds.has(p.id));
        return [...missingPresets, ...parsed];
      }
    }
  } catch {
    // Ignore storage parse error
  }
  return PRESET_MISSIONS;
}

function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `mission_${Date.now()}`;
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

  const [user, setUser] = useState<User | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudMissionIds, setCloudMissionIds] = useState<string[]>([]);

  const showToast = (msg: string, ms = 2600) => {
    setLastSavedToast(msg);
    window.setTimeout(() => setLastSavedToast(null), ms);
  };

  // Monitor Firebase Auth and fetch user's cloud-saved missions on sign-in
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setCloudMissionIds([]);
        return;
      }
      try {
        setCloudSyncing(true);
        const q = query(collection(db, 'missions'), where('ownerId', '==', nextUser.uid));
        const snap = await getDocs(q);
        const loadedIds: string[] = [];
        const loadedConfigs: MissionConfig[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (typeof data.payloadJson === 'string') {
            try {
              const parsed = JSON.parse(data.payloadJson) as MissionConfig;
              if (parsed && parsed.id && parsed.orbit && parsed.power && parsed.adcs) {
                loadedIds.push(parsed.id);
                loadedConfigs.push(parsed);
              }
            } catch {
              // ignore malformed record
            }
          }
        });
        setCloudMissionIds(loadedIds);
        if (loadedConfigs.length > 0) {
          setMissions((prev) => {
            const byId = new Map<string, MissionConfig>();
            prev.forEach((m) => byId.set(m.id, m));
            loadedConfigs.forEach((m) => byId.set(m.id, m));
            return Array.from(byId.values());
          });
          showToast(`Synced ${loadedConfigs.length} cloud mission${loadedConfigs.length > 1 ? 's' : ''}`);
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, 'missions');
        } catch {
          showToast('Cloud sync requires verified sign-in');
        }
      } finally {
        setCloudSyncing(false);
      }
    });
    return () => unsub();
  }, []);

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
      specialOps: {
        ...DEFAULT_SPECIAL_OPS,
        ...(prev.specialOps ?? {}),
        spadexPowerTransferOn: profileId === 'spadex-c60' || profileId === 'bas-spadex',
        tdsEpActive: profileId === 'tds01-ep',
        tdsQkdActive: profileId === 'tds01-ep',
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
    showToast(`Created "${trimmed}"`);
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
    showToast('Restored URSC/ISTRAC mission baseline');
  };

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google for Cloud Mission Sync');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled';
      showToast(msg.includes('popup-closed') ? 'Sign-in cancelled' : 'Sign-in failed');
    }
  };

  const signOutUser = async () => {
    await signOut(auth);
    setCloudMissionIds([]);
    showToast('Signed out of Cloud Mission Sync');
  };

  const saveActiveMissionToCloud = async () => {
    if (!auth.currentUser) {
      await signInWithGoogle();
      if (!auth.currentUser) return;
    }
    const uid = auth.currentUser.uid;
    const docId = sanitizeDocId(`${uid.slice(0, 8)}_${activeMission.id}`);
    const path = `missions/${docId}`;
    const ref = doc(db, 'missions', docId);
    try {
      setCloudSyncing(true);
      const existing = await getDoc(ref);
      const payloadJson = JSON.stringify(activeMission);
      if (existing.exists()) {
        await setDoc(
          ref,
          {
            ownerId: uid,
            missionId: docId,
            name: activeMission.name.slice(0, 120),
            designation: activeMission.designation.slice(0, 40),
            formFactor: activeMission.formFactor,
            launchProfile: activeMission.orbit.launchProfile,
            altitudeKm: activeMission.orbit.altitudeKm,
            inclinationDeg: activeMission.orbit.inclinationDeg,
            payloadJson,
            createdAt: existing.data().createdAt,
            updatedAt: serverTimestamp(),
          },
          { merge: false }
        );
      } else {
        await setDoc(ref, {
          ownerId: uid,
          missionId: docId,
          name: activeMission.name.slice(0, 120),
          designation: activeMission.designation.slice(0, 40),
          formFactor: activeMission.formFactor,
          launchProfile: activeMission.orbit.launchProfile,
          altitudeKm: activeMission.orbit.altitudeKm,
          inclinationDeg: activeMission.orbit.inclinationDeg,
          payloadJson,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setCloudMissionIds((prev) => (prev.includes(activeMission.id) ? prev : [...prev, activeMission.id]));
      showToast(`Synced "${activeMission.name}" to Cloud`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch {
        showToast('Cloud save failed — saved locally');
      }
    } finally {
      setCloudSyncing(false);
    }
  };

  const deleteCloudMission = async (missionId: string) => {
    if (!auth.currentUser) return;
    const docId = sanitizeDocId(`${auth.currentUser.uid.slice(0, 8)}_${missionId}`);
    const path = `missions/${docId}`;
    try {
      await deleteDoc(doc(db, 'missions', docId));
      setCloudMissionIds((prev) => prev.filter((id) => id !== missionId));
      showToast('Removed mission from Cloud');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        showToast('Could not remove cloud mission');
      }
    }
  };

  const triggerSaveNow = () => {
    try {
      localStorage.setItem(STORAGE_KEY_MISSIONS, JSON.stringify(missions));
      localStorage.setItem(STORAGE_KEY_ACTIVE, activeMission.id);
      if (auth.currentUser) {
        void saveActiveMissionToCloud();
      } else {
        showToast(`Saved "${activeMission.name}" locally`);
      }
    } catch {
      showToast('Local storage save failed');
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
        user,
        cloudSyncing,
        cloudMissionIds,
        signInWithGoogle,
        signOutUser,
        saveActiveMissionToCloud,
        deleteCloudMission,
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
