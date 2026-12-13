import type {
  ADCSAnalysisResult,
  AntennaBand,
  BusPowerMode,
  CCSDSPacketPreview,
  CubeSatComponentSpec,
  CubeSatFormFactor,
  GroundPass,
  IndianLaunchProfileId,
  MissionConfig,
  ObservationWindow,
  OrbitMetrics,
  PowerAnalysisResult,
  PowerModeSummary,
} from '../types/mission';

export const EARTH_RADIUS_KM = 6371.0;
export const EARTH_MU = 398600.4418; // km^3 / s^2
export const EARTH_ROTATION_DEG_PER_MIN = 360 / 1436.068; // Sidereal day ~ 1436.07 min
export const SPEED_OF_LIGHT_KM_S = 299792.458;
export const SOLAR_CONSTANT_W_M2 = 1361.0;

export const IDRSS_GEO_LON_DEG = 83.0; // IDRSS-1 GEO slot over Indian Ocean (83°E)
export const IDRSS_GEO_ALT_KM = 35786.0;

export const INDIAN_LAUNCH_PROFILES: Record<
  IndianLaunchProfileId,
  {
    id: IndianLaunchProfileId;
    name: string;
    vehicle: string;
    altitudeKm: number;
    inclinationDeg: number;
    raanDeg: number;
    orbitType: string;
    description: string;
  }
> = {
  'pslv-sso': {
    id: 'pslv-sso',
    name: 'ISL 3U SSO Earth Observation (500 km, 97.4°)',
    vehicle: 'PSLV-XL / PSLV-CA (SDSC SHAR)',
    altitudeKm: 500,
    inclinationDeg: 97.4,
    raanDeg: 42,
    orbitType: '500 km SSO (10:30 LTAN)',
    description:
      'Primary ISRO 3U/6U Sun-Synchronous Earth observation baseline: 20 W GaAs panels, 40 Wh Li-Ion (DoD ≤ 20%), 10 m GSD VNIR camera, and 360 MB/day S-Band ISTRAC downlink.',
  },
  'spadex-c60': {
    id: 'spadex-c60',
    name: 'PSLV-C60 / SpaDeX Autonomous Docking (470 km)',
    vehicle: 'PSLV-C60 · SDX-01 Chaser & SDX-02 Target',
    altitudeKm: 470,
    inclinationDeg: 55.0,
    raanDeg: 64,
    orbitType: '470 km, 55.0° Autonomous Docking',
    description:
      'Space Docking Experiment (SpaDeX) twin-spacecraft rendezvous demonstrating Bharatiya Docking System (BDS) closed-loop proximity approach and inter-satellite power transfer.',
  },
  'tds01-ep': {
    id: 'tds01-ep',
    name: 'PSLV-C63 / TDS-01 EP & QKD Demonstrator (520 km)',
    vehicle: 'PSLV-C63 · Technology Demonstrator Satellite-01',
    altitudeKm: 520,
    inclinationDeg: 97.5,
    raanDeg: 36,
    orbitType: '520 km SSO · High-Thrust EP & QKD',
    description:
      'Indigenous 300 mN Hall-effect Electric Propulsion orbit-raising platform paired with free-space Quantum Key Distribution (QKD) optical/RF secure link verification.',
  },
  'bas-spadex': {
    id: 'bas-spadex',
    name: 'Bharatiya Antariksh Station (BAS-1, 400 km)',
    vehicle: 'Bharatiya Antariksh Station (BAS-1) Co-Orbit',
    altitudeKm: 400,
    inclinationDeg: 51.6,
    raanDeg: 74,
    orbitType: '400 km, 51.6° BAS-1 Orbital Station',
    description:
      'Bharatiya Antariksh Station LEO co-orbit enabling visiting spacecraft rendezvous, autonomous docking corridors, and continuous IDRSS GEO data relay.',
  },
  'poem-platform': {
    id: 'poem-platform',
    name: 'POEM-4 Hosted Payload Platform (380 km)',
    vehicle: 'PSLV Orbital Experimental Module-4 (PS4)',
    altitudeKm: 380,
    inclinationDeg: 55.0,
    raanDeg: 68,
    orbitType: '380 km Hosted Payload LEO',
    description:
      'Stabilized PS4 upper-stage orbital testbed providing shared solar power, 3-axis NGC attitude control, and ISTRAC S-Band telemetry for IN-SPACe & academic payloads.',
  },
  'sslv-leo': {
    id: 'sslv-leo',
    name: 'SSLV 450 km Circular LEO',
    vehicle: 'SSLV-D3 / Commercial Small-Sat Launcher',
    altitudeKm: 450,
    inclinationDeg: 37.2,
    raanDeg: 95,
    orbitType: '450 km Mid-Inclination LEO',
    description:
      'Rapid-turnaround Small Satellite Launch Vehicle orbit delivering frequent passes over Bengaluru (Peenya), Lucknow, Mauritius, and Brunei.',
  },
  custom: {
    id: 'custom',
    name: 'Custom Orbital Elements',
    vehicle: 'User-Defined Launch Trajectory',
    altitudeKm: 500,
    inclinationDeg: 97.4,
    raanDeg: 45,
    orbitType: 'User-Configured LEO',
    description: 'Manual altitude, inclination, and ascending node specification.',
  },
};

export interface IdrssRelayStatus {
  linked: boolean;
  geoLonDeg: number;
  centralAngleDeg: number;
  slantRangeKm: number;
  relayBand: 'S/Ka-Band Inter-Satellite';
  throughputMbps: number;
}

/**
 * Evaluates line-of-sight from a LEO CubeSat to India's IDRSS-1 GEO Data Relay Satellite (0°N, 83°E).
 */
export function computeIdrssRelayStatus(
  satLat: number,
  satLon: number,
  altitudeKm: number
): IdrssRelayStatus {
  const toRad = Math.PI / 180;
  const lat1 = 0;
  const lat2 = satLat * toRad;
  const dLon = (satLon - IDRSS_GEO_LON_DEG) * toRad;
  const cosGamma = Math.max(-1, Math.min(1, Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(dLon)));
  const gammaRad = Math.acos(cosGamma);
  const centralAngleDeg = (gammaRad * 180) / Math.PI;

  const rLeo = EARTH_RADIUS_KM + altitudeKm;
  const rGeo = EARTH_RADIUS_KM + IDRSS_GEO_ALT_KM;
  // Maximum Earth-limb unobstructed central angle between LEO and GEO
  const maxUnobstructedRad =
    Math.acos(EARTH_RADIUS_KM / rLeo) + Math.acos(EARTH_RADIUS_KM / rGeo) - 0.04;
  const linked = gammaRad <= maxUnobstructedRad;

  const slantRangeKm = Math.sqrt(
    rLeo * rLeo + rGeo * rGeo - 2 * rLeo * rGeo * cosGamma
  );

  return {
    linked,
    geoLonDeg: IDRSS_GEO_LON_DEG,
    centralAngleDeg: Number(centralAngleDeg.toFixed(1)),
    slantRangeKm: Math.round(slantRangeKm),
    relayBand: 'S/Ka-Band Inter-Satellite',
    throughputMbps: linked ? Number((4.8 - (centralAngleDeg / 95) * 1.4).toFixed(1)) : 0,
  };
}

