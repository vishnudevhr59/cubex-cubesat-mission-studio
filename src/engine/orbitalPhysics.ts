import type {
  AntennaBand,
  CubeSatComponentSpec,
  CubeSatFormFactor,
  GroundPass,
  MissionConfig,
  ObservationWindow,
  OrbitMetrics,
  PowerAnalysisResult,
} from '../types/mission';

export const EARTH_RADIUS_KM = 6371.0;
export const EARTH_MU = 398600.4418; // km^3 / s^2
export const EARTH_ROTATION_DEG_PER_MIN = 360 / 1436.068; // Sidereal day ~ 1436.07 min

export const FORM_FACTOR_SPECS: Record<
  CubeSatFormFactor,
  {
    dimensionsCm: string;
    maxMassKg: number;
    typicalSolarPeakW: number;
    typicalBatteryWh: number;
    units: { x: number; y: number; z: number };
    description: string;
  }
> = {
  '1U': {
    dimensionsCm: '10 × 10 × 10 cm',
    maxMassKg: 1.33,
    typicalSolarPeakW: 4.2,
    typicalBatteryWh: 18,
    units: { x: 1, y: 1, z: 1 },
    description: 'Compact student technology demonstrator and educational telemetry platform.',
  },
  '2U': {
    dimensionsCm: '10 × 10 × 20 cm',
    maxMassKg: 2.66,
    typicalSolarPeakW: 8.5,
    typicalBatteryWh: 32,
    units: { x: 1, y: 2, z: 1 },
    description: 'Extended volume supporting nadir optical sensors and deployable solar arrays.',
  },
  '3U': {
    dimensionsCm: '10 × 10 × 30 cm',
    maxMassKg: 4.0,
    typicalSolarPeakW: 16.5,
    typicalBatteryWh: 48,
    units: { x: 1, y: 3, z: 1 },
    description: 'Standard Earth observation bus with 3-axis ADCS and S-band high-speed downlink.',
  },
  '6U': {
    dimensionsCm: '10 × 20 × 30 cm',
    maxMassKg: 12.0,
    typicalSolarPeakW: 34.0,
    typicalBatteryWh: 96,
    units: { x: 2, y: 3, z: 1 },
    description: 'High-capability science & multispectral imaging bus with dual deployable wings.',
  },
};

export const ANTENNA_BAND_SPECS: Record<
  AntennaBand,
  {
    frequencyMhz: number;
    downlinkRateKbps: number;
    transmitPowerW: number;
    antennaType: string;
    protocol: string;
  }
> = {
  UHF: {
    frequencyMhz: 437.425,
    downlinkRateKbps: 9.6,
    transmitPowerW: 1.8,
    antennaType: 'Deployable Cantilevered Dipole',
    protocol: 'AX.25 / CSP Telemetry',
  },
  'S-Band': {
    frequencyMhz: 2245.0,
    downlinkRateKbps: 1024,
    transmitPowerW: 4.2,
    antennaType: 'Circularly Polarized Patch Array',
    protocol: 'CCSDS Space Packet / QPSK',
  },
  'X-Band': {
    frequencyMhz: 8210.0,
    downlinkRateKbps: 12500,
    transmitPowerW: 8.5,
    antennaType: 'High-Gain Slotted Waveguide Patch',
    protocol: 'DVB-S2 / CCSDS High-Rate',
  },
};

