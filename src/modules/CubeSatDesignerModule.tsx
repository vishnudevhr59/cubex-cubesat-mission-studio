import React, { useState } from 'react';
import { Box, Cpu, Info, Layers } from 'lucide-react';
import { CubeSatViewport3D } from '../components/three/CubeSatViewport3D';
import { CUBESAT_COMPONENTS, FORM_FACTOR_SPECS } from '../engine/orbitalPhysics';
import { useMission } from '../store/missionStore';
import type { CubeSatFormFactor } from '../types/mission';

export const CubeSatDesignerModule: React.FC = () => {
  const { activeMission, setFormFactor } = useMission();
  const [selectedId, setSelectedId] = useState<string | null>('payload');
  const [explodeFactor, setExplodeFactor] = useState<number>(0);

  const selectedSpec = CUBESAT_COMPONENTS.find((c) => c.id === selectedId) ?? CUBESAT_COMPONENTS[0];
  const ffSpec = FORM_FACTOR_SPECS[activeMission.formFactor];

  // Scale subsystem dry mass estimate by form factor (1U to 12U URSC Small-Sat Bus)
  const massScale: Record<CubeSatFormFactor, number> = {
    '1U': 0.42,
    '2U': 0.78,
    '3U': 1.05,
    '6U': 2.45,
    '12U': 4.9,
  };
  const totalEstimatedMassKg = (
    CUBESAT_COMPONENTS.reduce((acc, c) => acc + c.massGrams, 0) *
    massScale[activeMission.formFactor]
  ) / 1000;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-white tracking-tight">
            Interactive 3D CubeSat & Small-Sat Designer
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Inspect URSC-aligned bus architecture across 1U, 2U, 3U, 6U, and 12U configurations with damped exploded assembly and subsystem specs.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono text-slate-400">
          <span>Envelope: {ffSpec.dimensionsCm}</span>
          <span aria-hidden="true">·</span>
          <span>Est. Mass: {totalEstimatedMassKg.toFixed(2)} / {ffSpec.maxMassKg.toFixed(2)} kg</span>
          <span aria-hidden="true">·</span>
          <span>Conceptual CAD Model</span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Main 3D Viewport */}
        <div className="xl:col-span-8 min-h-[560px]">
          <CubeSatViewport3D
            formFactor={activeMission.formFactor}
            selectedComponentId={selectedId}
            onSelectComponent={setSelectedId}
            explodeFactor={explodeFactor}
            onExplodeChange={setExplodeFactor}
            onFormFactorChange={setFormFactor}
          />
        </div>

        {/* Component Inspector & Subsystem Directory */}
        <div className="xl:col-span-4 flex flex-col gap-5">
          {/* Selected Component Specification */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-cyan-400">{selectedSpec.subsystem}</div>
                <h2 className="text-lg font-display font-semibold text-white mt-0.5">
                  {selectedSpec.name}
                </h2>
              </div>
              <Box className="w-5 h-5 text-slate-500 shrink-0" />
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">{selectedSpec.functionSummary}</p>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
              <div>
                <div className="text-xs text-slate-400">Est. Mass ({activeMission.formFactor})</div>
                <div className="text-base font-mono font-semibold text-white tabular-nums mt-0.5">
                  {Math.round(selectedSpec.massGrams * massScale[activeMission.formFactor])} g
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Typical Power</div>
                <div className="text-base font-mono font-semibold text-cyan-300 tabular-nums mt-0.5">
                  {selectedSpec.typicalPowerW}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/80">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1">
                <Info className="w-3.5 h-3.5 text-blue-400" />
                Engineering Implementation Notes
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{selectedSpec.engineeringNotes}</p>
            </div>
          </div>

          {/* Subsystem Selector List */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 flex-1">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-display font-semibold text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                Subsystem Components ({CUBESAT_COMPONENTS.length})
              </h3>
              <button
                type="button"
                onClick={() => setExplodeFactor(explodeFactor > 0.1 ? 0 : 0.85)}
                className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
                {explodeFactor > 0.1 ? 'Assemble' : 'Explode'}
              </button>
            </div>

            <div className="space-y-1.5">
              {CUBESAT_COMPONENTS.map((comp) => {
                const active = selectedId === comp.id;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => setSelectedId(comp.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-colors border ${
                      active
                        ? 'bg-cyan-500/12 border-cyan-500/40 text-white'
                        : 'bg-[#090e1a] border-slate-800/70 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-medium truncate">{comp.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">{comp.subsystem}</div>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                      {Math.round(comp.massGrams * massScale[activeMission.formFactor])} g
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