export const FORM_FACTOR_SPECS: Record<
  CubeSatFormFactor,
  {
    dimensionsCm: string;
    maxMassKg: number;
    typicalSolarPeakW: number;
    typicalSolarAreaM2: number;
    typicalBatteryWh: number;
    typicalRwMaxNms: number;
    typicalMtqAm2: number;
    units: { x: number; y: number; z: number };
    description: string;
  }
> = {
  '1U': {
    dimensionsCm: '10 × 10 × 10 cm',
    maxMassKg: 1.33,
    typicalSolarPeakW: 4.2,
    typicalSolarAreaM2: 0.012,
    typicalBatteryWh: 18,
    typicalRwMaxNms: 0.006,
    typicalMtqAm2: 0.15,
    units: { x: 1, y: 1, z: 1 },
    description: 'Compact student technology demonstrator and educational telemetry platform.',
  },
  '2U': {
    dimensionsCm: '10 × 10 × 20 cm',
    maxMassKg: 2.66,
    typicalSolarPeakW: 8.5,
    typicalSolarAreaM2: 0.024,
    typicalBatteryWh: 32,
    typicalRwMaxNms: 0.012,
    typicalMtqAm2: 0.25,
    units: { x: 1, y: 2, z: 1 },
    description: 'Extended volume supporting nadir optical sensors and deployable solar arrays.',
  },
  '3U': {
    dimensionsCm: '10 × 10 × 30 cm',
    maxMassKg: 4.5,
    typicalSolarPeakW: 18.5,
    typicalSolarAreaM2: 0.052,
    typicalBatteryWh: 52,
    typicalRwMaxNms: 0.018,
    typicalMtqAm2: 0.4,
    units: { x: 1, y: 3, z: 1 },
    description: 'URSC-aligned 3U nanosatellite bus with LEOS fine sun sensor, 3-axis ADCS, and S-Band TT&C.',
  },
  '6U': {
    dimensionsCm: '10 × 20 × 30 cm',
    maxMassKg: 12.0,
    typicalSolarPeakW: 38.0,
    typicalSolarAreaM2: 0.105,
    typicalBatteryWh: 104,
    typicalRwMaxNms: 0.05,
    typicalMtqAm2: 0.85,
    units: { x: 2, y: 3, z: 1 },
    description: 'Small-satellite Earth observation bus with LEOS Micro Star Sensor, dual deployable GaAs wings, and X-Band downlink.',
  },
  '12U': {
    dimensionsCm: '20 × 20 × 30 cm',
    maxMassKg: 24.0,
    typicalSolarPeakW: 74.0,
    typicalSolarAreaM2: 0.205,
    typicalBatteryWh: 196,
    typicalRwMaxNms: 0.12,
    typicalMtqAm2: 1.8,
    units: { x: 2, y: 3, z: 2 },
    description: 'High-capability URSC microsatellite-class 12U bus supporting high-resolution multispectral/SAR imaging and 10+ Mbps X-Band ISTRAC links.',
  },
};

export const ANTENNA_BAND_SPECS: Record<
  AntennaBand,
  {
    frequencyMhz: number;
    downlinkRateKbps: number;
    transmitPowerW: number;
    satAntennaGainDbi: number;
    requiredEbN0Db: number;
    antennaType: string;
    protocol: string;
  }
> = {
  UHF: {
    frequencyMhz: 437.425,
    downlinkRateKbps: 9.6,
    transmitPowerW: 1.8,
    satAntennaGainDbi: 0.5,
    requiredEbN0Db: 9.5,
    antennaType: 'Deployable Cantilevered Dipole',
    protocol: 'AX.25 / CCSDS Beacon',
  },
  'S-Band': {
    frequencyMhz: 2245.0,
    downlinkRateKbps: 1024,
    transmitPowerW: 4.5,
    satAntennaGainDbi: 6.0,
    requiredEbN0Db: 6.5,
    antennaType: 'Circularly Polarized S-Band Patch Array',
    protocol: 'CCSDS 133.0-B-2 / QPSK (ISTRAC TT&C)',
  },
  'X-Band': {
    frequencyMhz: 8210.0,
    downlinkRateKbps: 12500,
    transmitPowerW: 8.5,
    satAntennaGainDbi: 11.5,
    requiredEbN0Db: 6.8,
    antennaType: 'High-Gain X-Band Isoflux / Slotted Patch',
    protocol: 'CCSDS AOS / DVB-S2 Payload Downlink',
  },
};

export const CUBESAT_COMPONENTS: CubeSatComponentSpec[] = [
  {
    id: 'frame',
    name: 'Structural Frame (6061-T6 / 7075)',
    subsystem: 'Structure & Mechanisms (URSC)',
    massGrams: 340,
    typicalPowerW: '0.0 W (Passive)',
    functionSummary:
      'Provides mechanical rigidity, PSLV/SSLV launch-load survival, and standardized rail interfaces for orbital deployer pods.',
    engineeringNotes:
      'Hard-anodized 6061-T6 / 7075-T6 aluminum rails prevent cold welding inside P-POD, QuadPack, or 12U deployer canisters.',
    accentColor: '#94A3B8',
  },
  {
    id: 'solar',
    name: 'GaAs Triple-Junction Solar Arrays',
    subsystem: 'Electrical Power System (EPS)',
    massGrams: 440,
    typicalPowerW: '+4 to +74 W Gen',
    functionSummary:
      'Converts orbital solar irradiance (~1,361 W/m²) into regulated electrical power using space-qualified triple-junction GaAs cells (~29.5% BOL).',
    engineeringNotes:
      'Configured with body-mounted and hinged deployable wings with MPPT bus regulators and cosine sun-incidence tracking.',
    accentColor: '#06B6D4',
  },
  {
    id: 'battery',
    name: 'Li-Ion Battery Pack & Bus EPS',
    subsystem: 'Electrical Power System (EPS)',
    massGrams: 410,
    typicalPowerW: '0.35 W Quiescent',
    functionSummary:
      'Stores harvested solar energy to sustain operations across ~35% SSO eclipse periods, imaging bursts, and Eclipse Safe Mode survival.',
    engineeringNotes:
      'Space-grade Li-Ion 18650 pack with cell balancing, undervoltage load-shedding, and survival film heaters.',
    accentColor: '#10B981',
  },
  {
    id: 'obc',
    name: 'Onboard Computer & CCSDS Formatter',
    subsystem: 'Command & Data Handling (C&DH)',
    massGrams: 120,
    typicalPowerW: '0.5 – 1.2 W',
    functionSummary:
      'Executes flight software, manages mission timelines, formats CCSDS 133.0-B-2 telemetry packets (APID + CRC-16), and supervises watchdogs.',
    engineeringNotes:
      'Radiation-tolerant flight processor with EDAC memory, solid-state payload recorder, and autonomous fault-detection isolation & recovery (FDIR).',
    accentColor: '#3B82F6',
  },
  {
    id: 'adcs',
    name: 'ADCS + LEOS Star Tracker & Sun Sensor',
    subsystem: 'Attitude Determination & Control',
    massGrams: 540,
    typicalPowerW: '0.9 – 2.8 W',
    functionSummary:
      'Combines LEOS Micro Star Sensor and Digital Fine Sun Sensor with 3-axis reaction wheels and magnetorquers for arcsecond pointing stability.',
    engineeringNotes:
      'Executes B-dot detumbling after deployment, nadir imaging slews, and geomagnetic momentum desaturation to prevent wheel saturation.',
    accentColor: '#8B5CF6',
  },
  {
    id: 'comms',
    name: 'ISTRAC-Compatible S/X-Band Transceiver',
    subsystem: 'TT&C / Payload Downlink',
    massGrams: 185,
    typicalPowerW: '0.4 W RX / 4.5–8.5 W TX',
    functionSummary:
      'Handles uplink telecommands, CCSDS housekeeping telemetry, and high-rate payload downlink to ISTRAC ground stations.',
    engineeringNotes:
      'Supports coherent S-Band TT&C (2245 MHz) and high-rate X-Band (8210 MHz) CCSDS AOS framing with Doppler compensation.',
    accentColor: '#F59E0B',
  },
  {
    id: 'antenna',
    name: 'S/X-Band Patch & UHF Beacon Antennas',
    subsystem: 'RF Front-End',
    massGrams: 105,
    typicalPowerW: 'Passive RF Element',
    functionSummary:
      'Radiates circularly polarized S/X-Band beams for high-margin ISTRAC passes alongside omnidirectional UHF safe-mode recovery dipoles.',
    engineeringNotes:
      'Nadir-facing circularly polarized patch array minimizes polarization mismatch loss across varying pass elevation angles.',
    accentColor: '#EC4899',
  },
  {
    id: 'payload',
    name: 'Earth Observation / Science Payload',
    subsystem: 'Mission Payload',
    massGrams: 740,
    typicalPowerW: '0.3 W Standby / 5–16 W Active',
    functionSummary:
      'Primary optical, thermal, or hyperspectral instrument capturing calibrated imagery over designated Indian and global swaths.',
    engineeringNotes:
      'Baffled telescope with multi-coated sapphire optics, stray-light shield, and onboard CCSDS data compression.',
    accentColor: '#22D3EE',
  },
];

