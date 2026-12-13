export type CubeSatFormFactor = '1U' | '2U' | '3U' | '6U' | '12U';

export type IndianLaunchProfileId =
  | 'pslv-sso'
  | 'spadex-c60'
  | 'tds01-ep'
  | 'bas-spadex'
  | 'poem-platform'
  | 'sslv-leo'
  | 'custom';

export type BusPowerMode = 'Nominal' | 'Payload Imaging' | 'Eclipse Safe Mode';

export interface SpecialOpsConfig {
  idrssRelayEnabled: boolean;
  spadexPowerTransferOn: boolean;
  spadexClosingRateMs: number;
  tdsEpActive: boolean;
  tdsQkdActive: boolean;
}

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
  | 'adcs'
  | 'payload'
  | 'comms'
  | 'ai'
  | 'simulation'
  | 'vv-ccsds'
  | 'avionics-twin'
  | 'health'
  | 'report'
  | 'knowledge';

export interface PowerBudgetConfig {
  busPowerMode: BusPowerMode;
  solarCellAreaM2: number; // Deployed GaAs TJ active area (m^2)
  solarCellEfficiencyPct: number; // Triple-junction GaAs efficiency (~29.5%)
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

export interface ADCSConfig {
  starTrackerModel: string; // e.g. LEOS Micro Star Sensor (MSS)
  sunSensorModel: string; // e.g. LEOS Digital Fine Sun Sensor (DFSS)
  pointingAccuracyArcsec: number; // 3-axis pointing accuracy in arcseconds
  jitterArcsecPerSec: number; // Stability rate
  reactionWheelMaxNms: number; // Wheel saturation capacity (Nms)
  initialMomentumNms: number; // Starting stored angular momentum (Nms)
  disturbanceTorqueMicroNm: number; // Combined environmental disturbance torque (uNm)
  slewDutyCyclePct: number; // % of orbit performing target/ground pointing slews
  magnetorquerEnabled: boolean; // Active B-dot / momentum dumping enabled
  magnetorquerDipoleAm2: number; // MTQ magnetic dipole moment (A*m^2)
  ccsdsApidHex: string; // Default telemetry APID e.g. "0x024"
}

export interface ADCSAnalysisResult {
  peakMomentumNms: number;
  endMomentumNms: number;
  saturationPct: number;
  saturationRisk: 'Nominal' | 'Approaching Saturation' | 'Saturated';
  detumbleTimeMinutes: number;
  netMomentumPerOrbitNms: number;
  pointingMode: string;
  timeline: Array<{
    minute: number;
    orbitNumber: number;
    momentumNms: number;
    saturationPct: number;
    pointingErrorArcsec: number;
    mtqActive: boolean;
  }>;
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
  code: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  minElevationDeg: number;
  antennaGainDbi: number;
  gOverTDbK: number; // Ground station G/T figure of merit (dB/K)
  enabled: boolean;
}

export interface CommsConfig {
  band: AntennaBand;
  frequencyMhz: number;
  downlinkRateKbps: number;
  transmitPowerW: number;
  satAntennaGainDbi: number;
  requiredEbN0Db: number;
  antennaType: string;
  protocol: string;
}

export interface OrbitConfig {
  launchProfile: IndianLaunchProfileId;
  altitudeKm: number; // 300 - 850 km LEO
  inclinationDeg: number; // 0 - 110 deg (97.4-97.8 SSO typical)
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
  adcs: ADCSConfig;
  comms: CommsConfig;
  targets: ObservationTarget[];
  groundStations: GroundStation[];
  specialOps?: SpecialOpsConfig;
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

export interface PowerModeSummary {
  mode: BusPowerMode;
  totalLoadW: number;
  energyPerOrbitWh: number;
  netBalanceWh: number;
  marginPct: number;
  estimatedDoDPct: number;
}

export interface PowerAnalysisResult {
  avgSolarGenerationW: number;
  gaasTheoreticalPeakW: number;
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
  modeComparisons: PowerModeSummary[];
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
  stationCode: string;
  stationName: string;
  orbitNumber: number;
  aosMinute: number;
  losMinute: number;
  durationMinutes: number;
  maxElevationDeg: number;
  azimuthAtMaxElDeg: number;
  minSlantRangeKm: number;
  maxDopplerKhz: number;
  peakEbN0Db: number;
  linkMarginDb: number;
  linkStatus: 'Positive' | 'Marginal' | 'Negative';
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

export interface CCSDSPacketPreview {
  version: number;
  packetType: number;
  secHeaderFlag: number;
  apidHex: string;
  apidDec: number;
  sequenceFlags: string;
  sequenceCount: number;
  packetDataLength: number;
  crc16Hex: string;
  totalBytes: number;
  hexDump: string;
  payloadSummary: string;
}

export interface AIOptimizationRecommendation {
  id: string;
  category:
    | 'Power Budget'
    | 'ADCS & LEOS Attitude'
    | 'ISTRAC Link Budget'
    | 'Observation Schedule'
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
    transmitPowerW?: number;
    magnetorquerEnabled?: boolean;
    slewDutyCyclePct?: number;
    busPowerMode?: BusPowerMode;
  };
}

export interface MDRSpecification {
  reviewTitle: string;
  readinessVerdict: 'Ready for MDR' | 'Conditional MDR' | 'Action Required';
  executiveBrief: string;
  keyActionItems: string[];
  bengaluruPassAssessment: string;
  adcsMomentumAssessment: string;
  epsPowerAssessment: string;
}

export interface AIOptimizationResponse {
  summary: string;
  feasibilityRating: 'High' | 'Moderate' | 'At Risk';
  recommendations: AIOptimizationRecommendation[];
  mdrSpec?: MDRSpecification;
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
  activeStationElDeg: number;
  activeStationAzDeg: number;
  activeDopplerKhz: number;
  activeLinkMarginDb: number | null;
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