export const CUBESAT_COMPONENTS: CubeSatComponentSpec[] = [
  {
    id: 'frame',
    name: 'Structural Frame (6061-T6)',
    subsystem: 'Structure & Mechanisms',
    massGrams: 340,
    typicalPowerW: '0.0 W (Passive)',
    functionSummary:
      'Provides mechanical rigidity, launch-load survival, and standardized rail interfaces for orbital deployer pods.',
    engineeringNotes:
      'Hard-anodized 6061-T6 / 7075-T6 aluminum rails prevent cold welding inside the P-POD / ISISPod deployer.',
    accentColor: '#94A3B8',
  },
  {
    id: 'solar',
    name: 'Deployable Solar Arrays',
    subsystem: 'Electrical Power System (EPS)',
    massGrams: 420,
    typicalPowerW: '+4 to +36 W Gen',
    functionSummary:
      'Converts incident solar irradiance (~1,361 W/m² in LEO) into regulated electrical power using triple-junction GaAs cells.',
    engineeringNotes:
      'Configured with body-mounted and hinged deployable wings (~29.5% BOL cell efficiency) with sun-angle cosine losses.',
    accentColor: '#06B6D4',
  },
  {
    id: 'battery',
    name: 'Li-Ion Battery Pack & EPS',
    subsystem: 'Electrical Power System (EPS)',
    massGrams: 380,
    typicalPowerW: '0.35 W Quiescent',
    functionSummary:
      'Stores harvested solar energy to sustain spacecraft operations during ~35% orbital eclipse periods and peak transmit bursts.',
    engineeringNotes:
      '18650 space-qualified Li-Ion cells in 2S2P/4S2P architecture with integrated film heaters for eclipse thermal survival.',
    accentColor: '#10B981',
  },
  {
    id: 'obc',
    name: 'Onboard Computer (OBC)',
    subsystem: 'Command & Data Handling',
    massGrams: 110,
    typicalPowerW: '0.4 – 0.9 W',
    functionSummary:
      'Executes flight software, manages mission schedules, stores payload frames, and monitors spacecraft health watchdogs.',
    engineeringNotes:
      'Radiation-tolerant ARM Cortex-M7 / RTOS flight controller on PC/104 stack with FRAM telemetry buffers and EDAC memory.',
    accentColor: '#3B82F6',
  },
  {
    id: 'adcs',
    name: 'Attitude Determination & Control',
    subsystem: 'ADCS',
    massGrams: 490,
    typicalPowerW: '0.8 – 1.8 W',
    functionSummary:
      'Measures spacecraft orientation using sun sensors, magnetometers, and star trackers, and slews via 3-axis reaction wheels.',
    engineeringNotes:
      'Provides < 0.15° nadir pointing accuracy for imaging payloads and magnetorquer momentum desaturation.',
    accentColor: '#8B5CF6',
  },
  {
    id: 'comms',
    name: 'RF Communication Module',
    subsystem: 'TT&C / Payload Downlink',
    massGrams: 165,
    typicalPowerW: '0.3 W RX / 1.8–8.5 W TX',
    functionSummary:
      'Handles uplink telecommands, beacon health telemetry, and high-rate science payload data transmission to ground stations.',
    engineeringNotes:
      'Dual-architecture transceiver combining omnidirectional UHF TT&C with directional S/X-band payload transmitter.',
    accentColor: '#F59E0B',
  },
  {
    id: 'antenna',
    name: 'Antenna Assembly',
    subsystem: 'RF Front-End',
    massGrams: 95,
    typicalPowerW: 'Passive RF Element',
    functionSummary:
      'Radiates and receives electromagnetic signals across UHF dipole elements and circularly polarized S/X-band patch arrays.',
    engineeringNotes:
      'Burn-wire nichrome release mechanism deploys nitinol tape-spring dipoles 30 minutes after orbital insertion.',
    accentColor: '#EC4899',
  },
  {
    id: 'payload',
    name: 'Science / Imaging Payload',
    subsystem: 'Mission Payload',
    massGrams: 680,
    typicalPowerW: '0.2 W Standby / 2.5–8 W Active',
    functionSummary:
      'Primary mission instrument capturing optical, multispectral, thermal, or atmospheric measurements over designated target swaths.',
    engineeringNotes:
      'Baffled optical aperture with multi-coated sapphire lens, stray-light shield, and dedicated FPGA frame compression.',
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

  // Simplified cylindrical shadow eclipse fraction (beta = 0 worst-case sunlit/eclipse approximation adjusted slightly by inclination)
  const sinRho = EARTH_RADIUS_KM / r;
  const maxEclipseFraction = Math.asin(Math.min(1, sinRho)) / Math.PI;
  // Sun-synchronous (~97-99 deg) typically experiences slightly lower eclipse than equatorial worst case
  const incFactor =
    mission.orbit.inclinationDeg >= 94 && mission.orbit.inclinationDeg <= 102 ? 0.88 : 1.0;
  const eclipseFraction = Math.min(0.45, Math.max(0.18, maxEclipseFraction * incFactor));
  const eclipseMinutes = periodMinutes * eclipseFraction;
  const sunlitMinutes = periodMinutes - eclipseMinutes;

  // Approximate optical swath for a 15-degree half-angle FOV at nadir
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

/**
 * Simplified circular Keplerian ground-track propagation (spherical Earth, constant rotation, J2 omitted).
 */
export function propagateSubSatellitePoint(
  mission: MissionConfig,
  elapsedMinutes: number
): { lat: number; lon: number; isSunlit: boolean; phaseDeg: number } {
  const metrics = computeOrbitMetrics(mission);
  const incRad = (mission.orbit.inclinationDeg * Math.PI) / 180;
  const raanRad = (mission.orbit.raanDeg * Math.PI) / 180;
  const uRad =
    ((mission.orbit.initialAnomalyDeg * Math.PI) / 180) +
    (2 * Math.PI * elapsedMinutes) / metrics.periodMinutes;

  const sinLat = Math.sin(incRad) * Math.sin(uRad);
  const latRad = Math.asin(Math.max(-1, Math.min(1, sinLat)));

  const y = Math.cos(incRad) * Math.sin(uRad);
  const x = Math.cos(uRad);
  const lonInertial = raanRad + Math.atan2(y, x);
  const earthRotRad = ((EARTH_ROTATION_DEG_PER_MIN * elapsedMinutes) * Math.PI) / 180;

  let lonDeg = ((lonInertial - earthRotRad) * 180) / Math.PI;
  lonDeg = ((((lonDeg + 180) % 360) + 360) % 360) - 180;
  const latDeg = (latRad * 180) / Math.PI;

  const normalizedPhase = (((uRad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
  // Place eclipse centered around phase 0.50 (night side of simplified orbit)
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
 * Great-circle angular separation and simplified elevation angle from ground station to LEO satellite.
 */
export function computeElevationAngleDeg(
  satLat: number,
  satLon: number,
  altitudeKm: number,
  gsLat: number,
  gsLon: number
): { elevationDeg: number; slantRangeKm: number; centralAngleDeg: number } {
  const toRad = Math.PI / 180;
  const lat1 = satLat * toRad;
  const lat2 = gsLat * toRad;
  const dLat = (gsLat - satLat) * toRad;
  const dLon = (gsLon - satLon) * toRad;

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

  // Elevation formula: tan(El) = (cos(lambda) - Re/Rs) / sin(lambda)
  const cosLambda = Math.cos(centralAngleRad);
  const sinLambda = Math.sin(centralAngleRad);
  let elevationDeg = -90;
  if (sinLambda < 1e-6) {
    elevationDeg = centralAngleRad < 0.1 ? 90 : -90;
  } else {
    const elRad = Math.atan((cosLambda - EARTH_RADIUS_KM / rSat) / sinLambda);
    elevationDeg = (elRad * 180) / Math.PI;
  }

  return {
    elevationDeg,
    slantRangeKm,
    centralAngleDeg: (centralAngleRad * 180) / Math.PI,
  };
}

/**
 * Predicts simplified educational communication passes over 24 hours.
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
    let maxEl = 0;

    for (let t = 0; t <= totalMin; t += stepMin) {
      const pos = propagateSubSatellitePoint(mission, t);
      const { elevationDeg } = computeElevationAngleDeg(
        pos.lat,
        pos.lon,
        mission.orbit.altitudeKm,
        gs.lat,
        gs.lon
      );

      if (elevationDeg >= gs.minElevationDeg) {
        if (!inPass) {
          inPass = true;
          aos = t;
          maxEl = elevationDeg;
        } else if (elevationDeg > maxEl) {
          maxEl = elevationDeg;
        }
      } else if (inPass) {
        inPass = false;
        const duration = t - aos;
        if (duration >= 1.0) {
          // Effective throughput accounts for protocol overhead (~78%)
          const effectiveKbps = mission.comms.downlinkRateKbps * 0.78;
          const mbDownlinked = (effectiveKbps * duration * 60) / (8 * 1024);
          passes.push({
            id: `${gs.id}-${Math.round(aos)}`,
            stationId: gs.id,
            stationName: gs.name,
            orbitNumber: Math.floor(aos / metrics.periodMinutes) + 1,
            aosMinute: aos,
            losMinute: t,
            durationMinutes: duration,
            maxElevationDeg: maxEl,
            estimatedDownlinkMb: mbDownlinked,
          });
        }
      }
    }
  }

  return passes.sort((a, b) => a.aosMinute - b.aosMinute);
}

/**
 * Predicts simplified observation windows over selected targets in a 24-hour period.
 */
export function computeObservationWindows24h(mission: MissionConfig): ObservationWindow[] {
  const metrics = computeOrbitMetrics(mission);
  const enabledTargets = mission.targets.filter((t) => t.enabled);
  const windows: ObservationWindow[] = [];
  const stepMin = 1.0;
  const totalMin = 1440;

  // Data rate estimation based on payload type (MB per minute of active collection)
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
    // Detect pass when ground distance <= max(swath*1.8, 950 km) so students see realistic off-nadir access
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

/**
 * Full Power Budget Analysis over 6 consecutive orbits.
 * Total power consumption = sum of individual subsystem power consumption.
 * Energy consumption = Power × Operating time.
 */
export function computePowerAnalysis(mission: MissionConfig): PowerAnalysisResult {
  const metrics = computeOrbitMetrics(mission);
  const p = mission.power;
  const orbitHours = metrics.periodMinutes / 60;
  const sunlitHours = metrics.sunlitMinutes / 60;

  const payloadDuty = p.payloadDutyCyclePct / 100;
  const commsDuty = p.commsDutyCyclePct / 100;

  const avgObcW = p.obcPowerW;
  const avgAdcsW = p.adcsPowerW;
  const avgEpsThermalW = p.epsThermalPowerW;
  const avgCommsW = p.commsRxPowerW * (1 - commsDuty) + p.commsTxPowerW * commsDuty;
  const avgPayloadW = p.payloadStandbyW * (1 - payloadDuty) + p.payloadActiveW * payloadDuty;

  const avgTotalConsumptionW =
    avgObcW + avgAdcsW + avgEpsThermalW + avgCommsW + avgPayloadW;
  const peakConsumptionW =
    p.obcPowerW + p.adcsPowerW + p.epsThermalPowerW + p.commsTxPowerW + p.payloadActiveW;

  // Effective solar generation during sunlight
  const sunlitGenW = p.solarPeakGenerationW * p.solarEfficiencyFactor;
  const energyGeneratedPerOrbitWh = sunlitGenW * sunlitHours;
  const avgSolarGenerationW = energyGeneratedPerOrbitWh / orbitHours;

  const energyConsumedPerOrbitWh = avgTotalConsumptionW * orbitHours;
  const energyBalancePerOrbitWh = energyGeneratedPerOrbitWh - energyConsumedPerOrbitWh;
  const operationalMarginPct =
    energyConsumedPerOrbitWh > 0
      ? ((energyGeneratedPerOrbitWh - energyConsumedPerOrbitWh) / energyConsumedPerOrbitWh) * 100
      : 100;

  // Simulate 6 orbits in 2-minute steps for battery SoC timeline
  const numOrbits = 6;
  const totalMinutes = Math.round(metrics.periodMinutes * numOrbits);
  const stepMin = 2;
  const stepHours = stepMin / 60;
  const chargeEff = 0.88; // Battery charge/discharge round-trip efficiency assumption

  let socPct = p.initialBatterySoC;
  let minOrbitSoCPct = socPct;
  let maxOrbitSoCPct = socPct;
  const orbitTimeline: PowerAnalysisResult['orbitTimeline'] = [];

  for (let m = 0; m <= totalMinutes; m += stepMin) {
    const orbitNumber = Math.floor(m / metrics.periodMinutes) + 1;
    const orbitFrac = (m % metrics.periodMinutes) / metrics.periodMinutes;
    const eclipseHalf = metrics.eclipseFraction / 2;
    const isEclipse = orbitFrac > 0.5 - eclipseHalf && orbitFrac < 0.5 + eclipseHalf;

    // Cosine-like sunlit variation across sunlit arc
    const sunCurve = isEclipse ? 0 : 0.72 + 0.28 * Math.sin(Math.PI * ((orbitFrac + 0.5) % 1));
    const generationW = isEclipse ? 0 : sunlitGenW * sunCurve;

    // Simulate realistic periodic payload active window (early sunlit arc) and comms TX window (late orbit)
    const payloadOn = orbitFrac < payloadDuty;
    const commsOn = orbitFrac > 0.85 && orbitFrac < 0.85 + commsDuty;

    const consumptionW =
      p.obcPowerW +
      p.adcsPowerW +
      p.epsThermalPowerW +
      (commsOn ? p.commsTxPowerW : p.commsRxPowerW) +
      (payloadOn ? p.payloadActiveW : p.payloadStandbyW);

    const netPowerW = generationW - consumptionW;
    const deltaWh = netPowerW >= 0 ? netPowerW * stepHours * chargeEff : netPowerW * stepHours;
    const deltaSoc = (deltaWh / Math.max(1, p.batteryCapacityWh)) * 100;
    socPct = Math.max(0, Math.min(100, socPct + deltaSoc));

    if (socPct < minOrbitSoCPct) minOrbitSoCPct = socPct;
    if (socPct > maxOrbitSoCPct) maxOrbitSoCPct = socPct;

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
      `Negative orbit energy balance (${energyBalancePerOrbitWh.toFixed(2)} Wh/orbit). Battery will progressively deplete.`
    );
  } else if (operationalMarginPct < 15) {
    warnings.push(
      `Low operational power margin (${operationalMarginPct.toFixed(1)}%). Aerospace design guidelines recommend ≥ 15–20% EOL margin.`
    );
  }
  if (minOrbitSoCPct < p.minSafeSoC) {
    warnings.push(
      `Simulated battery SoC drops to ${minOrbitSoCPct.toFixed(1)}%, breaching the ${p.minSafeSoC}% safe Depth-of-Discharge limit.`
    );
  }
  if (peakConsumptionW > p.batteryCapacityWh * 1.2) {
    warnings.push(
      `Peak simultaneous load (${peakConsumptionW.toFixed(1)} W) places high C-rate discharge stress on a ${p.batteryCapacityWh} Wh battery pack.`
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
    { name: 'ADCS', avgPowerW: avgAdcsW },
    { name: 'EPS & Thermal', avgPowerW: avgEpsThermalW },
    { name: 'Communications', avgPowerW: avgCommsW },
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
    subsystemBreakdown: subsystems,
    orbitTimeline,
  };
}

/**
 * Deterministic engineering analysis helper (also used as baseline constraints alongside Gemini AI).
 */
export function buildConstraintMatrix(mission: MissionConfig) {
  const power = computePowerAnalysis(mission);
  const passes = computeGroundPasses24h(mission);
  const windows = computeObservationWindows24h(mission);
  const totalDownlinkMb = passes.reduce((s, p) => s + p.estimatedDownlinkMb, 0);
  const totalCapturedMb = windows.reduce((s, w) => s + w.estimatedDataMb, 0);
  const targetDailyMb = Math.max(mission.dataRequirementMbPerDay, totalCapturedMb);

  return [
    {
      constraint: 'Orbit-Average Power Margin (≥ 15%)',
      status: (power.operationalMarginPct >= 15
        ? 'Pass'
        : power.operationalMarginPct >= 0
        ? 'Warning'
        : 'Fail') as 'Pass' | 'Warning' | 'Fail',
      detail: `Estimated ${power.operationalMarginPct.toFixed(1)}% margin (${power.energyBalancePerOrbitWh >= 0 ? '+' : ''}${power.energyBalancePerOrbitWh.toFixed(2)} Wh/orbit).`,
    },
    {
      constraint: `Battery Minimum SoC (≥ ${mission.power.minSafeSoC}%)`,
      status: (power.minOrbitSoCPct >= mission.power.minSafeSoC + 10
        ? 'Pass'
        : power.minOrbitSoCPct >= mission.power.minSafeSoC
        ? 'Warning'
        : 'Fail') as 'Pass' | 'Warning' | 'Fail',
      detail: `Simulated 6-orbit floor at ${power.minOrbitSoCPct.toFixed(1)}% SoC (Max DoD ${power.depthOfDischargePct.toFixed(1)}%).`,
    },
    {
      constraint: 'Downlink Capacity vs. Daily Data Volume',
      status: (totalDownlinkMb >= targetDailyMb * 1.1
        ? 'Pass'
        : totalDownlinkMb >= targetDailyMb * 0.75
        ? 'Warning'
        : 'Fail') as 'Pass' | 'Warning' | 'Fail',
      detail: `${totalDownlinkMb.toFixed(1)} MB/day downlink capacity across ${passes.length} passes vs. ${targetDailyMb.toFixed(1)} MB/day demand.`,
    },
    {
      constraint: 'LEO Orbital Decay / Altitude Floor (≥ 400 km)',
      status: (mission.orbit.altitudeKm >= 450
        ? 'Pass'
        : mission.orbit.altitudeKm >= 380
        ? 'Warning'
        : 'Fail') as 'Pass' | 'Warning' | 'Fail',
      detail: `${mission.orbit.altitudeKm} km circular altitude for ${mission.durationMonths}-month target mission life.`,
    },
  ];
}

export function generatePythonComputationScript(mission: MissionConfig): string {
  const metrics = computeOrbitMetrics(mission);
  const power = computePowerAnalysis(mission);
  return `"""
CubeX Mission Studio — Python Scientific Computation Export
Mission: ${mission.name} (${mission.designation})
Form Factor: ${mission.formFactor} | Objective: ${mission.objective}
NOTE: Uses simplified circular two-body LEO approximations for educational modeling.
"""
import math

EARTH_RADIUS_KM = 6371.0
EARTH_MU = 398600.4418  # km^3 / s^2

# Mission Orbital Parameters
ALTITUDE_KM = ${mission.orbit.altitudeKm}
INCLINATION_DEG = ${mission.orbit.inclinationDeg}

# Power Budget Parameters (Watts & Watt-hours)
SOLAR_PEAK_W = ${mission.power.solarPeakGenerationW}
SOLAR_EFFICIENCY = ${mission.power.solarEfficiencyFactor}
BATTERY_CAPACITY_WH = ${mission.power.batteryCapacityWh}
OBC_W = ${mission.power.obcPowerW}
ADCS_W = ${mission.power.adcsPowerW}
EPS_THERMAL_W = ${mission.power.epsThermalPowerW}
COMMS_RX_W = ${mission.power.commsRxPowerW}
COMMS_TX_W = ${mission.power.commsTxPowerW}
COMMS_DUTY = ${(mission.power.commsDutyCyclePct / 100).toFixed(3)}
PAYLOAD_STANDBY_W = ${mission.power.payloadStandbyW}
PAYLOAD_ACTIVE_W = ${mission.power.payloadActiveW}
PAYLOAD_DUTY = ${(mission.power.payloadDutyCyclePct / 100).toFixed(3)}

def run_mission_budget():
    r_orbit = EARTH_RADIUS_KM + ALTITUDE_KM
    period_s = 2.0 * math.pi * math.sqrt((r_orbit ** 3) / EARTH_MU)
    period_min = period_s / 60.0
    velocity_kms = math.sqrt(EARTH_MU / r_orbit)
    eclipse_frac = math.asin(EARTH_RADIUS_KM / r_orbit) / math.pi
    sunlit_hr = (period_min * (1.0 - eclipse_frac)) / 60.0
    orbit_hr = period_min / 60.0

    avg_comms = COMMS_RX_W * (1 - COMMS_DUTY) + COMMS_TX_W * COMMS_DUTY
    avg_payload = PAYLOAD_STANDBY_W * (1 - PAYLOAD_DUTY) + PAYLOAD_ACTIVE_W * PAYLOAD_DUTY
    total_cons_w = OBC_W + ADCS_W + EPS_THERMAL_W + avg_comms + avg_payload

    energy_gen_wh = SOLAR_PEAK_W * SOLAR_EFFICIENCY * sunlit_hr
    energy_cons_wh = total_cons_w * orbit_hr
    margin_pct = ((energy_gen_wh - energy_cons_wh) / energy_cons_wh) * 100.0

    print(f"Mission: ${mission.name} (${mission.designation})")
    print(f"Orbital Period: {period_min:.2f} min | Velocity: {velocity_kms:.3f} km/s")
    print(f"Energy Gen/Orbit: {energy_gen_wh:.2f} Wh | Cons/Orbit: {energy_cons_wh:.2f} Wh")
    print(f"Estimated Power Margin: {margin_pct:.1f}% (Studio Reference: ${power.operationalMarginPct}%)")
    print(f"Orbits per Day: {1440.0 / period_min:.2f} (Studio Reference: ${metrics.orbitsPerDay.toFixed(2)})")

if __name__ == "__main__":
    run_mission_budget()
`;
}
