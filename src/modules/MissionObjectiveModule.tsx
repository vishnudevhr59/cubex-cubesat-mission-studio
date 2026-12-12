import React, { useState } from 'react';
import { Check, Plus, RotateCcw, Target } from 'lucide-react';
import { FORM_FACTOR_SPECS, INDIAN_LAUNCH_PROFILES } from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';
import type {
  CubeSatFormFactor,
  IndianLaunchProfileId,
  MissionObjectiveType,
  PayloadType,
} from '../types/mission';

const OBJECTIVE_TEMPLATES: Array<{
  type: MissionObjectiveType;
  recommendedPayload: PayloadType;
  recommendedFormFactor: CubeSatFormFactor;
  recommendedAltitudeKm: number;
  recommendedInclinationDeg: number;
  recommendedDataMbDay: number;
  summary: string;
  targetSummary: string;
}> = [
  {
    type: 'Earth Observation',
    recommendedPayload: 'Multispectral Optical Imager',
    recommendedFormFactor: '3U',
    recommendedAltitudeKm: 540,
    recommendedInclinationDeg: 97.5,
    recommendedDataMbDay: 420,
    summary:
      'Sun-synchronous optical and near-infrared imaging of land-use transitions, coastal erosion, and urban growth.',
    targetSummary: 'Coastal metropolitan corridors and river deltas worldwide',
  },
  {
    type: 'Environmental Monitoring',
    recommendedPayload: 'Thermal Infrared Radiometer',
    recommendedFormFactor: '3U',
    recommendedAltitudeKm: 520,
    recommendedInclinationDeg: 97.4,
    recommendedDataMbDay: 240,
    summary:
      'Continuous thermal anomaly tracking for deforestation, marine heatwaves, and wetland ecosystem health.',
    targetSummary: 'Tropical rainforests, coral reefs, and glacial basins',
  },
  {
    type: 'Atmospheric Observation',
    recommendedPayload: 'GNSS Radio Occultation Receiver',
    recommendedFormFactor: '1U',
    recommendedAltitudeKm: 440,
    recommendedInclinationDeg: 51.6,
    recommendedDataMbDay: 28,
    summary:
      'Vertical profiling of upper-atmosphere temperature, water vapor, and ionospheric electron density.',
    targetSummary: 'Equatorial and mid-latitude ionospheric scintillation belts',
  },
  {
    type: 'Disaster Observation Support',
    recommendedPayload: 'Wide-Swath RGB Disaster Camera',
    recommendedFormFactor: '3U',
    recommendedAltitudeKm: 500,
    recommendedInclinationDeg: 65.0,
    recommendedDataMbDay: 580,
    summary:
      'Rapid-revisit wide-swath imaging supporting wildfire perimeter mapping, flood extent estimation, and seismic triage.',
    targetSummary: 'Active wildfire corridors, coastal cyclone basins, and flood plains',
  },
  {
    type: 'Agricultural Monitoring',
    recommendedPayload: 'Hyperspectral Vegetation Spectrometer',
    recommendedFormFactor: '6U',
    recommendedAltitudeKm: 600,
    recommendedInclinationDeg: 97.8,
    recommendedDataMbDay: 1850,
    summary:
      'High-spectral-resolution NDVI and crop-stress mapping to estimate regional irrigation demand and harvest yields.',
    targetSummary: 'Major agricultural river basins and grain production plains',
  },
  {
    type: 'Scientific Data Collection',
    recommendedPayload: 'Langmuir Plasma & Magnetometer Suite',
    recommendedFormFactor: '2U',
    recommendedAltitudeKm: 560,
    recommendedInclinationDeg: 90.0,
    recommendedDataMbDay: 45,
    summary:
      'In-situ space weather measurement of geomagnetic field perturbations and low-energy charged particle flux.',
    targetSummary: 'Polar auroral ovals and South Atlantic Anomaly radiation belt',
  },
];

