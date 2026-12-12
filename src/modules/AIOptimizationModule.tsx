import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { buildConstraintMatrix } from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';
import type { AIOptimizationRecommendation, AIOptimizationResponse } from '../types/mission';

export const AIOptimizationModule: React.FC = () => {
  const {
    activeMission,
    orbitMetrics,
    powerAnalysis,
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

  const runAIAnalysis = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const totalDownlinkMb = groundPasses.reduce((s, p) => s + p.estimatedDownlinkMb, 0);
      const totalObsMb = observationWindows.reduce((s, w) => s + w.estimatedDataMb, 0);

      const response = await fetch('/api/ai/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mission: {
            name: activeMission.name,
            designation: activeMission.designation,
            formFactor: activeMission.formFactor,
            objective: activeMission.objective,
            payloadType: activeMission.payloadType,
            durationMonths: activeMission.durationMonths,
            dataRequirementMbPerDay: activeMission.dataRequirementMbPerDay,
            orbit: activeMission.orbit,
            power: activeMission.power,
            comms: activeMission.comms,
            enabledTargetCount: activeMission.targets.filter((t) => t.enabled).length,
            enabledStationCount: activeMission.groundStations.filter((g) => g.enabled).length,
          },
          computed: {
            periodMinutes: Number(orbitMetrics.periodMinutes.toFixed(2)),
            eclipseFractionPct: Number((orbitMetrics.eclipseFraction * 100).toFixed(1)),
            avgSolarGenerationW: powerAnalysis.avgSolarGenerationW,
            avgTotalConsumptionW: powerAnalysis.avgTotalConsumptionW,
            energyBalancePerOrbitWh: powerAnalysis.energyBalancePerOrbitWh,
            operationalMarginPct: powerAnalysis.operationalMarginPct,
            minOrbitSoCPct: powerAnalysis.minOrbitSoCPct,
            powerStatus: powerAnalysis.status,
            passCount24h: groundPasses.length,
            totalDownlinkMbDay: Number(totalDownlinkMb.toFixed(1)),
            observationWindows24h: observationWindows.length,
            estimatedCaptureMbDay: Number(totalObsMb.toFixed(1)),
          },
          constraints: liveConstraints,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || `Optimization service returned HTTP ${response.status}`);
      }
      setResult(payload as AIOptimizationResponse);
      setAppliedIds({});
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to contact the AI Mission Optimization endpoint.'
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
        payloadDutyCyclePct: patch.payloadDutyCyclePct ?? prev.power.payloadDutyCyclePct,
        commsDutyCyclePct: patch.commsDutyCyclePct ?? prev.power.commsDutyCyclePct,
        solarPeakGenerationW: patch.solarPeakGenerationW ?? prev.power.solarPeakGenerationW,
        batteryCapacityWh: patch.batteryCapacityWh ?? prev.power.batteryCapacityWh,
      },
    }));
    setAppliedIds((prev) => ({ ...prev, [rec.id]: true }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            AI Mission Optimization & Trade-Off Analysis
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Evaluate your current power margin, observation duty cycles, orbital altitude, and RF downlink throughput with AI-assisted systems engineering recommendations.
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
          {loading ? 'Analyzing Mission Architecture...' : 'Run AI Mission Optimization'}
        </button>
      </div>

      {/* Live Engineering Constraint Matrix (Always Visible) */}
      <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-white">
            Live Mission Constraint Verification Matrix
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
            <div className="font-medium">AI Optimization Request Failed</div>
            <p className="text-xs text-rose-300/90 mt-1">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* AI Results Section */}
      {!result && !loading && (
        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-8 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-cyan-400 mx-auto" />
          <h3 className="text-lg font-display font-semibold text-white">
            Ready to Audit {activeMission.name}
          </h3>
          <p className="text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
            Click &ldquo;Run AI Mission Optimization&rdquo; to generate tailored engineering guidance across power budgets, payload duty cycles, observation scheduling, and ground station downlink bottlenecks.
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-6">
          {/* Executive Summary */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-mono text-cyan-400">
                AI Systems Engineering Assessment · Feasibility: {result.feasibilityRating}
              </div>
              <div className="text-xs font-mono text-slate-500">
                Generated {new Date(result.generatedAt).toLocaleTimeString()}
              </div>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">{result.summary}</p>
          </div>

          {/* Recommendations Cards */}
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
