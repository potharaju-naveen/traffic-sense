import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Box,
  Cpu,
  Gauge,
  LayoutDashboard,
  Menu,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  TrafficCone,
  Wrench,
  X,
  Zap,
  Terminal,
} from 'lucide-react';
import { SimulationEngine } from './simulation/simulationEngine.js';
import { SCENARIOS } from './simulation/constants.js';
import IntersectionCanvas from './components/IntersectionCanvas.jsx';
import Intersection3DView from './components/Intersection3DView.jsx';
import TopStatsBar from './components/TopStatsBar.jsx';
import DirectionCards from './components/DirectionCards.jsx';
import AnalyticsView from './components/AnalyticsView.jsx';
import AlgorithmView from './components/AlgorithmView.jsx';
import ScenariosView from './components/ScenariosView.jsx';
import HardwareGuideView from './components/HardwareGuideView.jsx';

const NAV_ITEMS = [
  { id: 'simulation', label: 'Live Simulation', icon: LayoutDashboard },
  { id: '3d', label: '3D Visualization', icon: Box },
  { id: 'analytics', label: 'Analytics & Compare', icon: BarChart3 },
  { id: 'algorithm', label: 'Signal Algorithm', icon: Cpu },
  { id: 'scenarios', label: 'Traffic Scenarios', icon: Sliders },
  { id: 'hardware', label: 'Hardware Guide', icon: Wrench },
];

const SPEEDS = [0.5, 1, 2, 4];

function formatSimTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function App() {
  const engine = useMemo(() => new SimulationEngine(), []);
  const [snapshot, setSnapshot] = useState(() => engine.getSnapshot());
  const [activeTab, setActiveTab] = useState('simulation');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsub = engine.subscribe((snap) => setSnapshot(snap));
    setSnapshot(engine.getSnapshot());
    return unsub;
  }, [engine]);

  // Keep engine running even when viewing Analytics / Algorithm / Scenarios tabs
  useEffect(() => {
    if (activeTab === 'simulation' || activeTab === '3d') return undefined;
    let rafId;
    let lastTs = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      engine.tick(dt);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [engine, activeTab]);

  const handleToggleRun = () => {
    if (snapshot.running) {
      engine.pause();
    } else if (snapshot.simTime < 0.2) {
      engine.start();
    } else {
      engine.resume();
    }
  };

  const handleReset = () => engine.reset();
  const handleSelectScenario = (id) => engine.setScenario(id);
  const handleSetRate = (dir, rate) => engine.setArrivalRate(dir, rate);
  const handleUpdateConfig = (partial) => engine.updateConfig(partial);

  const latestLog = snapshot.signal.decisionLog?.[0];
  const isClearing = snapshot.signal.isClearingHighDensity;
  const isPreempting = snapshot.signal.isPreempting;
  const skipEvent =
    snapshot.signal.lastSkipEvent && snapshot.simTime <= snapshot.signal.lastSkipEvent.expiresAt
      ? snapshot.signal.lastSkipEvent
      : null;
  const ranking = snapshot.metrics.ranking || [];

  const SidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-800/80">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/25 to-emerald-500/20 border border-cyan-500/40 shadow-[0_0_18px_rgba(34,211,238,0.2)]">
          <TrafficCone className="h-5 w-5 text-cyan-300" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-tight text-slate-100">Traffic Sense</div>
          <div className="text-[10px] font-mono text-cyan-400/90 uppercase tracking-wider">Traffic Control Sim</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-cyan-500/12 text-cyan-300 border border-cyan-500/35 shadow-[0_0_16px_rgba(34,211,238,0.08)]'
                  : 'text-slate-400 border border-transparent hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Quick Scenario Status Card in Sidebar */}
      <div className="p-3 border-t border-slate-800/80 space-y-2.5">
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1.5">
            <span>SCENARIO</span>
            <span className="text-cyan-300 font-bold uppercase">{snapshot.config.scenario}</span>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1.5">
            <span>SIGNAL MODE</span>
            <span className="text-emerald-300 font-bold">100% AUTO</span>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1.5">
            <span>LOW-CNT SKIPS</span>
            <span className="text-purple-300 font-bold">{snapshot.signal.skippedCount ?? 0} skipped</span>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span>SIM CLOCK</span>
            <span className="text-slate-200 font-bold">{formatSimTime(snapshot.simTime)}</span>
          </div>
        </div>
        <div className="text-center text-[10px] font-mono text-slate-500">
          Software Simulation Only
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#050a14] text-slate-100 cmd-grid-bg">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-800/80 bg-[#080f1e]/95 backdrop-blur-md sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 w-64 bg-[#080f1e] border-r border-slate-800 lg:hidden"
            >
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="absolute top-4 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
              {SidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Header */}
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070d1a]/90 backdrop-blur-md px-4 lg:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-100 flex items-center gap-2">
                  <span>{NAV_ITEMS.find((n) => n.id === activeTab)?.label}</span>
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono font-semibold text-emerald-300">
                    <Activity className="h-3 w-3" />
                    {snapshot.signal.stage === 'ALL_RED' ? 'ALL-RED' : `${snapshot.signal.activePhaseShort} ${snapshot.signal.stage}`}
                    {snapshot.signal.remaining !== null && ` • ${snapshot.signal.remaining}s`}
                  </span>
                </h1>
                <p className="text-[11px] text-slate-400 hidden sm:block">
                  Adaptive Density-Based Four-Way Intersection Command Center
                </p>
              </div>
            </div>

            {/* Playback & Speed Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 font-mono text-xs text-slate-300">
                <Gauge className="h-3.5 w-3.5 text-cyan-400" />
                <span>{formatSimTime(snapshot.simTime)}</span>
              </div>

              <div className="flex items-center rounded-lg border border-slate-800 bg-slate-950/80 p-0.5">
                {SPEEDS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => handleUpdateConfig({ speed: spd })}
                    className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-all cursor-pointer ${
                      snapshot.config.speed === spd
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleToggleRun}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  snapshot.running
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                    : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                }`}
              >
                {snapshot.running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{snapshot.running ? 'Pause' : snapshot.simTime < 0.2 ? 'Start' : 'Resume'}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white transition-all cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            </div>
          </div>
        </header>

        {/* Active View Body */}
        <main className="flex-1 p-4 lg:p-5 space-y-4 max-w-[1680px] w-full mx-auto">
          {/* Top KPI Strip always visible on Simulation, 3D & Analytics tabs */}
          {(activeTab === 'simulation' || activeTab === '3d' || activeTab === 'analytics') && (
            <TopStatsBar snapshot={snapshot} />
          )}

          <AnimatePresence mode="wait">
            {activeTab === 'simulation' && (
              <motion.div
                key="simulation"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start"
              >
                {/* Main Intersection Centerpiece */}
                <div className="xl:col-span-8 space-y-3">
                  <IntersectionCanvas engine={engine} snapshot={snapshot} />

                  {/* Autonomous Density-Clearing Control Dock beneath intersection */}
                  <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/92 p-3.5 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {/* Scenario quick selector */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400 mr-1">
                          Scenario:
                        </span>
                        {Object.values(SCENARIOS).map((sc) => {
                          const active = snapshot.config.scenario === sc.id;
                          return (
                            <button
                              key={sc.id}
                              type="button"
                              onClick={() => handleSelectScenario(sc.id)}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                                active
                                  ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                              }`}
                            >
                              {sc.id === 'low'
                                ? 'Low'
                                : sc.id === 'medium'
                                ? 'Medium'
                                : sc.id === 'high'
                                ? 'High'
                                : sc.id === 'demo_ew'
                                ? 'AI Demo (E/W Heavy)'
                                : 'Custom'}
                            </button>
                          );
                        })}
                      </div>

                      {/* Automated High-Density Response Sensitivity */}
                      <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 p-0.5">
                        <span className="hidden sm:inline-flex items-center gap-1 px-2 text-[10px] font-mono font-bold text-emerald-400">
                          <Zap className="h-3 w-3" /> AUTO:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateConfig({ preemptMode: 'instant' })}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                            snapshot.config.preemptMode === 'instant'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Instant Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateConfig({ preemptMode: 'balanced' })}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                            snapshot.config.preemptMode === 'balanced'
                              ? 'bg-cyan-500/20 text-cyan-300'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Balanced
                        </button>
                      </div>
                    </div>

                    {/* Live AI Detection Ranking + Quick Jump to 3D */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                        <span className="text-cyan-400 font-bold uppercase mr-1">AI Detected:</span>
                        {ranking.map((r, i) => (
                          <span
                            key={r.direction}
                            className={`rounded-md border px-2 py-0.5 font-bold ${
                              i === 0 && r.detectedCount > 0
                                ? 'border-orange-500/50 bg-orange-500/15 text-orange-300'
                                : 'border-slate-700/80 bg-slate-900/70 text-slate-300'
                            }`}
                          >
                            #{i + 1} {r.direction}: {r.detectedCount} veh
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('3d')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/12 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20 transition-all cursor-pointer"
                      >
                        <Box className="h-3.5 w-3.5" />
                        Open 3D AI View →
                      </button>
                    </div>

                    {/* Prominent Skip Event Banner when AI bypasses a low-count direction */}
                    {skipEvent && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-purple-500/50 bg-gradient-to-r from-purple-950/60 via-indigo-950/50 to-emerald-950/45 px-3 py-2 font-mono text-[11px] text-purple-100">
                        <span className="font-bold">
                          ⚡ AI SKIPPED <span className="text-purple-300">{skipEvent.skippedLabel.toUpperCase()} ({skipEvent.skippedCount} veh)</span> → CLEARING{' '}
                          <span className="text-emerald-300">{skipEvent.chosenLabel.toUpperCase()} ({skipEvent.chosenCount} veh detected!)</span>
                        </span>
                        <span className="text-[10px] text-purple-300/90">
                          Total skips: {snapshot.signal.skippedCount ?? 0}
                        </span>
                      </div>
                    )}

                    {/* Live Autonomous Engine Action Banner */}
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 font-mono text-[11px] ${
                        isPreempting
                          ? 'border-orange-500/45 bg-orange-950/40 text-orange-200'
                          : isClearing
                          ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200'
                          : 'border-cyan-500/25 bg-cyan-950/20 text-cyan-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            isPreempting
                              ? 'bg-orange-400 animate-pulse'
                              : isClearing
                              ? 'bg-emerald-400 animate-subtle-pulse'
                              : 'bg-cyan-400'
                          }`}
                        />
                        <span className="truncate font-semibold">{snapshot.signal.currentAutoAction}</span>
                      </div>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        Threshold ≥{snapshot.config.preemptThreshold}% • {snapshot.signal.preemptCount ?? 0} preempts • {snapshot.signal.extensionCount ?? 0} extends
                      </span>
                    </div>

                    {/* Latest Live Algorithm Decision Ticker */}
                    {latestLog && (
                      <div className="flex items-center gap-2 rounded-lg border border-slate-800/70 bg-slate-950/60 px-3 py-2 font-mono text-[11px] text-slate-300">
                        <Terminal className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                        <span className="text-cyan-400 shrink-0">[{formatSimTime(latestLog.simTime)}]</span>
                        <span className="truncate">{latestLog.message}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Side Direction-Wise Cards + Fixed-Time Snapshot */}
                <div className="xl:col-span-4 space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-400">
                      Direction-Wise Status
                    </h2>
                    <span className="text-[10px] font-mono text-slate-500">
                      Cap: {snapshot.config.roadCapacity} veh/dir
                    </span>
                  </div>

                  <DirectionCards snapshot={snapshot} />

                  {/* Compact Live Shadow Comparison Card */}
                  <div className="rounded-xl border border-cyan-500/25 bg-gradient-to-br from-[#0e1930] to-[#0a1222] p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-cyan-300">
                        Live Smart vs. Fixed-Time
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('analytics')}
                        className="text-[10px] font-semibold text-cyan-400 hover:underline cursor-pointer"
                      >
                        Full Charts →
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-center font-mono">
                      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                        <div className="text-[10px] text-slate-400">Avg Wait</div>
                        <div className="text-sm font-bold text-cyan-300">
                          {snapshot.analytics.avgWaitTime.toFixed(1)}s
                        </div>
                        <div className="text-[9px] text-slate-500">
                          vs {snapshot.analytics.fixedAvgWaitTime.toFixed(1)}s fixed
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                        <div className="text-[10px] text-slate-400">Passed</div>
                        <div className="text-sm font-bold text-emerald-400">
                          {snapshot.analytics.passedTotal}
                        </div>
                        <div className="text-[9px] text-slate-500">
                          vs {snapshot.analytics.fixedPassedTotal} fixed
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === '3d' && (
              <motion.div
                key="3d"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <Intersection3DView engine={engine} snapshot={snapshot} />
              </motion.div>
            )}

            {activeTab === 'analytics' && (
              <motion.div
                key="analytics"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <AnalyticsView snapshot={snapshot} />
              </motion.div>
            )}

            {activeTab === 'algorithm' && (
              <motion.div
                key="algorithm"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <AlgorithmView snapshot={snapshot} onUpdateConfig={handleUpdateConfig} />
              </motion.div>
            )}

            {activeTab === 'scenarios' && (
              <motion.div
                key="scenarios"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <ScenariosView
                  snapshot={snapshot}
                  onSelectScenario={handleSelectScenario}
                  onSetRate={handleSetRate}
                  onUpdateConfig={handleUpdateConfig}
                />
              </motion.div>
            )}
            {activeTab === 'hardware' && (
              <motion.div
                key="hardware"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <HardwareGuideView />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
