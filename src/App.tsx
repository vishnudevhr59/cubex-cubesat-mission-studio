import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  BookOpen,
  Box,
  Camera,
  Cloud,
  Compass,
  Cpu,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogIn,
  LogOut,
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
import { IsroResourcesDrawer } from './components/IsroResourcesDrawer';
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
    user,
    cloudSyncing,
    cloudMissionIds,
    signInWithGoogle,
    signOutUser,
    saveActiveMissionToCloud,
  } = useMission();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [resourcesDrawerOpen, setResourcesDrawerOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const renderModule = () => {
    switch (activeModule) {
      case 'overview':
        return (
          <MissionOverviewModule
            onOpenResourcesDrawer={() => setResourcesDrawerOpen(true)}
          />
        );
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
        return (
          <MissionOverviewModule
            onOpenResourcesDrawer={() => setResourcesDrawerOpen(true)}
          />
        );
    }
  };

  if (showSplash) {
    return <CinematicSplashScreen onComplete={() => setShowSplash(false)} />;
  }

  const isSyncedToCloud = cloudMissionIds.includes(activeMission.id);

  return (
    <div className="min-h-screen bg-[#060912] text-slate-100 flex flex-col">
      {/* Tier 2 Google Maps Demo-Project Quota Banner */}
      {mapsQuotaExceeded && (
        <div className="sticky top-0 z-50 bg-amber-950/95 border-b border-amber-500/50 px-4 py-2 flex items-center justify-between gap-3 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              Google Maps demo-project daily quota was reached. The 3D Earth Globe and 2D Mercator Ground-Track views continue operating locally without interruption.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMapsQuotaExceeded(false)}
            className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-100 hover:bg-amber-500/30 whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#070b15]/95 border-b border-slate-800/90 px-4 lg:px-6 flex items-center justify-between gap-6">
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
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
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

        {/* Zone 3: Resources Drawer & Save Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setResourcesDrawerOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-200 bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            ISRO Resources
          </button>
          <button
            type="button"
            onClick={triggerSaveNow}
            disabled={cloudSyncing}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {cloudSyncing ? 'Syncing...' : user ? 'Save & Sync' : 'Save Mission'}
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

          {/* Cloud Mission Sync Card (Firebase Auth + Firestore) */}
          <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
            {user ? (
              <div className="p-2.5 rounded-lg bg-[#0c1426] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-emerald-300 font-mono font-semibold truncate">
                    <Cloud className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{user.displayName || user.email}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    title="Sign out"
                    className="p-1 text-slate-400 hover:text-rose-300 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void saveActiveMissionToCloud()}
                  disabled={cloudSyncing}
                  className="w-full py-1.5 px-2.5 rounded-md bg-cyan-500/15 border border-cyan-500/40 text-[11px] font-mono text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50 transition-colors"
                >
                  {cloudSyncing
                    ? 'Syncing Profile...'
                    : isSyncedToCloud
                    ? 'Update Cloud Profile'
                    : 'Sync Mission to Cloud'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#0c1426] border border-slate-700/90 hover:border-cyan-500/50 text-xs font-medium text-slate-200 hover:text-white transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 text-cyan-400" />
                Sign In for Cloud Sync
              </button>
            )}

            <p className="text-[11px] text-slate-500 leading-relaxed">
              ISRO URSC / ISTRAC small-satellite engineering workbench with local &amp; cloud mission profiles.
            </p>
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
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setResourcesDrawerOpen(true);
                }}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-medium text-amber-200"
              >
                <BookOpen className="w-4 h-4" />
                ISRO / IN-SPACe Resources
              </button>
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

      {/* ISRO URSC / ISTRAC / IN-SPACe Slide-Over Resources Drawer */}
      <IsroResourcesDrawer
        open={resourcesDrawerOpen}
        onClose={() => setResourcesDrawerOpen(false)}
      />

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