const PAYLOAD_OPTIONS: PayloadType[] = [
  'Multispectral Optical Imager',
  'Thermal Infrared Radiometer',
  'GNSS Radio Occultation Receiver',
  'Hyperspectral Vegetation Spectrometer',
  'Langmuir Plasma & Magnetometer Suite',
  'Wide-Swath RGB Disaster Camera',
];

export const MissionObjectiveModule: React.FC = () => {
  const {
    activeMission,
    updateMission,
    setFormFactor,
    setLaunchProfile,
    createCustomMission,
    resetActiveMission,
  } = useMission();
  const [newMissionName, setNewMissionName] = useState('');

  const applyObjectiveTemplate = (tpl: (typeof OBJECTIVE_TEMPLATES)[number]) => {
    const ffSpec = FORM_FACTOR_SPECS[tpl.recommendedFormFactor];
    updateMission((prev) => ({
      ...prev,
      objective: tpl.type,
      objectiveSummary: tpl.summary,
      observationTargetSummary: tpl.targetSummary,
      payloadType: tpl.recommendedPayload,
      formFactor: tpl.recommendedFormFactor,
      dataRequirementMbPerDay: tpl.recommendedDataMbDay,
      orbit: {
        ...prev.orbit,
        altitudeKm: tpl.recommendedAltitudeKm,
        inclinationDeg: tpl.recommendedInclinationDeg,
      },
      power: {
        ...prev.power,
        solarPeakGenerationW: ffSpec.typicalSolarPeakW,
        batteryCapacityWh: ffSpec.typicalBatteryWh,
      },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            Mission Objective Configuration
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Define the primary science objective, spacecraft form factor, payload architecture, and daily data collection requirements.
          </p>
        </div>

        <button
          type="button"
          onClick={resetActiveMission}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 bg-[#0c1220] border border-slate-700 hover:border-slate-500 rounded-lg transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restore Baseline
        </button>
      </div>

      {/* 6 Educational Mission Objective Templates */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-display font-semibold text-white">
            Educational Mission Objective Templates
          </h2>
          <span className="text-xs text-slate-400">
            Select a template to pre-configure bus size, payload, and nominal orbit
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {OBJECTIVE_TEMPLATES.map((tpl) => {
            const isSelected = activeMission.objective === tpl.type;
            return (
              <button
                key={tpl.type}
                type="button"
                onClick={() => applyObjectiveTemplate(tpl)}
                className={`text-left p-4 rounded-xl border transition-colors ${
                  isSelected
                    ? 'bg-cyan-500/10 border-cyan-500/50'
                    : 'bg-[#0c1220] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-display font-semibold text-white">{tpl.type}</span>
                  {isSelected && <Check className="w-4 h-4 text-cyan-400 shrink-0" />}
                </div>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{tpl.summary}</p>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400 mt-3 pt-2.5 border-t border-slate-800/80">
                  <span className="text-cyan-300">{tpl.recommendedFormFactor}</span>
                  <span aria-hidden="true">·</span>
                  <span>{tpl.recommendedAltitudeKm} km</span>
                  <span aria-hidden="true">·</span>
                  <span>{tpl.recommendedDataMbDay} MB/day</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Mission Specification Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#0c1220] border border-slate-800 rounded-xl p-6 space-y-5">
          <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
            <Target className="w-4 h-4 text-cyan-400" />
            Mission Specification Parameters
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Mission Name</label>
              <input
                type="text"
                value={activeMission.name}
                onChange={(e) => updateMission((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-[#060912] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Satellite Designation</label>
              <input
                type="text"
                value={activeMission.designation}
                onChange={(e) => updateMission((p) => ({ ...p, designation: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono bg-[#060912] border border-slate-700 rounded-lg text-cyan-300 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Payload Instrument Type</label>
              <select
                value={activeMission.payloadType}
                onChange={(e) =>
                  updateMission((p) => ({ ...p, payloadType: e.target.value as PayloadType }))
                }
                className="w-full px-3 py-2 text-sm bg-[#060912] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              >
                {PAYLOAD_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">CubeSat / Small-Sat Bus</label>
              <div className="grid grid-cols-5 gap-1.5">
                {(['1U', '2U', '3U', '6U', '12U'] as CubeSatFormFactor[]).map((ff) => (
                  <button
                    key={ff}
                    type="button"
                    onClick={() => setFormFactor(ff)}
                    className={`py-2 text-xs font-mono font-medium rounded-lg border transition-colors ${
                      activeMission.formFactor === ff
                        ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200'
                        : 'bg-[#060912] border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    {ff}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1.5">Indian Launch Vehicle Profile</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(['pslv-sso', 'sslv-leo', 'poem-platform'] as IndianLaunchProfileId[]).map((pid) => {
                  const prof = INDIAN_LAUNCH_PROFILES[pid];
                  const active = activeMission.orbit.launchProfile === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setLaunchProfile(pid)}
                      className={`px-3 py-2 rounded-lg border text-left transition-colors ${
                        active
                          ? 'bg-blue-500/15 border-blue-500/50 text-white'
                          : 'bg-[#060912] border-slate-700 text-slate-400 hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-medium">{prof.name}</div>
                      <div className="text-[11px] font-mono text-cyan-300 mt-0.5">
                        {prof.altitudeKm} km · {prof.inclinationDeg}°
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Observation Target Scope</label>
            <input
              type="text"
              value={activeMission.observationTargetSummary}
              onChange={(e) =>
                updateMission((p) => ({ ...p, observationTargetSummary: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm bg-[#060912] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Mission Objective Narrative</label>
            <textarea
              rows={3}
              value={activeMission.objectiveSummary}
              onChange={(e) => updateMission((p) => ({ ...p, objectiveSummary: e.target.value }))}
              className="w-full px-3 py-2 text-sm bg-[#060912] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800/80">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400">Expected Duration</span>
                <span className="font-mono text-cyan-300">{activeMission.durationMonths} mo</span>
              </div>
              <input
                type="range"
                min={3}
                max={60}
                step={3}
                value={activeMission.durationMonths}
                onChange={(e) =>
                  updateMission((p) => ({ ...p, durationMonths: Number(e.target.value) }))
                }
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400">Daily Data Req.</span>
                <span className="font-mono text-cyan-300">
                  {activeMission.dataRequirementMbPerDay} MB/d
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={3000}
                step={10}
                value={activeMission.dataRequirementMbPerDay}
                onChange={(e) =>
                  updateMission((p) => ({ ...p, dataRequirementMbPerDay: Number(e.target.value) }))
                }
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400">Captures / Day</span>
                <span className="font-mono text-cyan-300">
                  {activeMission.collectionFrequencyPerDay}×
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={24}
                step={1}
                value={activeMission.collectionFrequencyPerDay}
                onChange={(e) =>
                  updateMission((p) => ({
                    ...p,
                    collectionFrequencyPerDay: Number(e.target.value),
                  }))
                }
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Save As New Mission Profile */}
        <div className="lg:col-span-4 bg-[#0c1220] border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <h2 className="text-base font-display font-semibold text-white">
              Clone & Save Local Mission Profile
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Mission profiles are saved automatically to your browser&apos;s local storage so students can compare multiple CubeSat architectures side by side.
            </p>
            <div className="space-y-2 pt-2">
              <label className="block text-xs text-slate-400">New Mission Title</label>
              <input
                type="text"
                placeholder="e.g. UniSat-2U CoastalWatch"
                value={newMissionName}
                onChange={(e) => setNewMissionName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#060912] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              />
              <button
                type="button"
                onClick={() => {
                  createCustomMission(newMissionName);
                  setNewMissionName('');
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create New Mission Copy
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-1.5">
            <div className="text-slate-300 font-medium">Bus Envelope Reference ({activeMission.formFactor})</div>
            <p>{FORM_FACTOR_SPECS[activeMission.formFactor].description}</p>
            <div className="font-mono text-[11px] text-slate-500 pt-1">
              Dimensions: {FORM_FACTOR_SPECS[activeMission.formFactor].dimensionsCm} · Max Mass:{' '}
              {FORM_FACTOR_SPECS[activeMission.formFactor].maxMassKg} kg
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
