import React, { useState } from 'react';
import {
  Activity,
  BatteryCharging,
  BookOpen,
  Box,
  Camera,
  Compass,
  Cpu,
  FileText,
  HeartPulse,
  LayoutDashboard,
  Menu,
  Orbit,
  Radio,
  Save,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CinematicSplashScreen } from './components/CinematicSplashScreen';
import { ADCSLeosModule } from './modules/ADCSLeosModule';
import { AIOptimizationModule } from './modules/AIOptimizationModule';
import { AvionicsDigitalTwinModule } from './modules/AvionicsDigitalTwinModule';
import { CubeSatDesignerModule } from './modules/CubeSatDesignerModule';
import { GroundCommsModule } from './modules/GroundCommsModule';
import { KnowledgeCenterModule } from './modules/KnowledgeCenterModule';
import { MissionObjectiveModule } from './modules/MissionObjectiveModule';
import { MissionOverviewModule } from './modules/MissionOverviewModule';
import { MissionReportModule } from './modules/MissionReportModule';
import { MissionSimulationModule } from './modules/MissionSimulationModule';
import { OrbitalVisualizationModule } from './modules/OrbitalVisualizationModule';
import { PayloadObservationModule } from './modules/PayloadObservationModule';
import { PowerBudgetModule } from './modules/PowerBudgetModule';
import { SpacecraftVVInspectorModule } from './modules/SpacecraftVVInspectorModule';
import { SystemHealthModule } from './modules/SystemHealthModule';
import { MissionProvider, useMission } from './store/missionStore';
import type { ModuleId } from './types/mission';

interface NavGroup {
  heading: string;
  items: Array<{
    id: ModuleId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Mission Control',
    items: [
      { id: 'overview', label: 'Mission Studio', icon: LayoutDashboard },
      { id: 'objective', label: 'Mission Objectives', icon: Target },
    ],
  },
  {
    heading: 'Spacecraft & Avionics',
    items: [
      { id: 'designer3d', label: '3D Bus CAD (3U–12U)', icon: Box },
      { id: 'avionics-twin', label: 'Avionics & Digital Twin', icon: Cpu },
      { id: 'orbit', label: 'Indian Orbit & 3D Track', icon: Orbit },
      { id: 'adcs', label: 'ADCS, LEOS & CCSDS', icon: Compass },
    ],
  },
  {
    heading: 'Budgets & Operations',
    items: [
      { id: 'power', label: 'GaAs EPS & Power Modes', icon: BatteryCharging },
      { id: 'payload', label: 'Payload & Targets', icon: Camera },
      { id: 'comms', label: 'ISTRAC Link Budget', icon: Radio },
    ],
  },
  {
    heading: 'Intelligence & V&V',
    items: [
      { id: 'vv-ccsds', label: 'V&V & CCSDS Inspector', icon: ShieldCheck },
      { id: 'ai', label: 'URSC AI Copilot', icon: Sparkles },
      { id: 'simulation', label: 'Mission Simulation', icon: Activity },
      { id: 'health', label: 'System Health', icon: HeartPulse },
    ],
  },
  {
    heading: 'Documentation',
    items: [
      { id: 'report', label: 'MDR Reports', icon: FileText },
      { id: 'knowledge', label: 'Knowledge Center', icon: BookOpen },
    ],
  },
];

const TOP_NAV_LINKS: Array<{ id: ModuleId; label: string }> = [
  { id: 'overview', label: 'Mission Studio' },
  { id: 'designer3d', label: '3D Bus' },
  { id: 'avionics-twin', label: 'Avionics Twin' },
  { id: 'vv-ccsds', label: 'V&V & CCSDS' },
  { id: 'ai', label: 'URSC Copilot' },
];