export function computeOrbitMetrics(mission: MissionConfig): OrbitMetrics {
  const h = Math.max(250, Math.min(1200, mission.orbit.altitudeKm));
  const r = EARTH_RADIUS_KM + h;
  const periodSec = 2 * Math.PI * Math.sqrt(Math.pow(r, 3) / EARTH_MU);
  const periodMinutes = periodSec / 60;
  const orbitsPerDay = 1440 / periodMinutes;
  const velocityKmS = Math.sqrt(EARTH_MU / r);

  const sinRho = EARTH_RADIUS_KM / r;
  const maxEclipseFraction = Math.asin(Math.min(1, sinRho)) / Math.PI;
  const incFactor =
    mission.orbit.inclinationDeg >= 94 && mission.orbit.inclinationDeg <= 102 ? 0.88 : 1.0;
  const eclipseFraction = Math.min(0.45, Math.max(0.18, maxEclipseFraction * incFactor));
  const eclipseMinutes = periodMinutes * eclipseFraction;
  const sunlitMinutes = periodMinutes - eclipseMinutes;
  const swathFootprintKm = 2 * h * Math.tan((12 * Math.PI) / 180);

  return {
    orbitalRadiusKm: r,
    periodMinutes,
    orbitsPerDay,
    velocityKmS,
    eclipseFraction,
    sunlitMinutes,
    eclipseMinutes,
    swathFootprintKm,
  };
}

