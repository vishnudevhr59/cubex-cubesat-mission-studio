import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  Cpu,
  Gauge,
  HardDrive,
  Layers,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMission } from '../store/missionStore';

type BusProtocol = 'I2C' | 'SPI' | 'UART' | 'PWR';
type FaultType = 'SEU' | 'STUCK_I2C' | 'LATCHUP' | 'RW_SATURATION';
type FdirStage = 'NOMINAL' | 'DETECTED' | 'ISOLATED' | 'RECOVERING' | 'RECOVERED';

interface AvionicsNode {
  id: string;
  label: string;
  sublabel: string;
  bus: BusProtocol;
  rail: '3.3V' | '5V' | '12V';
  nominalMa: number;
  x: number;
  y: number;
  defaultFault: FaultType;
}

interface FdirLogEntry {
  id: string;
  timestamp: string;
  nodeLabel: string;
  fault: string;
  mechanism: string;
  outcome: 'DETECTED' | 'ISOLATED' | 'RECOVERED';
}

type FlightModeId = 1 | 2 | 3 | 4 | 5 | 6;

interface FlightModeDef {
  id: FlightModeId;
  code: string;
  title: string;
  subtitle: string;
  rfState: string;
  adcsState: string;
  payloadState: string;
}

const AVIONICS_NODES: AvionicsNode[] = [
  {
    id: 'eps-mppt',
    label: 'EPS MPPT Controller',
    sublabel: 'I²C 0x2B · Power Bus',
    bus: 'I2C',
    rail: '3.3V',
    nominalMa: 110,
    x: 68,
    y: 44,
    defaultFault: 'STUCK_I2C',
  },
  {
    id: 'mag-3axis',
    label: '3-Axis Magnetometer',
    sublabel: 'I²C 0x1E · B-Field',
    bus: 'I2C',
    rail: '3.3V',
    nominalMa: 45,
    x: 68,
    y: 140,
    defaultFault: 'STUCK_I2C',
  },
  {
    id: 'temp-sensors',
    label: 'Bus Temp Sensors (×8)',
    sublabel: 'I²C 0x48 · Thermal',
    bus: 'I2C',
    rail: '3.3V',
    nominalMa: 25,
    x: 68,
    y: 236,
    defaultFault: 'STUCK_I2C',
  },
  {
    id: 'vnir-cam',
    label: 'VNIR Payload Camera',
    sublabel: 'SPI 24 MHz · 12V Rail',
    bus: 'SPI',
    rail: '12V',
    nominalMa: 780,
    x: 560,
    y: 44,
    defaultFault: 'LATCHUP',
  },
  {
    id: 'fram-mem',
    label: 'FRAM / Flash Mass Mem',
    sublabel: 'SPI 16 MHz · TMR Bank',
    bus: 'SPI',
    rail: '3.3V',
    nominalMa: 140,
    x: 560,
    y: 122,
    defaultFault: 'SEU',
  },
  {
    id: 'uhf-radio',
    label: 'UHF 9.6 kbps Radio',
    sublabel: 'UART1 · Safe Beacon',
    bus: 'UART',
    rail: '5V',
    nominalMa: 360,
    x: 560,
    y: 202,
    defaultFault: 'LATCHUP',
  },
  {
    id: 'sband-radio',
    label: 'S-Band 2 Mbps Radio',
    sublabel: 'UART2 · ISTRAC TT&C',
    bus: 'UART',
    rail: '12V',
    nominalMa: 650,
    x: 560,
    y: 280,
    defaultFault: 'LATCHUP',
  },
  {
    id: 'gnss-rx',
    label: 'GNSS / NavIC Receiver',
    sublabel: 'UART3 · 1PPS Orbit',
    bus: 'UART',
    rail: '5V',
    nominalMa: 190,
    x: 314,
    y: 280,
    defaultFault: 'SEU',
  },
];

const FLIGHT_MODES: FlightModeDef[] = [
  {
    id: 1,
    code: 'MODE 1',
    title: 'LAUNCH (In Deployer)',
    subtitle: 'Kill-switches depressed · Bus unpowered inside PSLV/SSLV deployer pod',
    rfState: 'INHIBITED',
    adcsState: 'OFF',
    payloadState: 'OFF',
  },
  {
    id: 2,
    code: 'MODE 2',
    title: 'STARTUP (30m Deploy / 45m RF Hold)',
    subtitle: '30-min deployment hold for solar wings & UHF dipoles · 45-min ITU RF silence hold',
    rfState: '45m HOLD TIMER',
    adcsState: 'SENSOR BOOT',
    payloadState: 'OFF',
  },
  {
    id: 3,
    code: 'MODE 3',
    title: 'B-DOT DETUMBLE (m = -k dB/dt)',
    subtitle: '3-axis magnetorquers damp post-ejection tip-off rates (ωx, ωy, ωz → 0 °/s)',
    rfState: 'UHF BEACON',
    adcsState: 'B-DOT ACTIVE',
    payloadState: 'OFF',
  },
  {
    id: 4,
    code: 'MODE 4',
    title: 'NOMINAL',
    subtitle: '3-axis nadir & sun-tracking attitude hold · S-Band ISTRAC schedule active',
    rfState: 'S-BAND READY',
    adcsState: '3-AXIS NADIR',
    payloadState: 'STANDBY',
  },
  {
    id: 5,
    code: 'MODE 5',
    title: 'PAYLOAD IMAGING',
    subtitle: 'VNIR optical imager active · LEOS star-tracker precision pointing (< 20″)',
    rfState: 'X/S DOWNLINK',
    adcsState: 'FINE TRACK',
    payloadState: 'IMAGING ACTIVE',
  },
  {
    id: 6,
    code: 'MODE 6',
    title: 'SAFE MODE',
    subtitle: 'Fault/low-SoC survival state · Payload shed, sun-safe spin, UHF 9.6 kbps beacon only',
    rfState: 'UHF SAFE ONLY',
    adcsState: 'SUN-SAFE HOLD',
    payloadState: 'SHED (OFF)',
  },
];

const STEFAN_BOLTZMANN = 5.670374e-8; // W / (m^2 * K^4)
const ISTRAC_SBAND_CAP_MB_DAY = 360;

