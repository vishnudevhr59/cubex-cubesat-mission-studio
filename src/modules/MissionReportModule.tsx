import React from 'react';
import { Code2, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { jsPDF } from 'jspdf';
import {
  CUBESAT_COMPONENTS,
  FORM_FACTOR_SPECS,
  INDIAN_LAUNCH_PROFILES,
  buildCCSDSPacket,
  buildConstraintMatrix,
  generatePythonComputationScript,
} from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';

export const MissionReportModule: React.FC = () => {
  const {
    activeMission,
    orbitMetrics,
    powerAnalysis,
    adcsAnalysis,
    groundPasses,
    observationWindows,
  } = useMission();

  const ffSpec = FORM_FACTOR_SPECS[activeMission.formFactor];
  const launchProf = INDIAN_LAUNCH_PROFILES[activeMission.orbit.launchProfile];
  const constraints = buildConstraintMatrix(activeMission);
  const ccsdsSample = buildCCSDSPacket(
    activeMission,
    activeMission.adcs.ccsdsApidHex,
    1001,
    powerAnalysis,
    adcsAnalysis
  );
  const totalDownlinkMb = groundPasses.reduce((s, p) => s + p.estimatedDownlinkMb, 0);
  const totalObsMb = observationWindows.reduce((s, w) => s + w.estimatedDataMb, 0);
  const blrPasses = groundPasses.filter((p) => p.stationCode === 'BLR');
  const blrWorstMargin =
    blrPasses.length > 0 ? Math.min(...blrPasses.map((p) => p.linkMarginDb)) : null;

  const exportPDF = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 48;
    let y = 54;

    const addHeading = (title: string) => {
      if (y > 740) {
        doc.addPage();
        y = 54;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(14, 116, 144);
      doc.text(title, margin, y);
      y += 16;
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
    };

    const addLines = (lines: string[]) => {
      for (const line of lines) {
        const wrapped = doc.splitTextToSize(line, 500);
        for (const wLine of wrapped) {
          if (y > 775) {
            doc.addPage();
            y = 54;
          }
          doc.text(wLine, margin, y);
          y += 13;
        }
      }
      y += 8;
    };

    doc.setFillColor(12, 18, 32);
    doc.rect(0, 0, 595, 92, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16.5);
    doc.setTextColor(255, 255, 255);
    doc.text('CUBEX MISSION STUDIO — URSC / ISTRAC MDR DOSSIER', margin, 42);
    doc.setFontSize(9.5);
    doc.setTextColor(103, 232, 249);
    doc.text(
      `${activeMission.name} (${activeMission.designation})  |  ${activeMission.formFactor} Bus  |  ${launchProf.name}`,
      margin,
      64
    );
    y = 116;

    addHeading('1. Mission Objectives, Bus & Launch Profile');
    addLines([
      `Primary Objective: ${activeMission.objective} | Payload: ${activeMission.payloadType}`,
      `Summary: ${activeMission.objectiveSummary}`,
      `Bus Architecture: ${activeMission.formFactor} (${ffSpec.dimensionsCm}, Max Mass <= ${ffSpec.maxMassKg} kg)`,
      `Launch Profile: ${launchProf.name} (${launchProf.vehicle}) — ${activeMission.orbit.altitudeKm} km @ ${activeMission.orbit.inclinationDeg}°`,
      `Orbital Period: ${orbitMetrics.periodMinutes.toFixed(2)} min | Velocity: ${orbitMetrics.velocityKmS.toFixed(3)} km/s | Sunlit ${orbitMetrics.sunlitMinutes.toFixed(1)}m / Eclipse ${orbitMetrics.eclipseMinutes.toFixed(1)}m`,
    ]);

    addHeading('2. GaAs Triple-Junction EPS & Bus Power Modes');
    addLines([
      `Active Bus Power Mode: ${activeMission.power.busPowerMode} | GaAs Area: ${activeMission.power.solarCellAreaM2} m² @ ${activeMission.power.solarCellEfficiencyPct}%`,
      `Orbit-Average Solar Gen: ${powerAnalysis.avgSolarGenerationW} W (${powerAnalysis.energyGeneratedPerOrbitWh} Wh/orbit)`,
      `Orbit-Average Bus Load: ${powerAnalysis.avgTotalConsumptionW} W (${powerAnalysis.energyConsumedPerOrbitWh} Wh/orbit)`,
      `Operational Margin: ${powerAnalysis.operationalMarginPct}% (${powerAnalysis.status}) | Max Li-Ion DoD: ${powerAnalysis.depthOfDischargePct}% (Min SoC ${powerAnalysis.minOrbitSoCPct}%)`,
      ...powerAnalysis.modeComparisons.map(
        (m) => `• Mode [${m.mode}]: Load ${m.totalLoadW} W, Net ${m.netBalanceWh >= 0 ? '+' : ''}${m.netBalanceWh} Wh/orbit, Margin ${m.marginPct}%, Eclipse DoD ${m.estimatedDoDPct}%`
      ),
    ]);

    addHeading('3. ADCS, LEOS Attitude Sensors & CCSDS Telemetry Framing');
    addLines([
      `Sensors: ${activeMission.adcs.starTrackerModel} + ${activeMission.adcs.sunSensorModel}`,
      `3-Axis Pointing Accuracy: ${activeMission.adcs.pointingAccuracyArcsec} arcsec (3σ) | Jitter: ±${activeMission.adcs.jitterArcsecPerSec} arcsec/s`,
      `Reaction Wheel Capacity: ${(activeMission.adcs.reactionWheelMaxNms * 1000).toFixed(0)} mNms | 6-Orbit Peak: ${(adcsAnalysis.peakMomentumNms * 1000).toFixed(1)} mNms (${adcsAnalysis.saturationPct}% — ${adcsAnalysis.saturationRisk})`,
      `Magnetorquer Unloading: ${activeMission.adcs.magnetorquerEnabled ? 'Enabled' : 'Disabled'} (${activeMission.adcs.magnetorquerDipoleAm2} A·m², B-Dot Detumble ${adcsAnalysis.detumbleTimeMinutes} min)`,
      `CCSDS 133.0-B-2 Frame Sample: APID ${ccsdsSample.apidHex}, Seq #${ccsdsSample.sequenceCount}, CRC-16 ${ccsdsSample.crc16Hex} | Hex: ${ccsdsSample.hexDump}`,
    ]);

    addHeading('4. ISTRAC Ground Segment & RF Link Budget');
    addLines([
      `RF Architecture: ${activeMission.comms.band} (${activeMission.comms.frequencyMhz} MHz, ${activeMission.comms.downlinkRateKbps} kbps, TX ${activeMission.comms.transmitPowerW} W, Gain ${activeMission.comms.satAntennaGainDbi} dBi)`,
      `Active ISTRAC Stations: ${activeMission.groundStations.filter((g) => g.enabled).map((g) => g.name).join(', ')}`,
      `24h Contact Windows: ${groundPasses.length} passes (${blrPasses.length} BLR passes) | Daily Downlink Capacity: ${totalDownlinkMb.toFixed(1)} MB/day`,
      `Bengaluru (BLR) Worst-Case Eb/N0 Margin: ${blrWorstMargin !== null ? `${blrWorstMargin >= 0 ? '+' : ''}${blrWorstMargin.toFixed(1)} dB` : 'No BLR passes'}`,
      `24h Observation Windows: ${observationWindows.length} target captures (~${totalObsMb.toFixed(1)} MB/day)`,
    ]);

    addHeading('5. Subsystem Architecture, Constraints & Engineering Limitations');
    addLines([
      ...CUBESAT_COMPONENTS.map((c) => `• ${c.name}: ${c.typicalPowerW} — ${c.functionSummary}`),
      ...constraints.map((c) => `[${c.status.toUpperCase()}] ${c.constraint}: ${c.detail}`),
      `Engineering Limitations: All calculations, link margins, Doppler shifts, and ADCS profiles are educational simulation models using spherical-Earth circular LEO approximations and do not substitute for flight qualification or live ISTRAC telemetry.`,
    ]);

    doc.save(`${activeMission.designation.toLowerCase()}-ursc-mdr-report.pdf`);
  };

  const exportCSV = () => {
    const rows: string[][] = [
      ['Section', 'Parameter', 'Value', 'Unit / Notes'],
      ['Mission', 'Name', activeMission.name, activeMission.designation],
      ['Mission', 'Bus Form Factor', activeMission.formFactor, ffSpec.dimensionsCm],
      ['Orbit', 'Launch Profile', launchProf.name, launchProf.vehicle],
      ['Orbit', 'Altitude / Inclination', `${activeMission.orbit.altitudeKm} km`, `${activeMission.orbit.inclinationDeg} deg`],
      ['EPS', 'Bus Power Mode', activeMission.power.busPowerMode, `${powerAnalysis.status}`],
      ['EPS', 'GaAs Generation', String(powerAnalysis.avgSolarGenerationW), 'W avg'],
      ['EPS', 'Bus Consumption', String(powerAnalysis.avgTotalConsumptionW), 'W avg'],
      ['EPS', 'Operational Margin / Max DoD', `${powerAnalysis.operationalMarginPct}%`, `DoD ${powerAnalysis.depthOfDischargePct}%`],
      ['ADCS', 'LEOS Pointing Accuracy', String(activeMission.adcs.pointingAccuracyArcsec), 'arcsec (3-sigma)'],
      ['ADCS', 'Peak RW Saturation', `${adcsAnalysis.saturationPct}%`, `${adcsAnalysis.saturationRisk}`],
      ['CCSDS', 'Telemetry Header', ccsdsSample.apidHex, `CRC-16 ${ccsdsSample.crc16Hex}`],
      ['ISTRAC', 'RF Band / Rate', activeMission.comms.band, `${activeMission.comms.downlinkRateKbps} kbps`],
      ['ISTRAC', 'BLR Worst Link Margin', blrWorstMargin !== null ? `${blrWorstMargin} dB` : 'N/A', `${blrPasses.length} BLR passes/24h`],
      [],
      ['Station', 'AOS (min)', 'Duration (min)', 'Max El (deg)', 'Az (deg)', 'Max Doppler (kHz)', 'Eb/N0 (dB)', 'Link Margin (dB)', 'Est. MB'],
      ...groundPasses.map((p) => [
        p.stationCode,
        p.aosMinute.toFixed(1),
        p.durationMinutes.toFixed(1),
        p.maxElevationDeg.toFixed(1),
        p.azimuthAtMaxElDeg.toFixed(0),
        p.maxDopplerKhz.toFixed(1),
        p.peakEbN0Db.toFixed(1),
        p.linkMarginDb.toFixed(1),
        p.estimatedDownlinkMb.toFixed(1),
      ]),
    ];

    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeMission.designation.toLowerCase()}-ursc-mission-data.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPython = () => {
    const code = generatePythonComputationScript(activeMission);
    const blob = new Blob([code], { type: 'text/x-python;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeMission.designation.toLowerCase()}_ursc_model.py`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            Mission Design Review (MDR) Report Generator
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Export complete URSC / ISTRAC engineering dossiers including GaAs EPS budgets, ADCS/LEOS momentum specs, CCSDS frames, and Bengaluru RF link budgets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportPDF}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download MDR PDF
          </button>
          <button
            type="button"
            onClick={exportCSV}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-cyan-200 bg-cyan-500/15 border border-cyan-500/40 hover:bg-cyan-500/25 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export CSV Telemetry
          </button>
          <button
            type="button"
            onClick={exportPython}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-purple-200 bg-purple-500/15 border border-purple-500/40 hover:bg-purple-500/25 rounded-lg transition-colors whitespace-nowrap"
          >
            <Code2 className="w-4 h-4" />
            Export Python Model
          </button>
        </div>
      </div>

      <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-6 lg:p-8 space-y-6 max-w-5xl">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-800">
          <div>
            <div className="text-xs font-mono text-cyan-400 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" /> ISRO URSC / ISTRAC Aligned Mission Design Review Dossier
            </div>
            <h2 className="text-2xl font-display font-bold text-white mt-1">
              {activeMission.name} ({activeMission.designation})
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {activeMission.formFactor} Bus · {launchProf.name} · {activeMission.objective} · {new Date().toLocaleDateString()}
            </p>
          </div>
          <div className="text-right text-xs font-mono text-slate-400">
            <div>EPS: {powerAnalysis.status} · ADCS: {adcsAnalysis.saturationRisk}</div>
            <div>Educational Engineering Simulation</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <section className="space-y-2">
            <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
              01. Launch Profile & Orbit Geometry
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono text-slate-300">
              <div>Vehicle: {launchProf.id.toUpperCase()}</div>
              <div>Altitude: {activeMission.orbit.altitudeKm} km</div>
              <div>Inclination: {activeMission.orbit.inclinationDeg}°</div>
              <div>Period: {orbitMetrics.periodMinutes.toFixed(2)} min</div>
              <div>Sunlit: {orbitMetrics.sunlitMinutes.toFixed(1)} min</div>
              <div>Eclipse: {orbitMetrics.eclipseMinutes.toFixed(1)} min</div>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
              02. GaAs EPS & Power Mode Summary
            </h3>
            <div className="text-xs font-mono text-slate-300 space-y-1">
              <div>Bus Mode: {activeMission.power.busPowerMode}</div>
              <div>GaAs Gen: {powerAnalysis.avgSolarGenerationW} W avg ({powerAnalysis.energyGeneratedPerOrbitWh} Wh/orb)</div>
              <div>Margin: {powerAnalysis.operationalMarginPct}% | Max DoD: {powerAnalysis.depthOfDischargePct}%</div>
              <div>Min 6-Orbit SoC: {powerAnalysis.minOrbitSoCPct}%</div>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
              03. ADCS, LEOS Sensors & CCSDS Framing
            </h3>
            <div className="text-xs font-mono text-slate-300 space-y-1">
              <div>Star Tracker: {activeMission.adcs.starTrackerModel}</div>
              <div>Pointing: {activeMission.adcs.pointingAccuracyArcsec} arcsec (3σ)</div>
              <div>Peak RW Saturation: {adcsAnalysis.saturationPct}% ({adcsAnalysis.saturationRisk})</div>
              <div>CCSDS APID {ccsdsSample.apidHex} · CRC-16 {ccsdsSample.crc16Hex}</div>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
              04. ISTRAC Network & Bengaluru Link Budget
            </h3>
            <div className="text-xs font-mono text-slate-300 space-y-1">
              <div>RF Band: {activeMission.comms.band} @ {activeMission.comms.frequencyMhz} MHz</div>
              <div>ISTRAC Passes: {groundPasses.length}/24h ({blrPasses.length} BLR HQ)</div>
              <div>BLR Worst Margin: {blrWorstMargin !== null ? `${blrWorstMargin >= 0 ? '+' : ''}${blrWorstMargin.toFixed(1)} dB` : 'N/A'}</div>
              <div>Capacity: {totalDownlinkMb.toFixed(1)} MB/day vs. {totalObsMb.toFixed(1)} MB/day</div>
            </div>
          </section>
        </div>

        <section className="pt-4 border-t border-slate-800 space-y-2">
          <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
            05. Engineering Limitations & Educational Disclaimer
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            All orbital elements, ISTRAC station access windows, Doppler shifts, Eb/N0 link margins, GaAs solar profiles, and ADCS momentum budgets are simplified educational engineering models. Prior to hardware fabrication or flight readiness review, validate with full SGP4/J2 propagation, RF rain-fade link analysis, and thermal-vacuum qualification.
          </p>
        </section>
      </div>
    </div>
  );
};