export function propagateSubSatellitePoint(
  mission: MissionConfig,
  elapsedMinutes: number
): { lat: number; lon: number; isSunlit: boolean; phaseDeg: number } {
  const metrics = computeOrbitMetrics(mission);
  const incRad = (mission.orbit.inclinationDeg * Math.PI) / 180;
  const raanRad = (mission.orbit.raanDeg * Math.PI) / 180;
  const uRad =
    (mission.orbit.initialAnomalyDeg * Math.PI) / 180 +
    (2 * Math.PI * elapsedMinutes) / metrics.periodMinutes;

  const sinLat = Math.sin(incRad) * Math.sin(uRad);
  const latRad = Math.asin(Math.max(-1, Math.min(1, sinLat)));

  const y = Math.cos(incRad) * Math.sin(uRad);
  const x = Math.cos(uRad);
  const lonInertial = raanRad + Math.atan2(y, x);
  const earthRotRad = (EARTH_ROTATION_DEG_PER_MIN * elapsedMinutes * Math.PI) / 180;

  let lonDeg = ((lonInertial - earthRotRad) * 180) / Math.PI;
  lonDeg = ((((lonDeg + 180) % 360) + 360) % 360) - 180;
  const latDeg = (latRad * 180) / Math.PI;

  const normalizedPhase = (((uRad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
  const eclipseHalf = metrics.eclipseFraction / 2;
  const isSunlit = !(normalizedPhase > 0.5 - eclipseHalf && normalizedPhase < 0.5 + eclipseHalf);

  return {
    lat: latDeg,
    lon: lonDeg,
    isSunlit,
    phaseDeg: normalizedPhase * 360,
  };
}

export function generateGroundTrack(
  mission: MissionConfig,
  durationMinutes: number,
  stepMinutes = 1
): Array<{ minute: number; lat: number; lon: number; isSunlit: boolean }> {
  const points: Array<{ minute: number; lat: number; lon: number; isSunlit: boolean }> = [];
  for (let t = 0; t <= durationMinutes; t += stepMinutes) {
    const pt = propagateSubSatellitePoint(mission, t);
    points.push({ minute: t, lat: pt.lat, lon: pt.lon, isSunlit: pt.isSunlit });
  }
  return points;
}

/**
 * Computes Elevation, Azimuth (0-360° clockwise from North), Slant Range (km), and Central Angle.
 */
export function computeElevationAngleDeg(
  satLat: number,
  satLon: number,
  altitudeKm: number,
  gsLat: number,
  gsLon: number
): {
  elevationDeg: number;
  azimuthDeg: number;
  slantRangeKm: number;
  centralAngleDeg: number;
} {
  const toRad = Math.PI / 180;
  const lat1 = gsLat * toRad;
  const lat2 = satLat * toRad;
  const dLat = (satLat - gsLat) * toRad;
  const dLon = (satLon - gsLon) * toRad;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const centralAngleRad = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));

  const rSat = EARTH_RADIUS_KM + altitudeKm;
  const slantRangeKm = Math.sqrt(
    EARTH_RADIUS_KM * EARTH_RADIUS_KM +
      rSat * rSat -
      2 * EARTH_RADIUS_KM * rSat * Math.cos(centralAngleRad)
  );

  const cosLambda = Math.cos(centralAngleRad);
  const sinLambda = Math.sin(centralAngleRad);
  let elevationDeg = -90;
  if (sinLambda < 1e-6) {
    elevationDeg = centralAngleRad < 0.1 ? 90 : -90;
  } else {
    const elRad = Math.atan((cosLambda - EARTH_RADIUS_KM / rSat) / sinLambda);
    elevationDeg = (elRad * 180) / Math.PI;
  }

  // Forward spherical azimuth bearing from Ground Station -> Sub-satellite point
  const yAz = Math.sin(dLon) * Math.cos(lat2);
  const xAz = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const azimuthDeg = (((Math.atan2(yAz, xAz) * 180) / Math.PI) + 360) % 360;

  return {
    elevationDeg,
    azimuthDeg,
    slantRangeKm,
    centralAngleDeg: (centralAngleRad * 180) / Math.PI,
  };
}

/**
 * Simplified RF Link Budget calculator returning FSPL, Eb/N0 (dB), and Link Margin (dB).
 */
export function computeLinkBudgetDb(params: {
  slantRangeKm: number;
  elevationDeg: number;
  frequencyMhz: number;
  transmitPowerW: number;
  satAntennaGainDbi: number;
  gsGOverTDbK: number;
  downlinkRateKbps: number;
  requiredEbN0Db: number;
}): {
  fsplDb: number;
  atmLossDb: number;
  ebN0Db: number;
  linkMarginDb: number;
} {
  const fGhz = Math.max(0.1, params.frequencyMhz / 1000);
  const dKm = Math.max(100, params.slantRangeKm);
  const fsplDb = 92.45 + 20 * Math.log10(dKm) + 20 * Math.log10(fGhz);

  // Atmospheric & polarization loss increases at low elevation angles and higher frequencies (X-band)
  const sinEl = Math.max(0.15, Math.sin((Math.max(5, params.elevationDeg) * Math.PI) / 180));
  const freqFactor = fGhz > 5 ? 1.85 : fGhz > 1.5 ? 0.65 : 0.35;
  const atmLossDb = freqFactor / sinEl + 1.8; // includes 1.8 dB implementation + polarization losses

  const txPowerDbw = 10 * Math.log10(Math.max(0.1, params.transmitPowerW));
  const eirpDbw = txPowerDbw + params.satAntennaGainDbi - 1.2; // 1.2 dB cable/feeder loss
  const cOverN0 = eirpDbw - fsplDb - atmLossDb + params.gsGOverTDbK + 228.6;
  const bitRateDbHz = 10 * Math.log10(Math.max(1000, params.downlinkRateKbps * 1000));
  const ebN0Db = cOverN0 - bitRateDbHz;
  const linkMarginDb = ebN0Db - params.requiredEbN0Db;

  return {
    fsplDb: Number(fsplDb.toFixed(1)),
    atmLossDb: Number(atmLossDb.toFixed(1)),
    ebN0Db: Number(ebN0Db.toFixed(1)),
    linkMarginDb: Number(linkMarginDb.toFixed(1)),
  };
}

/**
 * Estimates Doppler shift (kHz) using finite-difference slant range rate over dt = 2 sec.
 */
export function computeInstantDopplerKhz(
  mission: MissionConfig,
  elapsedMinutes: number,
  gsLat: number,
  gsLon: number
): number {
  const dtMin = 2 / 60; // 2 seconds
  const p1 = propagateSubSatellitePoint(mission, elapsedMinutes - dtMin / 2);
  const p2 = propagateSubSatellitePoint(mission, elapsedMinutes + dtMin / 2);
  const g1 = computeElevationAngleDeg(p1.lat, p1.lon, mission.orbit.altitudeKm, gsLat, gsLon);
  const g2 = computeElevationAngleDeg(p2.lat, p2.lon, mission.orbit.altitudeKm, gsLat, gsLon);
  const rangeRateKmS = (g2.slantRangeKm - g1.slantRangeKm) / 2.0; // km/s
  const fHz = mission.comms.frequencyMhz * 1e6;
  const dopplerHz = -(rangeRateKmS / SPEED_OF_LIGHT_KM_S) * fHz;
  return Number((dopplerHz / 1000).toFixed(2));
}

/**
 * Predicts simplified ISTRAC communication passes over 24 hours with Az/El, Doppler shift, and Eb/N0 link margin.
 */
export function computeGroundPasses24h(mission: MissionConfig): GroundPass[] {
  const metrics = computeOrbitMetrics(mission);
  const enabledStations = mission.groundStations.filter((gs) => gs.enabled);
  const passes: GroundPass[] = [];
  const stepMin = 0.5;
  const totalMin = 1440;

  for (const gs of enabledStations) {
    let inPass = false;
    let aos = 0;
    let maxEl = -90;
    let azAtMaxEl = 0;
    let minRange = Infinity;
    let maxAbsDoppler = 0;

    for (let t = 0; t <= totalMin; t += stepMin) {
      const pos = propagateSubSatellitePoint(mission, t);
      const geom = computeElevationAngleDeg(
        pos.lat,
        pos.lon,
        mission.orbit.altitudeKm,
        gs.lat,
        gs.lon
      );

      if (geom.elevationDeg >= gs.minElevationDeg) {
        const dopp = Math.abs(computeInstantDopplerKhz(mission, t, gs.lat, gs.lon));
        if (!inPass) {
          inPass = true;
          aos = t;
          maxEl = geom.elevationDeg;
          azAtMaxEl = geom.azimuthDeg;
          minRange = geom.slantRangeKm;
          maxAbsDoppler = dopp;
        } else {
          if (geom.elevationDeg > maxEl) {
            maxEl = geom.elevationDeg;
            azAtMaxEl = geom.azimuthDeg;
            minRange = geom.slantRangeKm;
          }
          if (dopp > maxAbsDoppler) {
            maxAbsDoppler = dopp;
          }
        }
      } else if (inPass) {
        inPass = false;
        const duration = t - aos;
        if (duration >= 1.0) {
          const link = computeLinkBudgetDb({
            slantRangeKm: minRange,
            elevationDeg: maxEl,
            frequencyMhz: mission.comms.frequencyMhz,
            transmitPowerW: mission.comms.transmitPowerW,
            satAntennaGainDbi: mission.comms.satAntennaGainDbi,
            gsGOverTDbK: gs.gOverTDbK,
            downlinkRateKbps: mission.comms.downlinkRateKbps,
            requiredEbN0Db: mission.comms.requiredEbN0Db,
          });

          const linkStatus: GroundPass['linkStatus'] =
            link.linkMarginDb < 0 ? 'Negative' : link.linkMarginDb < 3 ? 'Marginal' : 'Positive';

          // Effective throughput accounts for CCSDS framing overhead (~78%); zero if link closes negative
          const effectiveKbps =
            link.linkMarginDb >= 0 ? mission.comms.downlinkRateKbps * 0.78 : 0;
          const mbDownlinked = (effectiveKbps * duration * 60) / (8 * 1024);

          passes.push({
            id: `${gs.id}-${Math.round(aos)}`,
            stationId: gs.id,
            stationCode: gs.code,
            stationName: gs.name,
            orbitNumber: Math.floor(aos / metrics.periodMinutes) + 1,
            aosMinute: aos,
            losMinute: t,
            durationMinutes: duration,
            maxElevationDeg: maxEl,
            azimuthAtMaxElDeg: azAtMaxEl,
            minSlantRangeKm: Math.round(minRange),
            maxDopplerKhz: Number(maxAbsDoppler.toFixed(1)),
            peakEbN0Db: link.ebN0Db,
            linkMarginDb: link.linkMarginDb,
            linkStatus,
            estimatedDownlinkMb: mbDownlinked,
          });
        }
      }
    }
  }

  return passes.sort((a, b) => a.aosMinute - b.aosMinute);
}

export function computeObservationWindows24h(mission: MissionConfig): ObservationWindow[] {
  const metrics = computeOrbitMetrics(mission);
  const enabledTargets = mission.targets.filter((t) => t.enabled);
  const windows: ObservationWindow[] = [];
  const stepMin = 1.0;
  const totalMin = 1440;

  const payloadDataRateMbPerMin: Record<string, number> = {
    'Multispectral Optical Imager': 42,
    'Thermal Infrared Radiometer': 18,
    'GNSS Radio Occultation Receiver': 6,
    'Hyperspectral Vegetation Spectrometer': 65,
    'Langmuir Plasma & Magnetometer Suite': 2.5,
    'Wide-Swath RGB Disaster Camera': 34,
  };
  const mbPerMin = payloadDataRateMbPerMin[mission.payloadType] ?? 24;

  for (const target of enabledTargets) {
    let inWindow = false;
    let startMin = 0;
    let minRange = Infinity;
    const accessRadiusKm = Math.max(target.swathKm * 2.5, 950);

    for (let t = 0; t <= totalMin; t += stepMin) {
      const pos = propagateSubSatellitePoint(mission, t);
      const { centralAngleDeg } = computeElevationAngleDeg(
        pos.lat,
        pos.lon,
        mission.orbit.altitudeKm,
        target.lat,
        target.lon
      );
      const groundDistKm = (centralAngleDeg * Math.PI * EARTH_RADIUS_KM) / 180;

      if (groundDistKm <= accessRadiusKm) {
        if (!inWindow) {
          inWindow = true;
          startMin = t;
          minRange = groundDistKm;
        } else if (groundDistKm < minRange) {
          minRange = groundDistKm;
        }
      } else if (inWindow) {
        inWindow = false;
        const duration = Math.max(1, t - startMin);
        windows.push({
          id: `${target.id}-${Math.round(startMin)}`,
          targetId: target.id,
          targetName: target.name,
          orbitNumber: Math.floor(startMin / metrics.periodMinutes) + 1,
          startMinute: startMin,
          durationMinutes: duration,
          minRangeKm: Math.round(minRange),
          estimatedDataMb: Number((duration * mbPerMin).toFixed(1)),
        });
      }
    }
  }

  return windows.sort((a, b) => a.startMinute - b.startMinute);
}

function getBusModeFactors(mode: BusPowerMode): {
  payloadMultiplier: number;
  adcsMultiplier: number;
  commsMultiplier: number;
  heaterBoostW: number;
} {
  if (mode === 'Payload Imaging') {
    return {
      payloadMultiplier: 1.45,
      adcsMultiplier: 1.3,
      commsMultiplier: 1.0,
      heaterBoostW: 0.0,
    };
  }
  if (mode === 'Eclipse Safe Mode') {
    return {
      payloadMultiplier: 0.0, // Payload shed during safe mode
      adcsMultiplier: 0.55, // Sun-pointing / coarse hold
      commsMultiplier: 0.35, // Beacon RX only
      heaterBoostW: 0.45, // Battery survival heaters active
    };
  }
  return {
    payloadMultiplier: 1.0,
    adcsMultiplier: 1.0,
    commsMultiplier: 1.0,
    heaterBoostW: 0.0,
  };
}

/**
 * Upgraded EPS Power Budget Analysis modeling GaAs triple-junction generation, bus power modes, and Li-Ion DoD.
 */
export function computePowerAnalysis(mission: MissionConfig): PowerAnalysisResult {
  const metrics = computeOrbitMetrics(mission);
  const p = mission.power;
  const orbitHours = metrics.periodMinutes / 60;
  const sunlitHours = metrics.sunlitMinutes / 60;
  const eclipseHours = metrics.eclipseMinutes / 60;

  // GaAs Triple-Junction theoretical peak from area & efficiency
  const gaasTheoreticalPeakW = Number(
    (SOLAR_CONSTANT_W_M2 * p.solarCellAreaM2 * (p.solarCellEfficiencyPct / 100)).toFixed(2)
  );
  const effectivePeakSolarW = p.solarPeakGenerationW * p.solarEfficiencyFactor;
  const energyGeneratedPerOrbitWh = effectivePeakSolarW * sunlitHours;
  const avgSolarGenerationW = energyGeneratedPerOrbitWh / orbitHours;

  const evaluateMode = (mode: BusPowerMode): PowerModeSummary => {
    const f = getBusModeFactors(mode);
    const payloadDuty = Math.min(0.85, (p.payloadDutyCyclePct / 100) * f.payloadMultiplier);
    const commsDuty = (p.commsDutyCyclePct / 100) * f.commsMultiplier;

    const obcW = p.obcPowerW;
    const adcsW = p.adcsPowerW * f.adcsMultiplier;
    const epsW = p.epsThermalPowerW + f.heaterBoostW;
    const commsW =
      mode === 'Eclipse Safe Mode'
        ? p.commsRxPowerW
        : p.commsRxPowerW * (1 - commsDuty) + p.commsTxPowerW * commsDuty;
    const payloadW =
      mode === 'Eclipse Safe Mode'
        ? 0
        : p.payloadStandbyW * (1 - payloadDuty) + p.payloadActiveW * payloadDuty;

    const totalLoadW = obcW + adcsW + epsW + commsW + payloadW;
    const energyPerOrbitWh = totalLoadW * orbitHours;
    const netBalanceWh = energyGeneratedPerOrbitWh - energyPerOrbitWh;
    const marginPct =
      energyPerOrbitWh > 0 ? ((energyGeneratedPerOrbitWh - energyPerOrbitWh) / energyPerOrbitWh) * 100 : 100;
    const eclipseDrainWh = totalLoadW * eclipseHours;
    const estimatedDoDPct = Math.min(100, (eclipseDrainWh / Math.max(1, p.batteryCapacityWh)) * 100);

    return {
      mode,
      totalLoadW: Number(totalLoadW.toFixed(2)),
      energyPerOrbitWh: Number(energyPerOrbitWh.toFixed(2)),
      netBalanceWh: Number(netBalanceWh.toFixed(2)),
      marginPct: Number(marginPct.toFixed(1)),
      estimatedDoDPct: Number(estimatedDoDPct.toFixed(1)),
    };
  };

  const modeComparisons: PowerModeSummary[] = [
    evaluateMode('Nominal'),
    evaluateMode('Payload Imaging'),
    evaluateMode('Eclipse Safe Mode'),
  ];

  const activeMode = p.busPowerMode || 'Nominal';
  const mf = getBusModeFactors(activeMode);
  const payloadDuty = Math.min(0.85, (p.payloadDutyCyclePct / 100) * mf.payloadMultiplier);
  const commsDuty = (p.commsDutyCyclePct / 100) * mf.commsMultiplier;

  const avgObcW = p.obcPowerW;
  const avgAdcsW = p.adcsPowerW * mf.adcsMultiplier;
  const avgEpsThermalW = p.epsThermalPowerW + mf.heaterBoostW;
  const avgCommsW =
    activeMode === 'Eclipse Safe Mode'
      ? p.commsRxPowerW
      : p.commsRxPowerW * (1 - commsDuty) + p.commsTxPowerW * commsDuty;
  const avgPayloadW =
    activeMode === 'Eclipse Safe Mode'
      ? 0
      : p.payloadStandbyW * (1 - payloadDuty) + p.payloadActiveW * payloadDuty;

  const avgTotalConsumptionW = avgObcW + avgAdcsW + avgEpsThermalW + avgCommsW + avgPayloadW;
  const peakConsumptionW =
    p.obcPowerW +
    avgAdcsW +
    avgEpsThermalW +
    (activeMode === 'Eclipse Safe Mode' ? p.commsRxPowerW : p.commsTxPowerW) +
    (activeMode === 'Eclipse Safe Mode' ? 0 : p.payloadActiveW);

  const energyConsumedPerOrbitWh = avgTotalConsumptionW * orbitHours;
  const energyBalancePerOrbitWh = energyGeneratedPerOrbitWh - energyConsumedPerOrbitWh;
  const operationalMarginPct =
    energyConsumedPerOrbitWh > 0
      ? ((energyGeneratedPerOrbitWh - energyConsumedPerOrbitWh) / energyConsumedPerOrbitWh) * 100
      : 100;

  const numOrbits = 6;
  const totalMinutes = Math.round(metrics.periodMinutes * numOrbits);
  const stepMin = 2;
  const stepHours = stepMin / 60;
  const chargeEff = 0.88;

  let socPct = p.initialBatterySoC;
  let minOrbitSoCPct = socPct;
  const orbitTimeline: PowerAnalysisResult['orbitTimeline'] = [];

  for (let m = 0; m <= totalMinutes; m += stepMin) {
    const orbitNumber = Math.floor(m / metrics.periodMinutes) + 1;
    const orbitFrac = (m % metrics.periodMinutes) / metrics.periodMinutes;
    const eclipseHalf = metrics.eclipseFraction / 2;
    const isEclipse = orbitFrac > 0.5 - eclipseHalf && orbitFrac < 0.5 + eclipseHalf;

    const sunCurve = isEclipse ? 0 : 0.72 + 0.28 * Math.sin(Math.PI * ((orbitFrac + 0.5) % 1));
    const generationW = isEclipse ? 0 : effectivePeakSolarW * sunCurve;

    const payloadOn = activeMode !== 'Eclipse Safe Mode' && orbitFrac < payloadDuty;
    const commsOn = activeMode !== 'Eclipse Safe Mode' && orbitFrac > 0.85 && orbitFrac < 0.85 + commsDuty;

    const consumptionW =
      avgObcW +
      avgAdcsW +
      avgEpsThermalW +
      (commsOn ? p.commsTxPowerW : p.commsRxPowerW) +
      (payloadOn ? p.payloadActiveW : activeMode === 'Eclipse Safe Mode' ? 0 : p.payloadStandbyW);

    const netPowerW = generationW - consumptionW;
    const deltaWh = netPowerW >= 0 ? netPowerW * stepHours * chargeEff : netPowerW * stepHours;
    const deltaSoc = (deltaWh / Math.max(1, p.batteryCapacityWh)) * 100;
    socPct = Math.max(0, Math.min(100, socPct + deltaSoc));

    if (socPct < minOrbitSoCPct) minOrbitSoCPct = socPct;

    orbitTimeline.push({
      minute: m,
      orbitNumber,
      phase: isEclipse ? 'Eclipse' : 'Sunlit',
      generationW: Number(generationW.toFixed(2)),
      consumptionW: Number(consumptionW.toFixed(2)),
      netPowerW: Number(netPowerW.toFixed(2)),
      socPct: Number(socPct.toFixed(1)),
    });
  }

  const endOf6OrbitsSoCPct = orbitTimeline[orbitTimeline.length - 1]?.socPct ?? p.initialBatterySoC;
  const depthOfDischargePct = Math.max(0, 100 - minOrbitSoCPct);

  const warnings: string[] = [];
  if (energyBalancePerOrbitWh < 0) {
    warnings.push(
      `Negative orbit energy balance in ${activeMode} (${energyBalancePerOrbitWh.toFixed(2)} Wh/orbit). Switch to Eclipse Safe Mode or reduce payload duty cycle.`
    );
  } else if (operationalMarginPct < 15) {
    warnings.push(
      `Low operational power margin (${operationalMarginPct.toFixed(1)}%). URSC LEO guidelines target ≥ 15–20% EOL margin.`
    );
  }
  if (minOrbitSoCPct < p.minSafeSoC) {
    warnings.push(
      `Li-Ion battery SoC dips to ${minOrbitSoCPct.toFixed(1)}% (DoD ${depthOfDischargePct.toFixed(1)}%), breaching the ${p.minSafeSoC}% safe floor.`
    );
  }

  const status: PowerAnalysisResult['status'] =
    energyBalancePerOrbitWh < 0 || minOrbitSoCPct < p.minSafeSoC
      ? 'Deficit'
      : operationalMarginPct < 15
      ? 'Marginal'
      : 'Nominal';

  const subsystems = [
    { name: 'Onboard Computer (OBC)', avgPowerW: avgObcW },
    { name: 'ADCS & LEOS Sensors', avgPowerW: avgAdcsW },
    { name: 'EPS & Survival Heaters', avgPowerW: avgEpsThermalW },
    { name: 'ISTRAC Communications', avgPowerW: avgCommsW },
    { name: 'Mission Payload', avgPowerW: avgPayloadW },
  ].map((s) => ({
    ...s,
    avgPowerW: Number(s.avgPowerW.toFixed(2)),
    energyPerOrbitWh: Number((s.avgPowerW * orbitHours).toFixed(2)),
    sharePct:
      avgTotalConsumptionW > 0
        ? Number(((s.avgPowerW / avgTotalConsumptionW) * 100).toFixed(1))
        : 0,
  }));

  return {
    avgSolarGenerationW: Number(avgSolarGenerationW.toFixed(2)),
    gaasTheoreticalPeakW,
    avgTotalConsumptionW: Number(avgTotalConsumptionW.toFixed(2)),
    peakConsumptionW: Number(peakConsumptionW.toFixed(2)),
    energyGeneratedPerOrbitWh: Number(energyGeneratedPerOrbitWh.toFixed(2)),
    energyConsumedPerOrbitWh: Number(energyConsumedPerOrbitWh.toFixed(2)),
    energyBalancePerOrbitWh: Number(energyBalancePerOrbitWh.toFixed(2)),
    operationalMarginPct: Number(operationalMarginPct.toFixed(1)),
    minOrbitSoCPct: Number(minOrbitSoCPct.toFixed(1)),
    endOf6OrbitsSoCPct: Number(endOf6OrbitsSoCPct.toFixed(1)),
    depthOfDischargePct: Number(depthOfDischargePct.toFixed(1)),
    status,
    warnings,
    modeComparisons,
    subsystemBreakdown: subsystems,
    orbitTimeline,
  };
}

/**
 * ADCS & LEOS Star-Tracker / Sun-Sensor Attitude + Reaction Wheel Momentum Buildup Simulation (6 orbits).
 */
export function computeADCSAnalysis(mission: MissionConfig): ADCSAnalysisResult {
  const metrics = computeOrbitMetrics(mission);
  const a = mission.adcs;
  const numOrbits = 6;
  const totalMinutes = Math.round(metrics.periodMinutes * numOrbits);
  const stepMin = 3;
  const stepSec = stepMin * 60;

  // Environmental disturbance torque scaled by atmospheric drag at lower altitudes
  const dragScale = mission.orbit.altitudeKm < 450 ? 1.45 : mission.orbit.altitudeKm < 520 ? 1.15 : 0.92;
  const envTorqueNm = a.disturbanceTorqueMicroNm * 1e-6 * dragScale;
  // Slew residual bias torque from target/BLR tracking maneuvers
  const slewBiasNm = (a.slewDutyCyclePct / 100) * 2.2e-6;

  // Geomagnetic field average at LEO (~30 microTesla = 3e-5 T); MTQ unloading torque = m * B * eff
  const mtqUnloadingTorqueNm = a.magnetorquerEnabled ? a.magnetorquerDipoleAm2 * 2.6e-5 * 0.45 : 0;

  let momentumNms = a.initialMomentumNms;
  let peakMomentumNms = momentumNms;
  const timeline: ADCSAnalysisResult['timeline'] = [];

  for (let m = 0; m <= totalMinutes; m += stepMin) {
    const orbitNumber = Math.floor(m / metrics.periodMinutes) + 1;
    const orbitFrac = (m % metrics.periodMinutes) / metrics.periodMinutes;
    const eclipseHalf = metrics.eclipseFraction / 2;
    const isEclipse = orbitFrac > 0.5 - eclipseHalf && orbitFrac < 0.5 + eclipseHalf;

    // Secular buildup + cyclic orbital disturbance
    const cyclic = 1 + 0.35 * Math.sin(2 * Math.PI * orbitFrac);
    const deltaBuildNms = (envTorqueNm * cyclic + slewBiasNm) * stepSec;

    // Magnetorquer desaturates when momentum > 35% of wheel capacity and not in peak imaging arc
    const mtqActive = a.magnetorquerEnabled && momentumNms > a.reactionWheelMaxNms * 0.25;
    const deltaDumpNms = mtqActive ? mtqUnloadingTorqueNm * stepSec : 0;

    momentumNms = Math.max(0.001, Math.min(a.reactionWheelMaxNms * 1.15, momentumNms + deltaBuildNms - deltaDumpNms));
    if (momentumNms > peakMomentumNms) peakMomentumNms = momentumNms;

    const satPct = Math.min(115, (momentumNms / Math.max(0.001, a.reactionWheelMaxNms)) * 100);

    // LEOS Star Tracker dominates in eclipse & nominal; fine sun sensor aids sunlit coarse-to-fine handover
    const baseErr = a.pointingAccuracyArcsec;
    const satPenalty = satPct > 85 ? (satPct - 85) * 4.5 : 0;
    const eclipseVariance = isEclipse ? 1.05 : 0.96;
    const pointingErrorArcsec = Number((baseErr * eclipseVariance + satPenalty).toFixed(1));

    timeline.push({
      minute: m,
      orbitNumber,
      momentumNms: Number(momentumNms.toFixed(4)),
      saturationPct: Number(satPct.toFixed(1)),
      pointingErrorArcsec,
      mtqActive,
    });
  }

  const endMomentumNms = timeline[timeline.length - 1]?.momentumNms ?? momentumNms;
  const peakSatPct = Number(((peakMomentumNms / Math.max(0.001, a.reactionWheelMaxNms)) * 100).toFixed(1));
  const saturationRisk: ADCSAnalysisResult['saturationRisk'] =
    peakSatPct >= 95 ? 'Saturated' : peakSatPct >= 78 ? 'Approaching Saturation' : 'Nominal';

  // Estimated B-dot detumble time from 5 deg/s tip-off rate using MTQ dipole
  const momentOfInertia =
    mission.formFactor === '12U' ? 0.32 : mission.formFactor === '6U' ? 0.14 : mission.formFactor === '3U' ? 0.042 : 0.015;
  const detumbleTorque = Math.max(1e-6, a.magnetorquerDipoleAm2 * 2.8e-5);
  const detumbleSec = (momentOfInertia * ((5 * Math.PI) / 180)) / detumbleTorque;
  const detumbleTimeMinutes = Number(Math.max(8, Math.min(180, detumbleSec / 60)).toFixed(1));

  const netMomentumPerOrbitNms = Number(
    ((endMomentumNms - a.initialMomentumNms) / numOrbits).toFixed(4)
  );

  return {
    peakMomentumNms: Number(peakMomentumNms.toFixed(4)),
    endMomentumNms: Number(endMomentumNms.toFixed(4)),
    saturationPct: peakSatPct,
    saturationRisk,
    detumbleTimeMinutes,
    netMomentumPerOrbitNms,
    pointingMode:
      mission.power.busPowerMode === 'Eclipse Safe Mode'
        ? 'Sun-Safe / B-Dot Hold'
        : '3-Axis Nadir Fine Pointing (LEOS Star Tracker)',
    timeline,
  };
}

/**
 * Generates an authentic CCSDS 133.0-B-2 Space Packet with APID, Packet Sequence Count, and CRC-16-CCITT (0x1021).
 */
export function buildCCSDSPacket(
  mission: MissionConfig,
  apidHex: string,
  sequenceCount: number,
  powerAnalysis: PowerAnalysisResult,
  adcsAnalysis: ADCSAnalysisResult
): CCSDSPacketPreview {
  const cleanHex = apidHex.replace(/^0x/i, '');
  const apidDec = Math.max(0, Math.min(2047, parseInt(cleanHex, 16) || 0x024));
  const seq14 = sequenceCount & 0x3fff;

  // 6-byte CCSDS Primary Header
  // Byte 0-1: Version (000) | Type (0 = TM) | SecHdrFlag (1) | APID (11 bits)
  const word0 = (0 << 13) | (0 << 12) | (1 << 11) | apidDec;
  // Byte 2-3: Sequence Flags (11 = unsegmented) | Packet Sequence Count (14 bits)
  const word1 = (0b11 << 14) | seq14;

  // 10-byte telemetry payload (SoC, Voltage*100, PointingArcsec, RwSatPct*10, AltitudeKm)
  const payloadBytes = [
    Math.round(powerAnalysis.endOf6OrbitsSoCPct) & 0xff,
    Math.round((6.6 + (powerAnalysis.endOf6OrbitsSoCPct / 100) * 1.8) * 25) & 0xff,
    (Math.round(mission.adcs.pointingAccuracyArcsec) >> 8) & 0xff,
    Math.round(mission.adcs.pointingAccuracyArcsec) & 0xff,
    Math.round(adcsAnalysis.saturationPct) & 0xff,
    (mission.orbit.altitudeKm >> 8) & 0xff,
    mission.orbit.altitudeKm & 0xff,
    mission.adcs.magnetorquerEnabled ? 0x01 : 0x00,
    mission.comms.band === 'X-Band' ? 0x03 : mission.comms.band === 'S-Band' ? 0x02 : 0x01,
    0xaa, // Sync marker
  ];

  // CCSDS Packet Data Length = (payload bytes + 2 CRC bytes) - 1
  const packetDataLength = payloadBytes.length + 2 - 1;
  const headerBytes = [
    (word0 >> 8) & 0xff,
    word0 & 0xff,
    (word1 >> 8) & 0xff,
    word1 & 0xff,
    (packetDataLength >> 8) & 0xff,
    packetDataLength & 0xff,
  ];

  const frameWithoutCrc = [...headerBytes, ...payloadBytes];

  // CRC-16-CCITT (False): Poly 0x1021, Init 0xFFFF
  let crc = 0xffff;
  for (const byte of frameWithoutCrc) {
    crc ^= byte << 8;
    for (let b = 0; b < 8; b++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }

  const fullFrame = [...frameWithoutCrc, (crc >> 8) & 0xff, crc & 0xff];
  const hexDump = fullFrame
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');

  return {
    version: 0,
    packetType: 0,
    secHeaderFlag: 1,
    apidHex: `0x${apidDec.toString(16).toUpperCase().padStart(3, '0')}`,
    apidDec,
    sequenceFlags: '11 (Standalone)',
    sequenceCount: seq14,
    packetDataLength,
    crc16Hex: `0x${crc.toString(16).toUpperCase().padStart(4, '0')}`,
    totalBytes: fullFrame.length,
    hexDump,
    payloadSummary: `SoC=${powerAnalysis.endOf6OrbitsSoCPct.toFixed(0)}%, Pointing=${mission.adcs.pointingAccuracyArcsec}″, RW_Sat=${adcsAnalysis.saturationPct.toFixed(0)}%, Alt=${mission.orbit.altitudeKm}km`,
  };
}

/**
 * Deterministic URSC / ISTRAC constraint verification matrix.
 */
export function buildConstraintMatrix(mission: MissionConfig) {
  const power = computePowerAnalysis(mission);
  const adcs = computeADCSAnalysis(mission);
  const passes = computeGroundPasses24h(mission);
  const windows = computeObservationWindows24h(mission);

  const blrPasses = passes.filter((p) => p.stationCode === 'BLR');
  const blrWorstMargin =
    blrPasses.length > 0 ? Math.min(...blrPasses.map((p) => p.linkMarginDb)) : null;

  const totalDownlinkMb = passes.reduce((s, p) => s + p.estimatedDownlinkMb, 0);
  const totalCapturedMb = windows.reduce((s, w) => s + w.estimatedDataMb, 0);
  const targetDailyMb = Math.max(mission.dataRequirementMbPerDay, totalCapturedMb);

  return [
    {
      constraint: `EPS Power-Positive Margin (${mission.power.busPowerMode}, ≥ 15%)`,
      status: (power.operationalMarginPct >= 15
        ? 'Pass'
        : power.operationalMarginPct >= 0
        ? 'Warning'
        : 'Fail') as 'Pass' | 'Warning' | 'Fail',
      detail: `${power.operationalMarginPct.toFixed(1)}% margin (${power.energyBalancePerOrbitWh >= 0 ? '+' : ''}${power.energyBalancePerOrbitWh.toFixed(2)} Wh/orbit), Max DoD ${power.depthOfDischargePct.toFixed(1)}%.`,
    },
    {
      constraint: 'ADCS Reaction Wheel Saturation (< 80%)',
      status: (adcs.saturationRisk === 'Nominal'
        ? 'Pass'
        : adcs.saturationRisk === 'Approaching Saturation'
        ? 'Warning'
        : 'Fail') as 'Pass' | 'Warning' | 'Fail',
      detail: `Peak momentum ${(adcs.peakMomentumNms * 1000).toFixed(1)} / ${(mission.adcs.reactionWheelMaxNms * 1000).toFixed(0)} mNms (${adcs.saturationPct}%), MTQ ${mission.adcs.magnetorquerEnabled ? 'Active' : 'Disabled'}.`,
    },
    {
      constraint: 'ISTRAC Bengaluru (BLR) RF Link Margin (≥ 3.0 dB)',
      status: (blrWorstMargin === null
        ? 'Warning'
        : blrWorstMargin >= 3.0
        ? 'Pass'
        : blrWorstMargin >= 0
        ? 'Warning'
        : 'Fail') as 'Pass' | 'Warning' | 'Fail',
      detail:
        blrWorstMargin === null
          ? 'No enabled Bengaluru passes predicted in 24h window.'
          : `${blrPasses.length} BLR passes/24h; worst-case Eb/N0 margin ${blrWorstMargin >= 0 ? '+' : ''}${blrWorstMargin.toFixed(1)} dB (${mission.comms.band}).`,
    },
    {
      constraint: 'Daily ISTRAC Downlink vs. Science Capture Volume',
      status: (totalDownlinkMb >= targetDailyMb * 1.1
        ? 'Pass'
        : totalDownlinkMb >= targetDailyMb * 0.75
        ? 'Warning'
        : 'Fail') as 'Pass' | 'Warning' | 'Fail',
      detail: `${totalDownlinkMb.toFixed(1)} MB/day across ${passes.length} ISTRAC passes vs. ${targetDailyMb.toFixed(1)} MB/day demand.`,
    },
  ];
}

export function generatePythonComputationScript(mission: MissionConfig): string {
  const metrics = computeOrbitMetrics(mission);
  const power = computePowerAnalysis(mission);
  const adcs = computeADCSAnalysis(mission);
  return `"""
CubeX Mission Studio — ISRO URSC / ISTRAC Python Scientific Model Export
Mission: ${mission.name} (${mission.designation})
Form Factor: ${mission.formFactor} | Launch Profile: ${INDIAN_LAUNCH_PROFILES[mission.orbit.launchProfile].name}
Bus Power Mode: ${mission.power.busPowerMode}
NOTE: Uses simplified circular two-body LEO approximations for educational modeling.
"""
import math

EARTH_RADIUS_KM = 6371.0
EARTH_MU = 398600.4418  # km^3 / s^2
SOLAR_CONSTANT = 1361.0  # W/m^2

ALTITUDE_KM = ${mission.orbit.altitudeKm}
INCLINATION_DEG = ${mission.orbit.inclinationDeg}

# GaAs Triple-Junction EPS Parameters
SOLAR_AREA_M2 = ${mission.power.solarCellAreaM2}
GAAS_EFF = ${(mission.power.solarCellEfficiencyPct / 100).toFixed(3)}
SOLAR_PEAK_W = ${mission.power.solarPeakGenerationW}
SOLAR_INCIDENCE_FACTOR = ${mission.power.solarEfficiencyFactor}
BATTERY_CAPACITY_WH = ${mission.power.batteryCapacityWh}

# ADCS / LEOS Parameters
RW_MAX_NMS = ${mission.adcs.reactionWheelMaxNms}
DISTURBANCE_TORQUE_NM = ${mission.adcs.disturbanceTorqueMicroNm}e-6
MTQ_ENABLED = ${mission.adcs.magnetorquerEnabled ? 'True' : 'False'}

def run_ursc_mission_audit():
    r_orbit = EARTH_RADIUS_KM + ALTITUDE_KM
    period_min = (2.0 * math.pi * math.sqrt((r_orbit ** 3) / EARTH_MU)) / 60.0
    velocity_kms = math.sqrt(EARTH_MU / r_orbit)
    eclipse_frac = math.asin(EARTH_RADIUS_KM / r_orbit) / math.pi
    sunlit_hr = (period_min * (1.0 - eclipse_frac)) / 60.0

    gaas_bol_w = SOLAR_CONSTANT * SOLAR_AREA_M2 * GAAS_EFF
    energy_gen_wh = SOLAR_PEAK_W * SOLAR_INCIDENCE_FACTOR * sunlit_hr
    print(f"Mission: ${mission.name} (${mission.designation}) [${mission.formFactor}]")
    print(f"Orbit: {ALTITUDE_KM} km @ {INCLINATION_DEG} deg | Period: {period_min:.2f} min | V: {velocity_kms:.3f} km/s")
    print(f"GaAs BOL Peak: {gaas_bol_w:.2f} W | Energy Gen/Orbit: {energy_gen_wh:.2f} Wh")
    print(f"Studio Margin (${mission.power.busPowerMode}): ${power.operationalMarginPct}% | Max DoD: ${power.depthOfDischargePct}%")
    print(f"ADCS Peak RW Saturation: ${adcs.saturationPct}% | Period Ref: ${metrics.periodMinutes.toFixed(2)} min")

if __name__ == "__main__":
    run_ursc_mission_audit()
`;
}