function MissionStudioShell() {
  const {
    missions,
    activeMission,
    activeModule,
    setActiveModule,
    selectMission,
    triggerSaveNow,
    lastSavedToast,
  } = useMission();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  const renderModule = () => {
    switch (activeModule) {
      case 'overview':
        return <MissionOverviewModule />;
      case 'designer3d':
        return <CubeSatDesignerModule />;
      case 'avionics-twin':
        return <AvionicsDigitalTwinModule />;
      case 'objective':
        return <MissionObjectiveModule />;
      case 'orbit':
        return <OrbitalVisualizationModule />;
      case 'power':
        return <PowerBudgetModule />;
      case 'adcs':
        return <ADCSLeosModule />;
      case 'payload':
        return <PayloadObservationModule />;
      case 'comms':
        return <GroundCommsModule />;
      case 'vv-ccsds':
        return <SpacecraftVVInspectorModule />;
      case 'ai':
        return <AIOptimizationModule />;
      case 'simulation':
        return <MissionSimulationModule />;
      case 'health':
        return <SystemHealthModule />;
      case 'report':
        return <MissionReportModule />;
      case 'knowledge':
        return <KnowledgeCenterModule />;
      default:
        return <MissionOverviewModule />;
    }
  };

  if (showSplash) {
    return <CinematicSplashScreen onComplete={() => setShowSplash(false)} />;
  }

  return (
    <div className="min-h-screen bg-[#060912] text-slate-100 flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#070b15]/95 border-b border-slate-800/90 px-4 lg:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark (Click to replay cinematic splash screen) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle module menu"
            className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded-md"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => setShowSplash(true)}
            title="Replay cinematic mission launch screen"
            className="text-base font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-cyan-300 transition-colors cursor-pointer"
          >
            CubeX Mission Studio
          </button>
        </div>

        {/* Zone 2: 5 Single-Line Navigation Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
          {TOP_NAV_LINKS.map((link) => {
            const active = activeModule === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => setActiveModule(link.id)}
                className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors ${
                  active
                    ? 'text-cyan-300 border-cyan-400'
                    : 'border-transparent hover:text-slate-100 hover:border-slate-600'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={triggerSaveNow}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            Save Mission
          </button>
        </div>
      </header>

      {/* Main Workspace Container */}
      <div className="flex-1 flex relative">
        {/* Desktop Left Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#080d19] border-r border-slate-800/80 p-4 space-y-5">
          {/* Active Mission Selector */}
          <div className="space-y-1.5">
            <label htmlFor="mission-select" className="block text-xs text-slate-400 font-medium">
              Active Mission Profile
            </label>
            <select
              id="mission-select"
              value={activeMission.id}
              onChange={(e) => selectMission(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-[#0c1220] border border-slate-700/80 rounded-lg text-white focus:outline-none focus:border-cyan-500"
            >
              {missions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.formFactor})
                </option>
              ))}
            </select>
            <div className="text-[11px] font-mono text-slate-500 flex items-center justify-between pt-0.5">
              <span>{activeMission.designation}</span>
              <span>{activeMission.orbit.altitudeKm} km LEO</span>
            </div>
          </div>

          {/* Module Navigation */}
          <nav className="flex-1 space-y-5 overflow-y-auto pr-1">
            {NAV_GROUPS.map((group) => (
              <div key={group.heading} className="space-y-1">
                <div className="px-2 text-[11px] font-medium text-slate-500">{group.heading}</div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveModule(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/35'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-cyan-400' : 'text-slate-500'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="pt-3 border-t border-slate-800/80 text-[11px] text-slate-500 leading-relaxed">
            Educational CubeSat simulator. Calculations use simplified LEO models and local browser storage.
          </div>
        </aside>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 top-14 z-40 bg-black/60 flex">
            <aside className="w-72 bg-[#080d19] border-r border-slate-800 p-4 overflow-y-auto space-y-5">
              <div className="space-y-1.5">
                <label className="block text-xs text-slate-400">Active Mission Profile</label>
                <select
                  value={activeMission.id}
                  onChange={(e) => selectMission(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0c1220] border border-slate-700 rounded-lg text-white"
                >
                  {missions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.formFactor})
                    </option>
                  ))}
                </select>
              </div>
              {NAV_GROUPS.map((group) => (
                <div key={group.heading} className="space-y-1">
                  <div className="px-2 text-[11px] font-medium text-slate-500">{group.heading}</div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeModule === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveModule(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium ${
                          active
                            ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/35'
                            : 'text-slate-300 hover:bg-slate-800/60'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </aside>
            <button
              type="button"
              aria-label="Close navigation drawer"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1"
            />
          </div>
        )}

        {/* Active Module Content Area */}
        <main className="flex-1 min-w-0 p-5 lg:p-8 overflow-x-hidden">
          <div className="max-w-[1320px] mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeModule}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {renderModule()}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* Save Toast Feedback */}
      {lastSavedToast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#0c1528] border border-cyan-500/40 text-xs font-medium text-cyan-200 shadow-xl">
          {lastSavedToast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <MissionProvider>
      <MissionStudioShell />
    </MissionProvider>
  );
}