export const AvionicsDigitalTwinModule: React.FC = () => {
  const { activeMission } = useMission();

  // =========================================================================
  // 1. AVIONICS DATA-BUS & FDIR FAULT INJECTION STATE
  // =========================================================================
  const [selectedNodeId, setSelectedNodeId] = useState<string>('fram-mem');
  const [rwMomentumPct, setRwMomentumPct] = useState<number>(42);
  const [activeFault, setActiveFault] = useState<{
    nodeId: string;
    type: FaultType;
    stage: FdirStage;
    railCurrentMa: number;
    tmrVotes: [string, string, string];
    watchdogCountMs: number;
    statusMessage: string;
    autoSafeModeEngaged: boolean;
  } | null>(null);
  const [fdirLogs, setFdirLogs] = useState<FdirLogEntry[]>([
    {
      id: 'init-1',
      timestamp: 'T+00:00:00',
      nodeLabel: 'OBC Hardware Watchdog',
      fault: 'Nominal Boot',
      mechanism: 'TMR Memory Scrub + eFuse Check OK',
      outcome: 'RECOVERED',
    },
  ]);

  const selectedNode = useMemo(
    () => AVIONICS_NODES.find((n) => n.id === selectedNodeId) ?? AVIONICS_NODES[0],
    [selectedNodeId]
  );

  const injectFault = (nodeId: string, type: FaultType) => {
    const target =
      type === 'RW_SATURATION'
        ? AVIONICS_NODES.find((n) => n.id === 'mag-3axis') ?? selectedNode
        : AVIONICS_NODES.find((n) => n.id === nodeId) ?? selectedNode;
    setSelectedNodeId(target.id);

    const nowStr = new Date().toLocaleTimeString('en-GB', { hour12: false });
    const faultLabel =
      type === 'SEU'
        ? 'Single-Event Upset (SEU Bit-Flip)'
        : type === 'STUCK_I2C'
        ? 'Stuck I²C Bus Line (SDA Low)'
        : type === 'RW_SATURATION'
        ? 'Reaction-Wheel Saturation (> 95% H_max)'
        : 'Radiation Latch-Up (SEL Overcurrent)';

    const mechanismLabel =
      type === 'SEU'
        ? 'TMR 2-of-3 Majority Voter + Memory Scrub'
        : type === 'STUCK_I2C'
        ? 'Auto Safe Mode + Watchdog 9-Clock SCL Bus Clear'
        : type === 'RW_SATURATION'
        ? 'Auto Safe Mode + 3-Axis MTQ Momentum Dump (B-Cross)'
        : `Auto Safe Mode + ${target.rail} eFuse Trip & Power-Cycle`;

    const needsSafeMode = type !== 'SEU';
    if (type === 'RW_SATURATION') {
      setRwMomentumPct(98);
    }

    // Stage 1: DETECTED
    setActiveFault({
      nodeId: target.id,
      type,
      stage: 'DETECTED',
      railCurrentMa: type === 'LATCHUP' ? 1940 : type === 'RW_SATURATION' ? 520 : target.nominalMa,
      tmrVotes: type === 'SEU' ? ['0xA4F2', '0xA4F2', '0xA4F0'] : ['0xA4F2', '0xA4F2', '0xA4F2'],
      watchdogCountMs: type === 'STUCK_I2C' ? 1200 : 12,
      autoSafeModeEngaged: false,
      statusMessage:
        type === 'RW_SATURATION'
          ? 'Reaction Wheel momentum reached 98% H_max — loss of 3-axis fine pointing imminent!'
          : `${faultLabel} detected on ${target.label} (${target.bus} / ${target.rail}).`,
    });

    setFdirLogs((prev) => [
      {
        id: `${Date.now()}-det`,
        timestamp: nowStr,
        nodeLabel: type === 'RW_SATURATION' ? 'ADCS Reaction Wheel Assembly' : target.label,
        fault: faultLabel,
        mechanism: 'FDIR Anomaly Triggered',
        outcome: 'DETECTED',
      },
      ...prev.slice(0, 7),
    ]);

    // Stage 2: ISOLATED (after 1.1s) — Auto-engage Flight Mode 6 (SAFE MODE) for critical faults
    window.setTimeout(() => {
      if (needsSafeMode) {
        setFlightMode(6);
      }
      if (type === 'RW_SATURATION') {
        setRwMomentumPct(74);
      }
      setActiveFault((cur) =>
        cur && cur.nodeId === target.id && cur.type === type
          ? {
              ...cur,
              stage: 'ISOLATED',
              railCurrentMa: type === 'LATCHUP' ? 0 : type === 'RW_SATURATION' ? 310 : target.nominalMa,
              watchdogCountMs: type === 'STUCK_I2C' ? 2000 : 8,
              autoSafeModeEngaged: needsSafeMode,
              statusMessage: needsSafeMode
                ? `MODE 6 SAFE MODE engaged automatically. Isolating via ${mechanismLabel}.`
                : `Fault isolated inline via ${mechanismLabel}.`,
            }
          : cur
      );
      setFdirLogs((prev) => [
        {
          id: `${Date.now()}-iso`,
          timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
          nodeLabel: type === 'RW_SATURATION' ? 'ADCS Reaction Wheel Assembly' : target.label,
          fault: faultLabel,
          mechanism: mechanismLabel,
          outcome: 'ISOLATED',
        },
        ...prev.slice(0, 7),
      ]);
    }, 1100);

    // Stage 3: RECOVERING (after 2.5s)
    window.setTimeout(() => {
      if (type === 'RW_SATURATION') {
        setRwMomentumPct(36);
      }
      setActiveFault((cur) =>
        cur && cur.nodeId === target.id && cur.type === type
          ? {
              ...cur,
              stage: 'RECOVERING',
              railCurrentMa: Math.round(target.nominalMa * 0.85),
              tmrVotes: ['0xA4F2', '0xA4F2', '0xA4F2'],
              watchdogCountMs: 0,
              statusMessage:
                type === 'SEU'
                  ? 'TMR Bank C scrubbed to 0xA4F2 — verifying ECC checksum...'
                  : type === 'STUCK_I2C'
                  ? '9 SCL clock pulses cleared SDA hold — re-enumerating I²C bus from Safe Mode...'
                  : type === 'RW_SATURATION'
                  ? 'Magnetorquers desaturating RW wheel momentum (98% → 36%) against geomagnetic field...'
                  : `eFuse re-closed on ${target.rail} rail — peripheral POST verifying nominal state...`,
            }
          : cur
      );
    }, 2500);

    // Stage 4: RECOVERED (after 4.0s) — Autonomously restore MODE 4 NOMINAL
    window.setTimeout(() => {
      if (needsSafeMode) {
        setFlightMode(4);
      }
      if (type === 'RW_SATURATION') {
        setRwMomentumPct(22);
      }
      setActiveFault((cur) =>
        cur && cur.nodeId === target.id && cur.type === type
          ? {
              ...cur,
              stage: 'RECOVERED',
              railCurrentMa: target.nominalMa,
              tmrVotes: ['0xA4F2', '0xA4F2', '0xA4F2'],
              watchdogCountMs: 0,
              autoSafeModeEngaged: false,
              statusMessage:
                type === 'RW_SATURATION'
                  ? 'RW momentum desaturated to 22% — spacecraft autonomously restored to MODE 4 NOMINAL.'
                  : `${target.label} self-healed & verified — spacecraft restored to MODE 4 NOMINAL.`,
            }
          : cur
      );
      setFdirLogs((prev) => [
        {
          id: `${Date.now()}-rec`,
          timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
          nodeLabel: type === 'RW_SATURATION' ? 'ADCS Reaction Wheel Assembly' : target.label,
          fault: faultLabel,
          mechanism: needsSafeMode
            ? 'Self-Healing Complete · Returned to MODE 4 NOMINAL'
            : 'Autonomous TMR Scrub Verified',
          outcome: 'RECOVERED',
        },
        ...prev.slice(0, 7),
      ]);
    }, 4000);
  };

  // =========================================================================
  // 2. 6-MODE FLIGHT SOFTWARE STATE MACHINE & B-DOT DETUMBLE CONTROLLER
  // =========================================================================
  const [flightMode, setFlightMode] = useState<FlightModeId>(3);
  const [seqRunning, setSeqRunning] = useState(true);
  const [deployerElapsedMin, setDeployerElapsedMin] = useState(46); // Minutes since deployment
  const [detumbleStep, setDetumbleStep] = useState(0); // 0..60 steps for B-dot live sweep

  // Live timer driving Startup 30m/45m holds and B-Dot angular rate damping
  useEffect(() => {
    if (!seqRunning) return;
    const timer = window.setInterval(() => {
      if (flightMode === 2) {
        setDeployerElapsedMin((m) => {
          const next = m + 1.5;
          if (next >= 46) {
            setFlightMode(3);
            setDetumbleStep(0);
            return 46;
          }
          return next;
        });
      } else if (flightMode === 3) {
        setDetumbleStep((s) => (s >= 60 ? 60 : s + 1));
      }
    }, 450);
    return () => window.clearInterval(timer);
  }, [seqRunning, flightMode]);

  const startLaunchSequence = () => {
    setFlightMode(1);
    setDeployerElapsedMin(0);
    setDetumbleStep(0);
    setSeqRunning(true);
    window.setTimeout(() => {
      setFlightMode(2);
    }, 1200);
  };

  // Compute full B-Dot detumble angular rate damping curves (ωx, ωy, ωz -> 0 °/s)
  const bDotCurve = useMemo(() => {
    const pts: Array<{
      min: number;
      wx: number;
      wy: number;
      wz: number;
      normDegS: number;
      dipoleAm2: number;
    }> = [];
    const kGain = Math.max(0.25, activeMission.adcs.magnetorquerDipoleAm2);
    const decayRate = 0.062 * (0.7 + kGain * 0.45);
    for (let t = 0; t <= 60; t += 2) {
      const env = Math.exp(-decayRate * t);
      const wx = Number((6.4 * env * Math.cos(t * 0.22)).toFixed(2));
      const wy = Number((-5.2 * env * Math.sin(t * 0.19 + 0.6)).toFixed(2));
      const wz = Number((4.8 * env * Math.cos(t * 0.16 + 1.1)).toFixed(2));
      const normDegS = Number(Math.sqrt(wx * wx + wy * wy + wz * wz).toFixed(2));
      const dipoleAm2 = Number(Math.min(kGain, (normDegS / 6.5) * kGain).toFixed(2));
      pts.push({ min: t, wx, wy, wz, normDegS, dipoleAm2 });
    }
    return pts;
  }, [activeMission.adcs.magnetorquerDipoleAm2]);

  const liveOmega = useMemo(() => {
    if (flightMode === 1) return { wx: 0, wy: 0, wz: 0, norm: 0, dipole: 0 };
    if (flightMode === 2) return { wx: 6.4, wy: -3.1, wz: 2.2, norm: 7.45, dipole: 0 };
    if (flightMode === 3) {
      const idx = Math.min(bDotCurve.length - 1, Math.floor(detumbleStep / 2));
      const p = bDotCurve[idx] ?? bDotCurve[0];
      return { wx: p.wx, wy: p.wy, wz: p.wz, norm: p.normDegS, dipole: p.dipoleAm2 };
    }
    if (flightMode === 6) return { wx: 0.12, wy: -0.08, wz: 0.05, norm: 0.15, dipole: 0.08 };
    return { wx: 0.01, wy: -0.01, wz: 0.01, norm: 0.02, dipole: 0.02 };
  }, [flightMode, detumbleStep, bDotCurve]);

  const activeModeObj = FLIGHT_MODES.find((m) => m.id === flightMode) ?? FLIGHT_MODES[3];

  // =========================================================================
  // 3. LEOS OPTICAL PAYLOAD GSD & SWATH CALCULATOR
  // =========================================================================
  const [optAltitudeKm, setOptAltitudeKm] = useState<number>(activeMission.orbit.altitudeKm);
  const [pixelPitchUm, setPixelPitchUm] = useState<number>(5.5);
  const [focalLengthMm, setFocalLengthMm] = useState<number>(320);
  const [sensorWidthPx, setSensorWidthPx] = useState<number>(4096);
  const [spectralBands, setSpectralBands] = useState<number>(4);
  const [imagingMinsPerDay, setImagingMinsPerDay] = useState<number>(2.5);
  const [compressionRatio, setCompressionRatio] = useState<number>(3.0);

  useEffect(() => {
    setOptAltitudeKm(activeMission.orbit.altitudeKm);
  }, [activeMission.orbit.altitudeKm]);

  const opticalCalc = useMemo(() => {
    const hMeters = optAltitudeKm * 1000;
    const pMeters = pixelPitchUm * 1e-6;
    const fMeters = focalLengthMm * 1e-3;

    // Exact Ground Sample Distance: GSD = h * p / f (meters/pixel)
    const gsdMeters = (hMeters * pMeters) / fMeters;
    const swathWidthKm = (gsdMeters * sensorWidthPx) / 1000;

    // Ground track velocity (~7.0 km/s at 550 km LEO) -> line scan rate (lines/sec)
    const groundVelMS = 7020 * Math.sqrt(6921 / (6371 + optAltitudeKm));
    const linesPerSec = groundVelMS / Math.max(0.2, gsdMeters);
    const bitsPerPixel = 12;
    const rawMbps = (linesPerSec * sensorWidthPx * spectralBands * bitsPerPixel) / 1e6;
    const compressedMbps = rawMbps / Math.max(1, compressionRatio);

    // Daily compressed MB storage across imaging duration
    const dailyStorageMb = (compressedMbps * imagingMinsPerDay * 60) / 8;
    const capUtilizationPct = (dailyStorageMb / ISTRAC_SBAND_CAP_MB_DAY) * 100;
    const withinSBandCap = dailyStorageMb <= ISTRAC_SBAND_CAP_MB_DAY;

    return {
      gsdMeters: Number(gsdMeters.toFixed(2)),
      swathWidthKm: Number(swathWidthKm.toFixed(1)),
      rawMbps: Number(rawMbps.toFixed(1)),
      compressedMbps: Number(compressedMbps.toFixed(1)),
      dailyStorageMb: Number(dailyStorageMb.toFixed(1)),
      capUtilizationPct: Number(capUtilizationPct.toFixed(1)),
      withinSBandCap,
    };
  }, [optAltitudeKm, pixelPitchUm, focalLengthMm, sensorWidthPx, spectralBands, imagingMinsPerDay, compressionRatio]);

  // =========================================================================
  // 4. SPACE INTELLIGENCE 2040 LIVING DIGITAL TWIN (2-YEAR HORIZON)
  // =========================================================================
  const [missionMonth, setMissionMonth] = useState<number>(14);
  const [thermalEmissivity, setThermalEmissivity] = useState<number>(0.84);
  const [radiatorAreaM2, setRadiatorAreaM2] = useState<number>(
    activeMission.formFactor === '12U' ? 0.16 : activeMission.formFactor === '6U' ? 0.095 : 0.055
  );

  useEffect(() => {
    setRadiatorAreaM2(
      activeMission.formFactor === '12U' ? 0.16 : activeMission.formFactor === '6U' ? 0.095 : 0.055
    );
  }, [activeMission.formFactor]);

  const digitalTwinData = useMemo(() => {
    const pts: Array<{
      month: number;
      predictedSoH: number;
      actualSoH: number;
      predictedRadW: number;
      actualRadW: number;
      busTempK: number;
    }> = [];

    for (let m = 0; m <= 24; m += 2) {
      // LEO Li-Ion 18650 degradation (~5,400 cycles/yr): ~13% fade over 24 months
      const predictedSoH = Number((100 - 0.48 * m - 0.004 * m * m).toFixed(1));
      // Simulated live telemetry with slight solar-storm / DoD variance
      const drift = Math.sin(m * 0.55) * 0.45 - (m > 12 ? 0.65 : 0.15);
      const actualSoH = Number(Math.max(70, Math.min(100, predictedSoH + drift)).toFixed(1));

      // Radiative thermal dissipation Q = ε * σ * A * T^4 (with slight coating aging +2.5K over 2 yrs)
      const baseTempK = 291 + m * 0.14;
      const actualTempK = baseTempK + Math.cos(m * 0.6) * 1.4 + (m > 14 ? 1.8 : 0);
      const predictedRadW = Number(
        (thermalEmissivity * STEFAN_BOLTZMANN * radiatorAreaM2 * Math.pow(baseTempK, 4)).toFixed(1)
      );
      const actualRadW = Number(
        ((thermalEmissivity - m * 0.0012) * STEFAN_BOLTZMANN * radiatorAreaM2 * Math.pow(actualTempK, 4)).toFixed(1)
      );

      pts.push({
        month: m,
        predictedSoH,
        actualSoH,
        predictedRadW,
        actualRadW,
        busTempK: Number(actualTempK.toFixed(1)),
      });
    }

    const currentPt =
      pts.find((p) => p.month >= missionMonth) ?? pts[pts.length - 1];
    const sohDelta = Number((currentPt.actualSoH - currentPt.predictedSoH).toFixed(1));
    const radDeltaW = Number((currentPt.actualRadW - currentPt.predictedRadW).toFixed(1));

    return {
      pts,
      currentPt,
      sohDelta,
      radDeltaW,
    };
  }, [missionMonth, thermalEmissivity, radiatorAreaM2]);

  // =========================================================================
  // 5. SPACE INTELLIGENCE 2040: GENERATIVE STRUCTURAL MASS-SAVINGS COMPARATOR
  // =========================================================================
  const [launchLoadG, setLaunchLoadG] = useState<number>(14);
  const [safetyFactor, setSafetyFactor] = useState<number>(1.5);

  const structuralComp = useMemo(() => {
    // Baseline Traditional CNC-Milled 6061-T6 chassis + payload brackets (grams)
    const baseCncChassisG =
      activeMission.formFactor === '12U'
        ? 2450
        : activeMission.formFactor === '6U'
        ? 1380
        : 640;
    const baseCncBracketsG =
      activeMission.formFactor === '12U'
        ? 680
        : activeMission.formFactor === '6U'
        ? 390
        : 195;

    // Load & safety-factor scaling
    const loadScale = 0.85 + (launchLoadG / 14) * 0.12 + (safetyFactor - 1.25) * 0.16;
    const cncChassisG = Math.round(baseCncChassisG * loadScale);
    const cncBracketsG = Math.round(baseCncBracketsG * loadScale);
    const cncTotalG = cncChassisG + cncBracketsG;

    // AI Topology-Optimized 6061-T6 lattice (31–37% lighter while preserving modal stiffness)
    const topoEfficiency = Math.max(0.61, Math.min(0.71, 0.63 + (safetyFactor - 1.25) * 0.08));
    const aiChassisG = Math.round(cncChassisG * topoEfficiency);
    const aiBracketsG = Math.round(cncBracketsG * (topoEfficiency - 0.04));
    const aiTotalG = aiChassisG + aiBracketsG;

    const massSavedG = cncTotalG - aiTotalG;
    const massSavedPct = Number(((massSavedG / cncTotalG) * 100).toFixed(1));

    // 1st Fundamental Modal Frequency (Hz) — must exceed 100 Hz for PSLV/SSLV fairing
    const cncFreqHz = Math.round(138 - (activeMission.formFactor === '12U' ? 18 : activeMission.formFactor === '6U' ? 8 : 0) + (safetyFactor - 1.25) * 14);
    const aiFreqHz = Math.round(cncFreqHz * 1.14); // Higher stiffness-to-mass ratio via load-path lattice

    const chartData = [
      {
        part: 'Primary Frame',
        CNC: cncChassisG,
        GenerativeAI: aiChassisG,
      },
      {
        part: 'Payload Brackets',
        CNC: cncBracketsG,
        GenerativeAI: aiBracketsG,
      },
      {
        part: 'Total Structure',
        CNC: cncTotalG,
        GenerativeAI: aiTotalG,
      },
    ];

    return {
      cncTotalG,
      aiTotalG,
      massSavedG,
      massSavedPct,
      cncFreqHz,
      aiFreqHz,
      passesPslvStiffness: aiFreqHz >= 100,
      chartData,
    };
  }, [activeMission.formFactor, launchLoadG, safetyFactor]);

  const busColor = (bus: BusProtocol, isFaulted: boolean) => {
    if (isFaulted) return '#f43f5e';
    if (bus === 'I2C') return '#f59e0b';
    if (bus === 'SPI') return '#22d3ee';
    if (bus === 'UART') return '#a855f7';
    return '#10b981';
  };

  return (
    <div className="space-y-6">
      {/* ================================================================= */}
      {/* SPACE INTELLIGENCE 2040 LIVING DIGITAL TWIN PROGNOSTIC BANNER     */}
      {/* ================================================================= */}
      <div className="bg-[#0a1020] border border-cyan-500/35 rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="text-cyan-300 font-semibold">SPACE INTELLIGENCE 2040 · LIVING DIGITAL TWIN</span>
              <span className="text-slate-600" aria-hidden="true">/</span>
              <span className="text-slate-400">2-Year Prognostic Horizon ({activeMission.formFactor})</span>
              <span className="text-slate-600" aria-hidden="true">/</span>
              <span className="text-emerald-400">● TELEMETRY SYNCED</span>
            </div>
            <h1 className="text-2xl font-display font-bold text-white tracking-tight">
              Level 4 Spacecraft Avionics, Autonomous FDIR &amp; Living Digital Twin
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Live Battery SoH &amp; Stefan-Boltzmann thermal balance, AI Generative Structural Mass Optimization, and autonomous Fault-to-Safe-Mode Self-Healing.
            </p>
          </div>

          {/* 2-Year Horizon Month Scrubber */}
          <div className="bg-[#070c18] border border-slate-800 rounded-lg px-4 py-3 min-w-[260px] space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">Mission Epoch Horizon</span>
              <span className="text-cyan-300 font-semibold tabular-nums">
                Month {missionMonth} / 24 ({Math.round(missionMonth * 450).toLocaleString()} orbits)
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              step={2}
              value={missionMonth}
              onChange={(e) => setMissionMonth(Number(e.target.value))}
              className="w-full h-1.5 cursor-pointer"
            />
          </div>
        </div>

        {/* Digital Twin KPI Strip + 24-Month SoH & Thermal Radiative Chart */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-center pt-2 border-t border-slate-800/80">
          <div className="xl:col-span-5 grid grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
              <div className="text-slate-400 font-sans">Battery SoH (Pred vs. Act)</div>
              <div className="text-lg font-semibold text-white tabular-nums mt-1">
                {digitalTwinData.currentPt.predictedSoH}%{' '}
                <span className="text-slate-500">/</span>{' '}
                <span className="text-cyan-300">{digitalTwinData.currentPt.actualSoH}%</span>
              </div>
              <div
                className={`text-[11px] mt-0.5 ${
                  Math.abs(digitalTwinData.sohDelta) <= 1.0 ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                Δ {digitalTwinData.sohDelta >= 0 ? '+' : ''}
                {digitalTwinData.sohDelta}% drift
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
              <div className="text-slate-400 font-sans">Thermal Q = εσAT⁴</div>
              <div className="text-lg font-semibold text-amber-300 tabular-nums mt-1">
                {digitalTwinData.currentPt.actualRadW}
                <span className="text-xs text-slate-400 ml-1">W rad</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Pred {digitalTwinData.currentPt.predictedRadW} W · {(digitalTwinData.currentPt.busTempK - 273.15).toFixed(1)}°C
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
              <div className="flex justify-between text-slate-400 font-sans mb-1">
                <span>Surface Emissivity (ε)</span>
                <span className="font-mono text-cyan-300">{thermalEmissivity.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.45}
                max={0.94}
                step={0.01}
                value={thermalEmissivity}
                onChange={(e) => setThermalEmissivity(Number(e.target.value))}
                className="w-full h-1.5"
              />
            </div>

            <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
              <div className="flex justify-between text-slate-400 font-sans mb-1">
                <span>Radiator Area (A)</span>
                <span className="font-mono text-cyan-300">{radiatorAreaM2.toFixed(3)} m²</span>
              </div>
              <input
                type="range"
                min={0.03}
                max={0.24}
                step={0.005}
                value={radiatorAreaM2}
                onChange={(e) => setRadiatorAreaM2(Number(e.target.value))}
                className="w-full h-1.5"
              />
            </div>
          </div>

          <div className="xl:col-span-7 h-[175px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={digitalTwinData.pts} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="month" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `M${v}`} />
                <YAxis yAxisId="soh" domain={[78, 100]} stroke="#06b6d4" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}%`} />
                <YAxis yAxisId="rad" orientation="right" stroke="#f59e0b" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}W`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#1e293b',
                    fontSize: '12px',
                    borderRadius: '8px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <ReferenceLine x={missionMonth} yAxisId="soh" stroke="#38bdf8" strokeDasharray="3 3" />
                <Line yAxisId="soh" type="monotone" dataKey="predictedSoH" name="Predicted SoH (%)" stroke="#94a3b8" strokeDasharray="4 4" dot={false} strokeWidth={1.6} />
                <Line yAxisId="soh" type="monotone" dataKey="actualSoH" name="Actual Twin SoH (%)" stroke="#06b6d4" strokeWidth={2.2} dot={{ r: 2.5 }} />
                <Line yAxisId="rad" type="monotone" dataKey="actualRadW" name="Radiated Heat εσAT⁴ (W)" stroke="#f59e0b" strokeWidth={1.8} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* LEVEL 4: GENERATIVE STRUCTURAL MASS-SAVINGS COMPARATOR (6061-T6)  */}
      {/* ================================================================= */}
      <div className="bg-[#0a1020] border border-purple-500/35 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-purple-300">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              AUTONOMOUS SPACE INTELLIGENCE 2040 · GENERATIVE STRUCTURE
            </div>
            <h2 className="text-base font-display font-semibold text-white mt-0.5 flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              Generative Structural Mass-Savings Comparator ({activeMission.formFactor} · Al 6061-T6)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Compare traditional CNC-milled billet frame mass against AI topology-optimized 6061-T6 lattice structures under PSLV/SSLV quasi-static launch loads
            </p>
          </div>
          <span className="px-3 py-1 rounded text-xs font-mono font-semibold border bg-emerald-950/60 border-emerald-500/50 text-emerald-300">
            ● {structuralComp.massSavedPct}% MASS SAVED (+{structuralComp.massSavedG} g PAYLOAD BUDGET)
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          {/* Left: Sliders + KPI Comparison Cards */}
          <div className="xl:col-span-5 flex flex-col justify-between space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-300">PSLV/SSLV Load</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{launchLoadG} G</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={20}
                  step={1}
                  value={launchLoadG}
                  onChange={(e) => setLaunchLoadG(Number(e.target.value))}
                  className="w-full h-1.5"
                />
              </div>

              <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-300">Yield Safety Factor</span>
                  <span className="font-mono text-purple-300 tabular-nums">{safetyFactor.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={1.25}
                  max={2.0}
                  step={0.05}
                  value={safetyFactor}
                  onChange={(e) => setSafetyFactor(Number(e.target.value))}
                  className="w-full h-1.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 font-mono text-xs tabular-nums">
              <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800">
                <div className="text-[11px] font-sans text-slate-400">Traditional CNC</div>
                <div className="text-lg font-semibold text-slate-200 mt-0.5">
                  {structuralComp.cncTotalG} <span className="text-[10px] text-slate-500">g</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">f₁ = {structuralComp.cncFreqHz} Hz</div>
              </div>

              <div className="p-3 rounded-lg bg-cyan-950/25 border border-cyan-500/40">
                <div className="text-[11px] font-sans text-cyan-300">AI Topology Opt.</div>
                <div className="text-lg font-semibold text-cyan-200 mt-0.5">
                  {structuralComp.aiTotalG} <span className="text-[10px] text-cyan-400/70">g</span>
                </div>
                <div className="text-[10px] text-emerald-400 mt-0.5">f₁ = {structuralComp.aiFreqHz} Hz (PASS)</div>
              </div>

              <div className="p-3 rounded-lg bg-emerald-950/25 border border-emerald-500/40">
                <div className="text-[11px] font-sans text-emerald-300">Freed Mass</div>
                <div className="text-lg font-semibold text-emerald-300 mt-0.5">
                  −{structuralComp.massSavedG} <span className="text-[10px] text-emerald-400/80">g</span>
                </div>
                <div className="text-[10px] text-emerald-400 mt-0.5">−{structuralComp.massSavedPct}% chassis</div>
              </div>
            </div>

            {/* Side-by-side Structural Frame Schematic Preview */}
            <div className="grid grid-cols-2 gap-3 text-[11px] font-mono">
              <div className="p-2.5 rounded-lg bg-[#050811] border border-slate-800 flex items-center gap-3">
                <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" aria-hidden="true">
                  <rect x="6" y="6" width="52" height="52" rx="4" fill="none" stroke="#64748b" strokeWidth="4" />
                  <line x1="6" y1="24" x2="58" y2="24" stroke="#64748b" strokeWidth="3" />
                  <line x1="6" y1="40" x2="58" y2="40" stroke="#64748b" strokeWidth="3" />
                  <line x1="24" y1="6" x2="24" y2="58" stroke="#64748b" strokeWidth="3" />
                  <line x1="40" y1="6" x2="40" y2="58" stroke="#64748b" strokeWidth="3" />
                </svg>
                <div>
                  <div className="text-slate-300 font-semibold">CNC Billet Frame</div>
                  <div className="text-slate-500">Orthogonal milled ribs · Uniform wall thickness</div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#050811] border border-cyan-500/35 flex items-center gap-3">
                <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" aria-hidden="true">
                  <rect x="6" y="6" width="52" height="52" rx="5" fill="none" stroke="#22d3ee" strokeWidth="2.5" />
                  <path d="M6 6 L32 32 L58 6 M6 58 L32 32 L58 58 M6 32 L32 6 L58 32 L32 58 Z" fill="none" stroke="#a855f7" strokeWidth="2" />
                  <circle cx="32" cy="32" r="7" fill="#06b6d4" fillOpacity="0.25" stroke="#22d3ee" strokeWidth="1.6" />
                </svg>
                <div>
                  <div className="text-cyan-200 font-semibold">AI Topology Lattice</div>
                  <div className="text-slate-400">Principal-stress truss · +14% modal stiffness</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Grouped Mass Savings Chart */}
          <div className="xl:col-span-7 bg-[#070c18] border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-display font-semibold text-white">
                6061-T6 Structural Mass Comparison (grams)
              </span>
              <span className="font-mono text-slate-400">URSC Modal Req: f₁ ≥ 100 Hz</span>
            </div>
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={structuralComp.chartData} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="part" stroke="#64748b" tick={{ fontSize: 11, fill: '#cbd5e1' }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}g`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1222',
                      borderColor: '#1e293b',
                      fontSize: '12px',
                      borderRadius: '8px',
                    }}
                    formatter={(v: unknown, name?: unknown) => [
                      `${Number(v)} g`,
                      name === 'CNC' ? 'Traditional CNC 6061-T6' : 'AI Topology-Optimized 6061-T6',
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="CNC" name="Traditional CNC 6061-T6" fill="#64748b" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="GenerativeAI" name="AI Topology-Optimized" fill="#06b6d4" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MODULE 1: INTERACTIVE AVIONICS DATA-BUS & FDIR FAULT INSPECTOR    */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-[#0a1020] border border-slate-800/95 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                Interactive OBC Avionics Data-Bus &amp; Power Distribution Topology
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Click any subsystem board to inspect its bus &amp; inject SEU bit-flips, stuck I²C lines, or radiation latch-ups
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
              <span className="text-emerald-400">— 3.3V/5V/12V MPPT</span>
              <span className="text-amber-400">— I²C</span>
              <span className="text-cyan-400">— SPI</span>
              <span className="text-purple-400">— UART</span>
            </div>
          </div>

          {/* Interactive SVG Block Diagram */}
          <div className="w-full overflow-x-auto rounded-xl bg-[#050811] border border-slate-800 p-3">
            <svg viewBox="0 0 780 355" className="w-full min-w-[660px] h-auto select-none" role="img" aria-label="Spacecraft OBC Avionics Bus Block Diagram">
              {/* Power Rail Backbone (EPS MPPT -> Central OBC & Subsystems) */}
              <path
                d="M 178 72 L 265 72 L 265 148 L 314 148"
                fill="none"
                stroke="#10b981"
                strokeWidth="2.4"
                strokeDasharray="6 3"
              />
              <text x="200" y="64" fill="#34d399" fontSize="10" fontFamily="JetBrains Mono, monospace">
                3.3V / 5V / 12V eFuse
              </text>

              {/* Color-Coded Data Bus Wires */}
              {AVIONICS_NODES.map((node) => {
                const isFaulted =
                  activeFault?.nodeId === node.id &&
                  (activeFault.stage === 'DETECTED' || activeFault.stage === 'ISOLATED');
                const isLeft = node.x < 250;
                const isBottom = node.y > 260 && node.x > 250 && node.x < 450;
                const startX = isLeft ? node.x + 170 : isBottom ? node.x + 85 : node.x;
                const startY = isBottom ? node.y : node.y + 28;
                const obcX = isLeft ? 314 : isBottom ? 399 : 484;
                const obcY = isBottom ? 218 : 162;
                const midX = isLeft ? 275 : isBottom ? 399 : 522;
                const d = isBottom
                  ? `M ${startX} ${startY} L ${obcX} ${obcY}`
                  : `M ${startX} ${startY} L ${midX} ${startY} L ${midX} ${obcY} L ${obcX} ${obcY}`;

                return (
                  <g key={`wire-${node.id}`}>
                    <path
                      d={d}
                      fill="none"
                      stroke={busColor(node.bus, isFaulted)}
                      strokeWidth={isFaulted ? 3.2 : 2.1}
                      strokeDasharray={isFaulted ? '5 4' : undefined}
                      opacity={isFaulted ? 1 : 0.85}
                    />
                  </g>
                );
              })}

              {/* Central OBC + TMR + Watchdog Hub */}
              <g>
                <rect
                  x="314"
                  y="108"
                  width="170"
                  height="110"
                  rx="10"
                  fill="#0b152b"
                  stroke={
                    activeFault && activeFault.stage !== 'RECOVERED' ? '#f59e0b' : '#38bdf8'
                  }
                  strokeWidth="2.2"
                />
                <text x="399" y="132" textAnchor="middle" fill="#e2e8f0" fontSize="13" fontWeight="700" fontFamily="Chakra Petch, sans-serif">
                  OBC FLIGHT CPU
                </text>
                <text x="399" y="149" textAnchor="middle" fill="#38bdf8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  TMR 3-Vote · HW Watchdog
                </text>
                <rect x="328" y="160" width="142" height="22" rx="4" fill="#060c1a" stroke="#1e293b" />
                <text x="399" y="175" textAnchor="middle" fill="#34d399" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {activeFault
                    ? `FDIR: ${activeFault.stage}`
                    : 'WDT: ARMED · 0 FAULTS'}
                </text>
                <text x="399" y="202" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  TMR: {(activeFault?.tmrVotes ?? ['0xA4F2', '0xA4F2', '0xA4F2']).join(' | ')}
                </text>
              </g>

              {/* Clickable Subsystem Boards */}
              {AVIONICS_NODES.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const isFaulted =
                  activeFault?.nodeId === node.id &&
                  (activeFault.stage === 'DETECTED' || activeFault.stage === 'ISOLATED');
                const isRecovering =
                  activeFault?.nodeId === node.id && activeFault.stage === 'RECOVERING';
                const strokeColor = isFaulted
                  ? '#f43f5e'
                  : isRecovering
                  ? '#f59e0b'
                  : isSelected
                  ? '#22d3ee'
                  : '#334155';

                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={node.x}
                      y={node.y}
                      width="170"
                      height="56"
                      rx="8"
                      fill={isFaulted ? '#2c0b16' : isSelected ? '#0e1d36' : '#0a1222'}
                      stroke={strokeColor}
                      strokeWidth={isSelected || isFaulted ? 2 : 1.3}
                    />
                    <text
                      x={node.x + 11}
                      y={node.y + 21}
                      fill="#f8fafc"
                      fontSize="11.5"
                      fontWeight="600"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {node.label}
                    </text>
                    <text
                      x={node.x + 11}
                      y={node.y + 37}
                      fill={busColor(node.bus, isFaulted)}
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {node.sublabel}
                    </text>
                    <text
                      x={node.x + 159}
                      y={node.y + 49}
                      textAnchor="end"
                      fill="#94a3b8"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {node.rail} · {isFaulted && activeFault?.type === 'LATCHUP' ? 'TRIPPED' : `${node.nominalMa}mA`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Fault Injection Controls & Live FDIR Recovery Telemetry */}
        <div className="xl:col-span-4 bg-[#0a1020] border border-slate-800/95 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div>
              <div className="text-xs font-mono text-cyan-300">SELECTED SUBSYSTEM NODE</div>
              <div className="text-lg font-display font-semibold text-white mt-0.5">
                {selectedNode.label}
              </div>
              <div className="text-xs font-mono text-slate-400">
                Bus: {selectedNode.bus} · Power Rail: {selectedNode.rail} ({selectedNode.nominalMa} mA nominal)
              </div>
            </div>

            {/* 4 Autonomous Fault-to-Safe-Mode Self-Healing Triggers */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Fault-to-Safe-Mode Self-Healing Simulator:</span>
                <span className="font-mono text-[11px] text-purple-300 tabular-nums">
                  RW Mom: {rwMomentumPct}%
                </span>
              </div>
              <button
                type="button"
                onClick={() => injectFault(selectedNode.id, 'SEU')}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-amber-200 bg-amber-950/35 border border-amber-500/45 hover:bg-amber-950/55 rounded-lg transition-colors"
              >
                <span className="flex items-center gap-2">
                  <HardDrive className="w-3.5 h-3.5 text-amber-400" />
                  SEU Bit-Flip (TMR 3-Vote Scrub)
                </span>
                <span className="font-mono text-[11px]">Inject →</span>
              </button>
              <button
                type="button"
                onClick={() => injectFault(selectedNode.id, 'STUCK_I2C')}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-cyan-200 bg-cyan-950/35 border border-cyan-500/45 hover:bg-cyan-950/55 rounded-lg transition-colors"
              >
                <span className="flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-cyan-400" />
                  Stuck I²C Bus (Auto Safe Mode + WDT)
                </span>
                <span className="font-mono text-[11px]">Inject →</span>
              </button>
              <button
                type="button"
                onClick={() => injectFault(selectedNode.id, 'RW_SATURATION')}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-purple-200 bg-purple-950/35 border border-purple-500/45 hover:bg-purple-950/55 rounded-lg transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Gauge className="w-3.5 h-3.5 text-purple-400" />
                  RW Saturation &gt;95% (Safe Mode → MTQ Dump)
                </span>
                <span className="font-mono text-[11px]">Inject →</span>
              </button>
              <button
                type="button"
                onClick={() => injectFault(selectedNode.id, 'LATCHUP')}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-rose-200 bg-rose-950/35 border border-rose-500/45 hover:bg-rose-950/55 rounded-lg transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Zap className="w-3.5 h-3.5 text-rose-400" />
                  Radiation Latch-Up (Safe Mode + eFuse)
                </span>
                <span className="font-mono text-[11px]">Inject →</span>
              </button>
            </div>

            {/* Active FDIR State Readout */}
            <div
              className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                !activeFault || activeFault.stage === 'RECOVERED'
                  ? 'bg-emerald-950/25 border-emerald-500/40 text-emerald-200'
                  : activeFault.stage === 'DETECTED'
                  ? 'bg-rose-950/35 border-rose-500/50 text-rose-200'
                  : 'bg-amber-950/35 border-amber-500/50 text-amber-200'
              }`}
            >
              <div className="flex items-center justify-between font-mono font-semibold">
                <span className="flex items-center gap-1.5">
                  {!activeFault || activeFault.stage === 'RECOVERED' ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-rose-400" />
                  )}
                  FDIR: {activeFault ? activeFault.stage : 'NOMINAL'}
                  {activeFault?.autoSafeModeEngaged ? ' · SAFE MODE' : ''}
                </span>
                <span className="tabular-nums">
                  {activeFault?.type === 'RW_SATURATION'
                    ? `RW ${rwMomentumPct}%`
                    : activeFault
                    ? `${activeFault.railCurrentMa} mA`
                    : `${selectedNode.nominalMa} mA`}
                </span>
              </div>
              <p className="leading-relaxed text-slate-200">
                {activeFault
                  ? activeFault.statusMessage
                  : 'Hardware Watchdog, TMR triple-voting SRAM, MTQ momentum-dump loop, and eFuses armed across all rails.'}
              </p>
            </div>
          </div>

          {/* FDIR Event Audit Log */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="text-[11px] font-mono text-slate-400">AUTONOMOUS FDIR EVENT LOG</div>
            <div className="space-y-1.5 max-h-[125px] overflow-y-auto pr-1 text-[11px] font-mono">
              {fdirLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2 rounded bg-[#070c18] border border-slate-800/90 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-slate-200 truncate">
                      [{log.timestamp}] {log.nodeLabel}
                    </div>
                    <div className="text-slate-400 truncate">{log.mechanism}</div>
                  </div>
                  <span
                    className={`shrink-0 font-semibold ${
                      log.outcome === 'RECOVERED'
                        ? 'text-emerald-400'
                        : log.outcome === 'ISOLATED'
                        ? 'text-amber-300'
                        : 'text-rose-400'
                    }`}
                  >
                    {log.outcome}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MODULE 2: 6-MODE FLIGHT SOFTWARE STATE MACHINE & B-DOT DETUMBLE   */}
      {/* ================================================================= */}
      <div className="bg-[#0a1020] border border-slate-800/95 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
              <Orbit className="w-4 h-4 text-purple-400" />
              6-Mode Flight Software State Machine &amp; Deployer Sequence Timer
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Interactive flight-mode transitions with 30-min deployment / 45-min RF hold timers and live B-dot detumbling (m = −k dB/dt)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={startLaunchSequence}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay Launch → Detumble Sequence
            </button>
            <button
              type="button"
              onClick={() => setSeqRunning((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono text-cyan-200 bg-cyan-500/15 border border-cyan-500/40 rounded-lg hover:bg-cyan-500/25 whitespace-nowrap"
            >
              {seqRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {seqRunning ? 'Running' : 'Paused'}
            </button>
          </div>
        </div>

        {/* 6 Interactive State Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {FLIGHT_MODES.map((m) => {
            const active = flightMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setFlightMode(m.id);
                  if (m.id === 2) setDeployerElapsedMin(0);
                  if (m.id === 3) setDetumbleStep(0);
                }}
                className={`text-left p-3 rounded-xl border transition-colors ${
                  active
                    ? m.id === 6
                      ? 'bg-rose-950/40 border-rose-500/60'
                      : 'bg-cyan-500/15 border-cyan-400/60'
                    : 'bg-[#070c18] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className={active ? 'text-cyan-300 font-semibold' : 'text-slate-500'}>
                    {m.code}
                  </span>
                  {active && <span className="text-emerald-400 font-semibold">ACTIVE</span>}
                </div>
                <div className="text-xs font-display font-semibold text-white mt-1 leading-snug">
                  {m.title}
                </div>
                <div className="text-[10px] font-mono text-slate-400 mt-2 truncate">
                  RF: {m.rfState}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Mode Details + Deployer Timers + B-Dot Angular Rate Damping Chart */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <div className="xl:col-span-5 bg-[#070c18] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-mono text-cyan-300">{activeModeObj.code} TELEMETRY</div>
              <div className="text-base font-display font-semibold text-white">{activeModeObj.title}</div>
              <p className="text-xs text-slate-400 leading-relaxed">{activeModeObj.subtitle}</p>
            </div>

            {/* Mandatory Deployer Sequence Hold Timers */}
            <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
              <div>
                <div className="flex justify-between text-[11px] font-mono mb-1">
                  <span className="text-slate-300">30-Min Antenna / Solar Deploy Hold</span>
                  <span className={deployerElapsedMin >= 30 ? 'text-emerald-400' : 'text-amber-300'}>
                    {deployerElapsedMin >= 30
                      ? '● DEPLOYED'
                      : `T+${deployerElapsedMin.toFixed(1)}m / 30.0m`}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      deployerElapsedMin >= 30 ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${Math.min(100, (deployerElapsedMin / 30) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-mono mb-1">
                  <span className="text-slate-300">45-Min RF Transmitter Inhibit Hold</span>
                  <span className={deployerElapsedMin >= 45 ? 'text-emerald-400' : 'text-cyan-300'}>
                    {deployerElapsedMin >= 45
                      ? '● RF CLEARED'
                      : `T+${deployerElapsedMin.toFixed(1)}m / 45.0m`}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      deployerElapsedMin >= 45 ? 'bg-emerald-400' : 'bg-cyan-400'
                    }`}
                    style={{ width: `${Math.min(100, (deployerElapsedMin / 45) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Live Angular Rate Vector (ωx, ωy, ωz) */}
            <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-800/80 font-mono text-xs tabular-nums">
              <div className="p-2 rounded bg-[#0a1222] border border-slate-800">
                <div className="text-[10px] text-slate-400">ωx (°/s)</div>
                <div className="text-cyan-300 font-semibold mt-0.5">{liveOmega.wx.toFixed(2)}</div>
              </div>
              <div className="p-2 rounded bg-[#0a1222] border border-slate-800">
                <div className="text-[10px] text-slate-400">ωy (°/s)</div>
                <div className="text-purple-300 font-semibold mt-0.5">{liveOmega.wy.toFixed(2)}</div>
              </div>
              <div className="p-2 rounded bg-[#0a1222] border border-slate-800">
                <div className="text-[10px] text-slate-400">ωz (°/s)</div>
                <div className="text-amber-300 font-semibold mt-0.5">{liveOmega.wz.toFixed(2)}</div>
              </div>
              <div className="p-2 rounded bg-[#0a1222] border border-slate-800">
                <div className="text-[10px] text-slate-400">|m| A·m²</div>
                <div className="text-emerald-400 font-semibold mt-0.5">{liveOmega.dipole.toFixed(2)}</div>
              </div>
            </div>
          </div>

          <div className="xl:col-span-7 bg-[#070c18] border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-semibold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                B-Dot Magnetic Detumbling Angular Rate Damping (ωx, ωy, ωz → 0 °/s)
              </span>
              <span className="font-mono text-slate-400">Control Law: m = −k · (dB/dt)</span>
            </div>
            <div className="h-[225px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bDotCurve} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="min" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}m`} />
                  <YAxis domain={[-7, 7]} stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}°/s`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1222',
                      borderColor: '#1e293b',
                      fontSize: '12px',
                      borderRadius: '8px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <ReferenceLine y={0} stroke="#475569" />
                  {flightMode === 3 && (
                    <ReferenceLine x={Math.min(60, detumbleStep)} stroke="#10b981" strokeDasharray="3 3" />
                  )}
                  <Line type="monotone" dataKey="wx" name="ωx Roll (°/s)" stroke="#06b6d4" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="wy" name="ωy Pitch (°/s)" stroke="#a855f7" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="wz" name="ωz Yaw (°/s)" stroke="#f59e0b" dot={false} strokeWidth={1.8} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MODULE 3: LEOS OPTICAL PAYLOAD GSD & SWATH SIZING CALCULATOR      */}
      {/* ================================================================= */}
      <div className="bg-[#0a1020] border border-slate-800/95 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
              <Camera className="w-4 h-4 text-cyan-400" />
              LEOS Earth Observation Optical Sizing &amp; ISTRAC Downlink Cap Calculator
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Computes Ground Sample Distance (GSD = h · p / f), Swath Width, and daily MB storage against the 360 MB/day ISTRAC S-Band downlink cap
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded text-xs font-mono font-semibold border ${
              opticalCalc.withinSBandCap
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                : 'bg-rose-950/60 border-rose-500/50 text-rose-300'
            }`}
          >
            {opticalCalc.withinSBandCap
              ? `● WITHIN 360 MB/DAY S-BAND CAP (${opticalCalc.capUtilizationPct}%)`
              : `✖ EXCEEDS 360 MB/DAY S-BAND CAP (${opticalCalc.capUtilizationPct}%)`}
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Interactive Optical Sliders */}
          <div className="xl:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-300">Orbital Altitude (h)</span>
                <span className="font-mono text-cyan-300 tabular-nums">{optAltitudeKm} km</span>
              </div>
              <input
                type="range"
                min={350}
                max={750}
                step={10}
                value={optAltitudeKm}
                onChange={(e) => setOptAltitudeKm(Number(e.target.value))}
                className="w-full h-1.5"
              />
            </div>

            <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-300">Detector Pixel Pitch (p)</span>
                <span className="font-mono text-cyan-300 tabular-nums">{pixelPitchUm.toFixed(1)} µm</span>
              </div>
              <input
                type="range"
                min={2.2}
                max={12.0}
                step={0.1}
                value={pixelPitchUm}
                onChange={(e) => setPixelPitchUm(Number(e.target.value))}
                className="w-full h-1.5"
              />
            </div>

            <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-300">Optics Focal Length (f)</span>
                <span className="font-mono text-cyan-300 tabular-nums">{focalLengthMm} mm</span>
              </div>
              <input
                type="range"
                min={60}
                max={800}
                step={10}
                value={focalLengthMm}
                onChange={(e) => setFocalLengthMm(Number(e.target.value))}
                className="w-full h-1.5"
              />
            </div>

            <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-300">Cross-Track Array (Nx)</span>
                <span className="font-mono text-cyan-300 tabular-nums">{sensorWidthPx} px</span>
              </div>
              <input
                type="range"
                min={1024}
                max={6144}
                step={512}
                value={sensorWidthPx}
                onChange={(e) => setSensorWidthPx(Number(e.target.value))}
                className="w-full h-1.5"
              />
            </div>

            <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-300">Daily Imaging Duration</span>
                <span className="font-mono text-amber-300 tabular-nums">{imagingMinsPerDay.toFixed(1)} min/d</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={10.0}
                step={0.25}
                value={imagingMinsPerDay}
                onChange={(e) => setImagingMinsPerDay(Number(e.target.value))}
                className="w-full h-1.5"
              />
            </div>

            <div className="p-3 rounded-lg bg-[#070c18] border border-slate-800 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-300">Bands / CCSDS-122 Ratio</span>
                <span className="font-mono text-purple-300 tabular-nums">
                  {spectralBands}B · {compressionRatio.toFixed(1)}:1
                </span>
              </div>
              <div className="flex items-center gap-2">
                {[3, 4, 8].map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setSpectralBands(b)}
                    className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
                      spectralBands === b
                        ? 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                        : 'bg-[#0a1020] border-slate-700 text-slate-400'
                    }`}
                  >
                    {b}B
                  </button>
                ))}
                <input
                  type="range"
                  min={1.5}
                  max={6.0}
                  step={0.5}
                  value={compressionRatio}
                  onChange={(e) => setCompressionRatio(Number(e.target.value))}
                  className="flex-1 h-1.5"
                />
              </div>
            </div>
          </div>

          {/* Computed Optical Performance & Downlink Cap Bar */}
          <div className="xl:col-span-6 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-3 gap-3 font-mono">
              <div className="p-3.5 rounded-lg bg-[#070c18] border border-slate-800">
                <div className="text-[11px] font-sans text-slate-400">Ground Sample Distance</div>
                <div className="text-2xl font-bold text-cyan-300 tabular-nums mt-1">
                  {opticalCalc.gsdMeters}
                  <span className="text-xs text-slate-400 ml-1">m/px</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">GSD = h · p / f</div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#070c18] border border-slate-800">
                <div className="text-[11px] font-sans text-slate-400">Cross-Track Swath</div>
                <div className="text-2xl font-bold text-white tabular-nums mt-1">
                  {opticalCalc.swathWidthKm}
                  <span className="text-xs text-slate-400 ml-1">km</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">{sensorWidthPx} px across</div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#070c18] border border-slate-800">
                <div className="text-[11px] font-sans text-slate-400">Daily Storage Volume</div>
                <div
                  className={`text-2xl font-bold tabular-nums mt-1 ${
                    opticalCalc.withinSBandCap ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {opticalCalc.dailyStorageMb}
                  <span className="text-xs text-slate-400 ml-1">MB</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  vs. 360 MB/d S-Band cap
                </div>
              </div>
            </div>

            <div className="h-[145px] w-full bg-[#070c18] border border-slate-800 rounded-lg p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={[
                    { name: 'Daily Capture (MB)', value: opticalCalc.dailyStorageMb },
                    { name: 'ISTRAC S-Band Cap', value: ISTRAC_SBAND_CAP_MB_DAY },
                  ]}
                  margin={{ top: 4, right: 24, left: 20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                  <XAxis type="number" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v} MB`} />
                  <YAxis type="category" dataKey="name" width={125} stroke="#64748b" tick={{ fontSize: 11, fill: '#cbd5e1' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1222',
                      borderColor: '#1e293b',
                      fontSize: '12px',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={22}>
                    <Cell fill={opticalCalc.withinSBandCap ? '#10b981' : '#f43f5e'} />
                    <Cell fill="#06b6d4" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
