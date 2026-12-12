export type CubeSatFormFactor = '1U' | '2U' | '3U' | '6U';

export type MissionObjectiveType =
  | 'Earth Observation'
  | 'Environmental Monitoring'
  | 'Atmospheric Observation'
  | 'Disaster Observation Support'
  | 'Agricultural Monitoring'
  | 'Scientific Data Collection';

export type PayloadType =
  | 'Multispectral Optical Imager'
  | 'Thermal Infrared Radiometer'
  | 'GNSS Radio Occultation Receiver'
  | 'Hyperspectral Vegetation Spectrometer'
  | 'Langmuir Plasma & Magnetometer Suite'
  | 'Wide-Swath RGB Disaster Camera';

export type AntennaBand = 'UHF' | 'S-Band' | 'X-Band';

export type ModuleId =
  | 'overview'
  | 'designer3d'
  | 'objective'
  | 'orbit'
  | 'power'
  | 'payload'
  | 'comms'
  | 'ai'
  | 'simulation'
  | 'health'
  | 'report'
  | 'knowledge';

export interface PowerBudgetConfig {
  solarPeakGenerationW: number; // Peak sunlit solar array power (W)
  solarEfficiencyFactor: number; // Incidence/degradation factor (0.5 - 0.95)
  batteryCapacityWh: number; // Nominal battery pack capacity (Wh)
  initialBatterySoC: number; // Initial State of Charge (%)
  minSafeSoC: number; // Minimum safe depth-of-discharge floor (%)
  obcPowerW: number; // Onboard computer power (W)
  adcsPowerW: number; // Attitude determination & control power (W)
  epsThermalPowerW: number; // EPS losses + thermal heaters (W)
  commsRxPowerW: number; // Communications standby/receive power (W)
  commsTxPowerW: number; // Communications active transmit power (W)
  payloadStandbyW: number; // Payload standby power (W)
  payloadActiveW: number; // Payload active imaging/sensing power (W)
  payloadDutyCyclePct: number; // % of orbit payload is active
  commsDutyCyclePct: number; // % of orbit transmitter is active
}

export interface ObservationTarget {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  priority: 'High' | 'Medium' | 'Low';
  swathKm: number;
  windowMinutesPerDay: number;
  enabled: boolean;
}

export interface GroundStation {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  minElevationDeg: number;
  antennaGainDbi: number;
  enabled: boolean;
}

export interface CommsConfig {
  band: AntennaBand;
  frequencyMhz: number;
  downlinkRateKbps: number;
  transmitPowerW: number;
  antennaType: string;
  protocol: string;
}

export interface OrbitConfig {
  altitudeKm: number; // 300 - 800 km LEO
  inclinationDeg: number; // 0 - 110 deg (97.4 SSO typical)
  raanDeg: number; // Right Ascension of Ascending Node (0 - 360)
  initialAnomalyDeg: number; // Starting true anomaly (0 - 360)
}

export interface MissionConfig {
  id: string;
  name: string;
  designation: string;
  objective: MissionObjectiveType;
  objectiveSummary: string;
  observationTargetSummary: string;
  payloadType: PayloadType;
  formFactor: CubeSatFormFactor;
  durationMonths: number;
  dataRequirementMbPerDay: number;
  collectionFrequencyPerDay: number;
  orbit: OrbitConfig;
  power: PowerBudgetConfig;
  comms: CommsConfig;
  targets: ObservationTarget[];
  groundStations: GroundStation[];
  updatedAt: string;
}

export interface CubeSatComponentSpec {
  id: string;
  name: string;
  subsystem: string;
  massGrams: number;
  typicalPowerW: string;
  functionSummary: string;
  engineeringNotes: string;
  accentColor: string;
}

export interface OrbitMetrics {
  orbitalRadiusKm: number;
  periodMinutes: number;
  orbitsPerDay: number;
  velocityKmS: number;
  eclipseFraction: number;
  sunlitMinutes: number;
  eclipseMinutes: number;
  swathFootprintKm: number;
}

export interface PowerAnalysisResult {
  avgSolarGenerationW: number;
  avgTotalConsumptionW: number;
  peakConsumptionW: number;
  energyGeneratedPerOrbitWh: number;
  energyConsumedPerOrbitWh: number;
  energyBalancePerOrbitWh: number;
  operationalMarginPct: number;
  minOrbitSoCPct: number;
  endOf6OrbitsSoCPct: number;
  depthOfDischargePct: number;
  status: 'Nominal' | 'Marginal' | 'Deficit';
  warnings: string[];
  subsystemBreakdown: Array<{
    name: string;
    avgPowerW: number;
    energyPerOrbitWh: number;
    sharePct: number;
  }>;
  orbitTimeline: Array<{
    minute: number;
    orbitNumber: number;
    phase: 'Sunlit' | 'Eclipse';
    generationW: number;
    consumptionW: number;
    netPowerW: number;
    socPct: number;
  }>;
}

export interface GroundPass {
  id: string;
  stationId: string;
  stationName: string;
  orbitNumber: number;
  aosMinute: number; // Acquisition of Signal (minutes from epoch)
  losMinute: number; // Loss of Signal
  durationMinutes: number;
  maxElevationDeg: number;
  estimatedDownlinkMb: number;
}

export interface ObservationWindow {
  id: string;
  targetId: string;
  targetName: string;
  orbitNumber: number;
  startMinute: number;
  durationMinutes: number;
  minRangeKm: number;
  estimatedDataMb: number;
}

export interface AIOptimizationRecommendation {
  id: string;
  category:
    | 'Power Budget'
    | 'Observation Schedule'
    | 'Communication Windows'
    | 'Payload Operation'
    | 'Constraint Analysis';
  title: string;
  severity: 'Critical' | 'Recommended' | 'Opportunity';
  recommendation: string;
  explanation: string;
  estimatedImpact: string;
  suggestedPatch?: {
    label: string;
    payloadDutyCyclePct?: number;
    commsDutyCyclePct?: number;
    solarPeakGenerationW?: number;
    batteryCapacityWh?: number;
    altitudeKm?: number;
    inclinationDeg?: number;
    band?: AntennaBand;
  };
}

export interface AIOptimizationResponse {
  summary: string;
  feasibilityRating: 'High' | 'Moderate' | 'At Risk';
  recommendations: AIOptimizationRecommendation[];
  constraintMatrix: Array<{
    constraint: string;
    status: 'Pass' | 'Warning' | 'Fail';
    detail: string;
  }>;
  generatedAt: string;
  source: 'gemini' | 'deterministic';
}

export interface SimulationSnapshot {
  elapsedMinutes: number;
  orbitNumber: number;
  lat: number;
  lon: number;
  phase: 'Sunlit' | 'Eclipse';
  batterySoC: number;
  batteryVoltage: number;
  solarOutputW: number;
  powerDrawW: number;
  temperatureC: number;
  payloadActive: boolean;
  activeTargetName: string | null;
  commsActive: boolean;
  activeStationName: string | null;
  dataBufferMb: number;
  totalDownlinkedMb: number;
  totalCapturedMb: number;
  events: Array<{
    id: string;
    minute: number;
    type: 'orbit' | 'payload' | 'comms' | 'power';
    message: string;
  }>;
}
