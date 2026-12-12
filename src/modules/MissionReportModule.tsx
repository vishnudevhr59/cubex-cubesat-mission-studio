import React from 'react';
import { Code2, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { jsPDF } from 'jspdf';
import {
  CUBESAT_COMPONENTS,
  FORM_FACTOR_SPECS,
  buildConstraintMatrix,
  generatePythonComputationScript,
} from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';

export const MissionReportModule: React.FC = () => {
  const { activeMission, orbitMetrics, powerAnalysis, groundPasses, observationWindows } =
    useMission();

  const ffSpec = FORM_FACTOR_SPECS[activeMission.formFactor];
  const constraints = buildConstraintMatrix(activeMission);
  const totalDownlinkMb = groundPasses.reduce((s, p) => s + p.estimatedDownlinkMb, 0);
  const totalObsMb = observationWindows.reduce((s, w) => s + w.estimatedDataMb, 0);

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

    // Cover Banner
    doc.setFillColor(12, 18, 32);
    doc.rect(0, 0, 595, 92, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(255, 255, 255);
    doc.text('CUBEX MISSION STUDIO — ENGINEERING REPORT', margin, 42);
    doc.setFontSize(10);
    doc.setTextColor(103, 232, 249);
    doc.text(
      `${activeMission.name} (${activeMission.designation})  |  ${activeMission.formFactor} CubeSat  |  ${new Date().toLocaleDateString()}`,
      margin,
      64
    );
    y = 116;

    addHeading('1. Mission Objectives & Scope');
    addLines([
      `Primary Objective: ${activeMission.objective}`,
      `Summary: ${activeMission.objectiveSummary}`,
      `Observation Targets: ${activeMission.observationTargetSummary}`,
      `Payload Instrument: ${activeMission.payloadType} | Planned Duration: ${activeMission.durationMonths} months`,
      `Daily Data Requirement: ${activeMission.dataRequirementMbPerDay} MB/day`,
    ]);

    addHeading('2. CubeSat Configuration & Subsystem Summary');
    addLines([
      `Form Factor: ${activeMission.formFactor} (${ffSpec.dimensionsCm}, Max Mass <= ${ffSpec.maxMassKg} kg)`,
      ...CUBESAT_COMPONENTS.map(
        (c) => `• ${c.name} [${c.subsystem}]: ${c.typicalPowerW} — ${c.functionSummary}`
      ),
    ]);

    addHeading('3. Orbital Mechanics & Assumptions (Simplified LEO Model)');
    addLines([
      `Altitude: ${activeMission.orbit.altitudeKm} km circular | Inclination: ${activeMission.orbit.inclinationDeg}° | RAAN: ${activeMission.orbit.raanDeg}°`,
      `Orbital Period: ${orbitMetrics.periodMinutes.toFixed(2)} min (${orbitMetrics.orbitsPerDay.toFixed(2)} orbits/day) | Velocity: ${orbitMetrics.velocityKmS.toFixed(3)} km/s`,
      `Sunlit Arc: ${orbitMetrics.sunlitMinutes.toFixed(1)} min | Eclipse Arc: ${orbitMetrics.eclipseMinutes.toFixed(1)} min (${(orbitMetrics.eclipseFraction * 100).toFixed(1)}%)`,
      `Assumption: Circular two-body Keplerian motion around spherical Earth (R=6,371 km); J2 precession and atmospheric drag omitted.`,
    ]);

    addHeading('4. Electrical Power Budget Calculations');
    addLines([
      `Peak Solar Output: ${activeMission.power.solarPeakGenerationW} W (Eff. Factor ${Math.round(activeMission.power.solarEfficiencyFactor * 100)}%) | Battery Pack: ${activeMission.power.batteryCapacityWh} Wh`,
      `Orbit-Average Solar Generation: ${powerAnalysis.avgSolarGenerationW} W (${powerAnalysis.energyGeneratedPerOrbitWh} Wh/orbit)`,
      `Orbit-Average Power Consumption: ${powerAnalysis.avgTotalConsumptionW} W (${powerAnalysis.energyConsumedPerOrbitWh} Wh/orbit)`,
      `Net Orbit Energy Balance: ${powerAnalysis.energyBalancePerOrbitWh >= 0 ? '+' : ''}${powerAnalysis.energyBalancePerOrbitWh} Wh/orbit | Operational Margin: ${powerAnalysis.operationalMarginPct}% (${powerAnalysis.status})`,
      `6-Orbit Minimum Battery SoC: ${powerAnalysis.minOrbitSoCPct}% (Safe Floor: ${activeMission.power.minSafeSoC}%, Max DoD: ${powerAnalysis.depthOfDischargePct}%)`,
      ...powerAnalysis.subsystemBreakdown.map(
        (s) => `• ${s.name}: ${s.avgPowerW} W avg (${s.energyPerOrbitWh} Wh/orbit, ${s.sharePct}%)`
      ),
    ]);

    addHeading('5. Observation & Ground Communication Plan');
    addLines([
      `Active Observation Targets: ${activeMission.targets.filter((t) => t.enabled).map((t) => t.name).join(', ') || 'None'}`,
      `24h Predicted Observation Windows: ${observationWindows.length} windows (~${totalObsMb.toFixed(1)} MB/day capture estimate)`,
      `RF Architecture: ${activeMission.comms.band} (${activeMission.comms.frequencyMhz} MHz, ${activeMission.comms.downlinkRateKbps} kbps, ${activeMission.comms.antennaType})`,
      `Active Ground Stations: ${activeMission.groundStations.filter((g) => g.enabled).map((g) => g.name).join(', ') || 'None'}`,
      `24h Contact Windows: ${groundPasses.length} passes | Estimated Daily Downlink Capacity: ${totalDownlinkMb.toFixed(1)} MB/day`,
    ]);

    addHeading('6. Constraint Check, Engineering Limitations & Conclusion');
    addLines([
      ...constraints.map((c) => `[${c.status.toUpperCase()}] ${c.constraint}: ${c.detail}`),
      `Engineering Limitations: All results in this report are educational simulation estimates generated from simplified analytical models. They do not represent flight-qualified hardware testing, thermal-vacuum verification, or live NORAD TLE orbital tracking.`,
      `Conclusion: ${activeMission.name} demonstrates a ${powerAnalysis.status.toLowerCase()} electrical power profile (${powerAnalysis.operationalMarginPct}% margin) with ${groundPasses.length} predicted daily contact windows across the configured ground station network.`,
    ]);

    doc.save(`${activeMission.designation.toLowerCase()}-mission-report.pdf`);
  };

  const exportCSV = () => {
    const rows: string[][] = [
      ['Section', 'Parameter', 'Value', 'Unit / Notes'],
      ['Mission', 'Name', activeMission.name, activeMission.designation],
      ['Mission', 'Objective', activeMission.objective, activeMission.payloadType],
      ['Spacecraft', 'Form Factor', activeMission.formFactor, ffSpec.dimensionsCm],
      ['Orbit', 'Altitude', String(activeMission.orbit.altitudeKm), 'km (Circular LEO)'],
      ['Orbit', 'Inclination', String(activeMission.orbit.inclinationDeg), 'deg'],
      ['Orbit', 'Orbital Period', orbitMetrics.periodMinutes.toFixed(2), 'min'],
      ['Orbit', 'Velocity', orbitMetrics.velocityKmS.toFixed(3), 'km/s'],
      ['Power', 'Orbit-Avg Generation', String(powerAnalysis.avgSolarGenerationW), 'W'],
      ['Power', 'Orbit-Avg Consumption', String(powerAnalysis.avgTotalConsumptionW), 'W'],
      ['Power', 'Net Energy Balance', String(powerAnalysis.energyBalancePerOrbitWh), 'Wh/orbit'],
      ['Power', 'Operational Margin', String(powerAnalysis.operationalMarginPct), '%'],
      ['Power', 'Min 6-Orbit Battery SoC', String(powerAnalysis.minOrbitSoCPct), '%'],
      ['Comms', 'RF Band', activeMission.comms.band, `${activeMission.comms.downlinkRateKbps} kbps`],
      ['Comms', '24h Passes', String(groundPasses.length), `${totalDownlinkMb.toFixed(1)} MB/day capacity`],
      ['Payload', '24h Observation Windows', String(observationWindows.length), `${totalObsMb.toFixed(1)} MB/day est`],
      [],
      ['6-Orbit Timeline (min)', 'Phase', 'Solar Gen (W)', 'Load (W)', 'Battery SoC (%)'],
      ...powerAnalysis.orbitTimeline.map((pt) => [
        String(pt.minute),
        pt.phase,
        String(pt.generationW),
        String(pt.consumptionW),
        String(pt.socPct),
      ]),
    ];

    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeMission.designation.toLowerCase()}-mission-data.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPython = () => {
    const code = generatePythonComputationScript(activeMission);
    const blob = new Blob([code], { type: 'text/x-python;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeMission.designation.toLowerCase()}_budget.py`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            Mission Report Generator
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Compile a complete aerospace systems engineering dossier with downloadable PDF, CSV dataset, and Python computation script exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportPDF}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download PDF Report
          </button>
          <button
            type="button"
            onClick={exportCSV}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-cyan-200 bg-cyan-500/15 border border-cyan-500/40 hover:bg-cyan-500/25 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export CSV Data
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

      {/* Report Preview Document */}
      <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-6 lg:p-8 space-y-6 max-w-5xl">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-800">
          <div>
            <div className="text-xs font-mono text-cyan-400 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" /> Engineering Design Review Dossier
            </div>
            <h2 className="text-2xl font-display font-bold text-white mt-1">
              {activeMission.name} ({activeMission.designation})
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {activeMission.formFactor} CubeSat · {activeMission.objective} · Prepared {new Date().toLocaleDateString()}
            </p>
          </div>
          <div className="text-right text-xs font-mono text-slate-400">
            <div>Status: {powerAnalysis.status}</div>
            <div>Educational Simulation Export</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <section className="space-y-2">
            <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
              01. Mission Objectives & Payload
            </h3>
            <p className="text-slate-300 leading-relaxed">{activeMission.objectiveSummary}</p>
            <div className="text-xs text-slate-400 space-y-1 font-mono">
              <div>Payload: {activeMission.payloadType}</div>
              <div>Targets: {activeMission.observationTargetSummary}</div>
              <div>Planned Duration: {activeMission.durationMonths} months</div>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
              02. Orbital Mechanics & Assumptions
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono text-slate-300">
              <div>Altitude: {activeMission.orbit.altitudeKm} km</div>
              <div>Inclination: {activeMission.orbit.inclinationDeg}°</div>
              <div>Period: {orbitMetrics.periodMinutes.toFixed(2)} min</div>
              <div>Velocity: {orbitMetrics.velocityKmS.toFixed(2)} km/s</div>
              <div>Sunlit: {orbitMetrics.sunlitMinutes.toFixed(1)} min</div>
              <div>Eclipse: {orbitMetrics.eclipseMinutes.toFixed(1)} min</div>
            </div>
            <p className="text-xs text-slate-400">
              Circular Keplerian two-body LEO model; spherical Earth, constant sidereal rotation, atmospheric drag and J2 perturbations omitted.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
              03. Power Budget Summary
            </h3>
            <div className="text-xs font-mono text-slate-300 space-y-1">
              <div>Orbit-Avg Generation: {powerAnalysis.avgSolarGenerationW} W ({powerAnalysis.energyGeneratedPerOrbitWh} Wh/orbit)</div>
              <div>Orbit-Avg Consumption: {powerAnalysis.avgTotalConsumptionW} W ({powerAnalysis.energyConsumedPerOrbitWh} Wh/orbit)</div>
              <div>Operational Margin: {powerAnalysis.operationalMarginPct}% ({powerAnalysis.status})</div>
              <div>6-Orbit Min Battery SoC: {powerAnalysis.minOrbitSoCPct}% (Floor {activeMission.power.minSafeSoC}%)</div>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
              04. Observation & Ground Comms Plan
            </h3>
            <div className="text-xs font-mono text-slate-300 space-y-1">
              <div>Observation Windows: {observationWindows.length}/day (~{totalObsMb.toFixed(1)} MB/day)</div>
              <div>RF Architecture: {activeMission.comms.band} @ {activeMission.comms.downlinkRateKbps} kbps</div>
              <div>Ground Passes: {groundPasses.length}/day (~{totalDownlinkMb.toFixed(1)} MB/day capacity)</div>
              <div>Active Stations: {activeMission.groundStations.filter((g) => g.enabled).length}</div>
            </div>
          </section>
        </div>

        <section className="pt-4 border-t border-slate-800 space-y-2">
          <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
            05. Engineering Limitations & Conclusion
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            All orbital tracks, visibility windows, power profiles, and spacecraft health metrics in this dossier are educational estimates derived from first-principles analytical models. Prior to hardware fabrication or flight readiness review, teams must validate link budgets with RF propagation tools, perform SGP4 propagation with real TLE ephemerides, and execute thermal-vacuum / solar-simulator qualification tests.
          </p>
        </section>
      </div>
    </div>
  );
};
