import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { INDIAN_LAUNCH_PROFILES, buildConstraintMatrix } from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';
import type { AIOptimizationRecommendation, AIOptimizationResponse } from '../types/mission';

export const AIOptimizationModule: React.FC = () => {
  const {
    activeMission,
    orbitMetrics,
    powerAnalysis,
    adcsAnalysis,
    groundPasses,
    observationWindows,
    updateMission,
    setAntennaBand,
  } = useMission();

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AIOptimizationResponse | null>(null);
  const [appliedIds, setAppliedIds] = useState<Record<string, boolean>>({});

  const liveConstraints = useMemo(() => buildConstraintMatrix(activeMission), [activeMission]);

  const blrPasses = useMemo(
    () => groundPasses.filter((p) => p.stationCode === 'BLR'),
    [groundPasses]
  );

  const runAIAnalysis = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const totalDownlinkMb = groundPasses.reduce((s, p) => s + p.estimatedDownlinkMb, 0);
      const totalObsMb = observationWindows.reduce((s, w) => s + w.estimatedDataMb, 0);
      const blrWorstMarginDb =
        blrPasses.length > 0 ? Math.min(...blrPasses.map((p) => p.linkMarginDb)) : null;
      const blrMaxDopplerKhz =
        blrPasses.length > 0 ? Math.max(...blrPasses.map((p) => p.maxDopplerKhz)) : 0;

      const response = await fetch('/api/ai/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mission: {
            name: activeMission.name,
            designation: activeMission.designation,
            formFactor: activeMission.formFactor,
            launchProfile: INDIAN_LAUNCH_PROFILES[activeMission.orbit.launchProfile].name,
            objective: activeMission.objective,
            payloadType: activeMission.payloadType,
            durationMonths: activeMission.durationMonths,
            dataRequirementMbPerDay: activeMission.dataRequirementMbPerDay,
            orbit: activeMission.orbit,
            power: activeMission.power,
            adcs: activeMission.adcs,
            comms: activeMission.comms,
            enabledStations: activeMission.groundStations
              .filter((g) => g.enabled)
              .map((g) => g.code),
          },
          computed: {
            periodMinutes: Number(orbitMetrics.periodMinutes.toFixed(2)),
            eclipseFractionPct: Number((orbitMetrics.eclipseFraction * 100).toFixed(1)),
            busPowerMode: activeMission.power.busPowerMode,
            avgSolarGenerationW: powerAnalysis.avgSolarGenerationW,
            avgTotalConsumptionW: powerAnalysis.avgTotalConsumptionW,
            energyBalancePerOrbitWh: powerAnalysis.energyBalancePerOrbitWh,
            operationalMarginPct: powerAnalysis.operationalMarginPct,
            minOrbitSoCPct: powerAnalysis.minOrbitSoCPct,
            depthOfDischargePct: powerAnalysis.depthOfDischargePct,
            powerStatus: powerAnalysis.status,
            adcsPointingAccuracyArcsec: activeMission.adcs.pointingAccuracyArcsec,
            adcsPeakMomentumNms: adcsAnalysis.peakMomentumNms,
            adcsSaturationPct: adcsAnalysis.saturationPct,
            adcsSaturationRisk: adcsAnalysis.saturationRisk,
            adcsMagnetorquerEnabled: activeMission.adcs.magnetorquerEnabled,
            istracTotalPasses24h: groundPasses.length,
            blrPassCount24h: blrPasses.length,
            blrWorstLinkMarginDb: blrWorstMarginDb,
            blrMaxDopplerKhz,
            totalDownlinkMbDay: Number(totalDownlinkMb.toFixed(1)),
            observationWindows24h: observationWindows.length,
            estimatedCaptureMbDay: Number(totalObsMb.toFixed(1)),
          },
          constraints: liveConstraints,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || `URSC AI Copilot returned HTTP ${response.status}`);
      }
      setResult(payload as AIOptimizationResponse);
      setAppliedIds({});
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to contact the URSC Mission Systems Engineer Copilot.'
      );
    } finally {
      setLoading(false);
    }
  };

  const applyPatch = (rec: AIOptimizationRecommendation) => {
    const patch = rec.suggestedPatch;
    if (!patch) return;
    if (patch.band) {
      setAntennaBand(patch.band);
    }
    updateMission((prev) => ({
      ...prev,
      orbit: {
        ...prev.orbit,
        altitudeKm: patch.altitudeKm ?? prev.orbit.altitudeKm,
        inclinationDeg: patch.inclinationDeg ?? prev.orbit.inclinationDeg,
      },
      power: {
        ...prev.power,
        busPowerMode: patch.busPowerMode ?? prev.power.busPowerMode,
        payloadDutyCyclePct: patch.payloadDutyCyclePct ?? prev.power.payloadDutyCyclePct,
        commsDutyCyclePct: patch.commsDutyCyclePct ?? prev.power.commsDutyCyclePct,
        solarPeakGenerationW: patch.solarPeakGenerationW ?? prev.power.solarPeakGenerationW,
        batteryCapacityWh: patch.batteryCapacityWh ?? prev.power.batteryCapacityWh,
        commsTxPowerW: patch.transmitPowerW ?? prev.power.commsTxPowerW,
      },
      comms: {
        ...prev.comms,
        transmitPowerW: patch.transmitPowerW ?? prev.comms.transmitPowerW,
      },
      adcs: {
        ...prev.adcs,
        magnetorquerEnabled: patch.magnetorquerEnabled ?? prev.adcs.magnetorquerEnabled,
        slewDutyCyclePct: patch.slewDutyCyclePct ?? prev.adcs.slewDutyCyclePct,
      },
    }));
    setAppliedIds((prev) => ({ ...prev, [rec.id]: true }));
  };

  const exportMDRPdf = () => {
    if (!result?.mdrSpec) return;
    const mdr = result.mdrSpec;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 48;
    let y = 54;

    doc.setFillColor(12, 18, 32);
    doc.rect(0, 0, 595, 90, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text('MISSION DESIGN REVIEW (MDR) SPECIFICATION', margin, 40);
    doc.setFontSize(10);
    doc.setTextColor(103, 232, 249);
    doc.text(
      `${activeMission.name} (${activeMission.designation})  |  ${activeMission.formFactor}  |  Verdict: ${mdr.readinessVerdict}`,
      margin,
      62
    );
    y = 114;

    const writeSection = (title: string, body: string) => {
      if (y > 720) {
        doc.addPage();
        y = 54;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(14, 116, 144);
      doc.text(title, margin, y);
      y += 15;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(30, 41, 59);
      const lines = doc.splitTextToSize(body, 500);
      for (const l of lines) {
        if (y > 775) {
          doc.addPage();
          y = 54;
        }
        doc.text(l, margin, y);
        y += 13;
      }
      y += 10;
    };

    writeSection('1. Executive MDR Brief', `${mdr.reviewTitle}\n${mdr.executiveBrief}`);
    writeSection('2. EPS Power-Positive & Li-Ion DoD Assessment', mdr.epsPowerAssessment);
    writeSection('3. ADCS / LEOS Reaction-Wheel Momentum Assessment', mdr.adcsMomentumAssessment);
    writeSection('4. ISTRAC Bengaluru (BLR) RF Link Budget Assessment', mdr.bengaluruPassAssessment);
    writeSection(
      '5. Mandatory MDR Action Items',
      mdr.keyActionItems.map((it, i) => `${i + 1}. ${it}`).join('\n')
    );
    writeSection(
      '6. Trade-Off Recommendations',
      result.recommendations
        .map(
          (r) =>
            `[${r.severity.toUpperCase()} - ${r.category}] ${r.title}: ${r.recommendation} (Impact: ${r.estimatedImpact})`
        )
        .join('\n\n')
    );

    doc.save(`${activeMission.designation.toLowerCase()}-mdr-specification.pdf`);
  };

  const exportMDRMarkdown = () => {
    if (!result?.mdrSpec) return;
    const mdr = result.mdrSpec;
    const md = `# ${mdr.reviewTitle}
**Spacecraft:** ${activeMission.name} (${activeMission.designation}) — ${activeMission.formFactor}
**Launch Profile:** ${INDIAN_LAUNCH_PROFILES[activeMission.orbit.launchProfile].name} (${activeMission.orbit.altitudeKm} km, ${activeMission.orbit.inclinationDeg}°)
**MDR Readiness Verdict:** ${mdr.readinessVerdict}
**Generated:** ${new Date(result.generatedAt).toISOString()}

## Executive Brief
${mdr.executiveBrief}

## EPS Power-Positive & DoD Assessment
${mdr.epsPowerAssessment}

## ADCS & LEOS Reaction-Wheel Momentum Assessment
${mdr.adcsMomentumAssessment}

## ISTRAC Bengaluru (BLR) Link Budget Assessment
${mdr.bengaluruPassAssessment}

## Key MDR Action Items
${mdr.keyActionItems.map((it, i) => `${i + 1}. ${it}`).join('\n')}

## Systems Trade-Off Recommendations
${result.recommendations
  .map(
    (r) =>
      `### [${r.severity}] ${r.category}: ${r.title}\n- **Recommendation:** ${r.recommendation}\n- **Rationale:** ${r.explanation}\n- **Estimated Impact:** ${r.estimatedImpact}`
  )
  .join('\n\n')}
`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeMission.designation.toLowerCase()}-mdr-spec.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            URSC Mission Systems Engineer AI Copilot
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Audit power-positive margins, reaction-wheel saturation, and Bengaluru (BLR) S/X-Band link budgets with one-click trade-off patches and exportable MDR specs.
          </p>
        </div>

        <button
          type="button"
          onClick={runAIAnalysis}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          {loading ? 'Running URSC Systems Audit...' : 'Run URSC MDR Systems Audit'}
        </button>
      </div>

      {/* Live Engineering Constraint Matrix */}
      <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-white">
            URSC / ISTRAC Pre-MDR Constraint Matrix
          </h2>
          <span className="text-xs font-mono text-slate-400">
            Real-Time Deterministic Checks · {activeMission.designation}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {liveConstraints.map((item) => (
            <div
              key={item.constraint}
              className="p-4 rounded-lg bg-[#090e1a] border border-slate-800 flex items-start justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="text-sm font-medium text-slate-200">{item.constraint}</div>
                <div className="text-xs text-slate-400">{item.detail}</div>
              </div>
              <span
                className={`text-xs font-mono shrink-0 ${
                  item.status === 'Pass'
                    ? 'text-emerald-400'
                    : item.status === 'Warning'
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {item.status === 'Pass' ? '● Pass' : item.status === 'Warning' ? '▲ Warning' : '✖ Fail'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-950/40 border border-rose-500/40 rounded-xl p-4 flex items-start gap-3 text-sm text-rose-200">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
          <div>
            <div className="font-medium">URSC AI Copilot Request Failed</div>
            <p className="text-xs text-rose-300/90 mt-1">{errorMsg}</p>
          </div>
        </div>
      )}

      {!result && !loading && (
        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-8 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-cyan-400 mx-auto" />
          <h3 className="text-lg font-display font-semibold text-white">
            Ready to Audit {activeMission.name} ({activeMission.formFactor})
          </h3>
          <p className="text-sm text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Click &ldquo;Run URSC MDR Systems Audit&rdquo; to evaluate GaAs EPS margins, detect reaction-wheel saturation or negative Eb/N0 link budgets during Bengaluru (BLR) passes, and compile an exportable Mission Design Review (MDR) specification.
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-6">
          {/* Executive Summary + Exportable MDR Spec Card */}
          {result.mdrSpec && (
            <div className="bg-[#0c1220] border border-cyan-500/35 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <div className="text-xs font-mono text-cyan-400">
                    Mission Design Review (MDR) Specification · Verdict: {result.mdrSpec.readinessVerdict}
                  </div>
                  <h2 className="text-xl font-display font-bold text-white mt-1">
                    {result.mdrSpec.reviewTitle}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={exportMDRPdf}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export MDR PDF
                  </button>
                  <button
                    type="button"
                    onClick={exportMDRMarkdown}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-cyan-200 bg-cyan-500/15 border border-cyan-500/40 hover:bg-cyan-500/25 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Export MDR Markdown
                  </button>
                </div>
              </div>

              <p className="text-sm text-slate-200 leading-relaxed">{result.mdrSpec.executiveBrief}</p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-lg bg-[#090e1a] border border-slate-800 space-y-1.5">
                  <div className="font-mono text-cyan-400">EPS Power & DoD Audit</div>
                  <p className="text-slate-300 leading-relaxed">{result.mdrSpec.epsPowerAssessment}</p>
                </div>
                <div className="p-4 rounded-lg bg-[#090e1a] border border-slate-800 space-y-1.5">
                  <div className="font-mono text-purple-400">ADCS / LEOS Momentum Audit</div>
                  <p className="text-slate-300 leading-relaxed">{result.mdrSpec.adcsMomentumAssessment}</p>
                </div>
                <div className="p-4 rounded-lg bg-[#090e1a] border border-slate-800 space-y-1.5">
                  <div className="font-mono text-emerald-400">Bengaluru (BLR) Pass Link Audit</div>
                  <p className="text-slate-300 leading-relaxed">{result.mdrSpec.bengaluruPassAssessment}</p>
                </div>
              </div>

              {result.mdrSpec.keyActionItems.length > 0 && (
                <div className="pt-3 border-t border-slate-800/80 space-y-2">
                  <div className="text-xs font-medium text-slate-300">Priority MDR Action Items</div>
                  <ul className="space-y-1 text-xs text-slate-300 list-disc pl-5">
                    {result.mdrSpec.keyActionItems.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Actionable Trade-Off Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {result.recommendations.map((rec) => {
              const applied = appliedIds[rec.id];
              return (
                <div
                  key={rec.id}
                  className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-cyan-400">{rec.category}</span>
                      <span
                        className={
                          rec.severity === 'Critical'
                            ? 'text-rose-400'
                            : rec.severity === 'Recommended'
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                        }
                      >
                        {rec.severity === 'Critical' ? (
                          <span className="inline-flex items-center gap-1">
                            <ShieldAlert className="w-3.5 h-3.5" /> Critical
                          </span>
                        ) : (
                          rec.severity
                        )}
                      </span>
                    </div>

                    <h3 className="text-base font-display font-semibold text-white">{rec.title}</h3>
                    <p className="text-sm text-slate-200 leading-relaxed">{rec.recommendation}</p>
                    <p className="text-xs text-slate-400 leading-relaxed">{rec.explanation}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-mono text-blue-300">
                      Impact: {rec.estimatedImpact}
                    </div>

                    {rec.suggestedPatch && (
                      <button
                        type="button"
                        onClick={() => applyPatch(rec)}
                        disabled={applied}
                        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                          applied
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/25'
                        }`}
                      >
                        {applied ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Applied
                          </>
                        ) : (
                          <>
                            <Wrench className="w-3.5 h-3.5" /> {rec.suggestedPatch.label}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
