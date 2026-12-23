import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import { TrendingDown, TrendingUp, Activity, BarChart3, Clock, Layers } from 'lucide-react';
import { DIRECTION_META } from '../simulation/constants.js';

const TOOLTIP_STYLE = {
  backgroundColor: '#0b1222',
  borderColor: 'rgba(56, 189, 248, 0.35)',
  borderRadius: '10px',
  fontSize: '12px',
  fontFamily: 'JetBrains Mono, monospace',
  color: '#e2e8f0',
};

export default function AnalyticsView({ snapshot }) {
  if (!snapshot) return null;
  const { analytics, config, fixedSignal, signal } = snapshot;
  const history = analytics.history || [];

  const directionBarData = analytics.byDirection.map((d) => ({
    name: DIRECTION_META[d.direction].label,
    dir: d.direction,
    generated: d.generated,
    passed: d.passed,
    waiting: d.waiting,
    density: d.density,
    avgWait: d.avgWait,
    fill:
      d.density <= 30
        ? '#10b981'
        : d.density <= 60
        ? '#f59e0b'
        : d.density <= 85
        ? '#f97316'
        : '#ef4444',
  }));

  const waitDelta = analytics.waitImprovementPct;
  const isWaitImproved = waitDelta > 0;
  const throughputDelta = analytics.throughputDelta;
  const isThroughputBetter = throughputDelta >= 0;

  return (
    <div className="space-y-5">
      {/* Live Head-to-Head Comparison Banner */}
      <div className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-[#0e192f] via-[#0c1527] to-[#081020] p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-mono font-semibold uppercase tracking-wider mb-1">
              <Activity className="h-4 w-4" />
              Live Head-to-Head Benchmark (Identical Arrival Stream)
            </div>
            <h2 className="text-lg font-bold text-slate-100">
              Smart Adaptive vs. Fixed-Time ({fixedSignal.fixedGreenDuration}s) Signal System
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Both engines receive the exact same seeded vehicle arrivals, types, and turn intents in real time. All percentages below are measured directly from running simulation data.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
              SMART: {signal.activePhaseShort} ({signal.stage})
            </span>
            <span className="rounded-lg border border-slate-600/50 bg-slate-800/70 px-2.5 py-1 text-slate-300">
              FIXED: {fixedSignal.fixedGreenDuration}s CYCLE
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="rounded-xl border border-slate-800 bg-[#080f1d]/90 p-4">
            <div className="text-[11px] text-slate-400 mb-1">Avg Wait Time (Smart vs Fixed)</div>
            <div className="flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-bold text-cyan-300">{analytics.avgWaitTime.toFixed(1)}s</span>
              <span className="text-xs text-slate-500">vs {analytics.fixedAvgWaitTime.toFixed(1)}s</span>
            </div>
            <div className={`mt-2 inline-flex items-center gap-1 text-[11px] font-mono font-semibold ${isWaitImproved ? 'text-emerald-400' : 'text-amber-400'}`}>
              {isWaitImproved ? <TrendingDown className="h-3.5 w-3.5" /> : <TrendingUp className="h-3.5 w-3.5" />}
              {analytics.passedTotal < 5
                ? 'Warming up sample...'
                : isWaitImproved
                ? `${waitDelta}% lower wait time`
                : `${Math.abs(waitDelta)}% higher (let cycle settle)`}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#080f1d]/90 p-4">
            <div className="text-[11px] text-slate-400 mb-1">Total Vehicles Passed</div>
            <div className="flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-bold text-emerald-400">{analytics.passedTotal}</span>
              <span className="text-xs text-slate-500">vs {analytics.fixedPassedTotal}</span>
            </div>
            <div className={`mt-2 text-[11px] font-mono font-semibold ${isThroughputBetter ? 'text-emerald-400' : 'text-slate-400'}`}>
              {throughputDelta >= 0 ? `+${throughputDelta}` : throughputDelta} vehicles delta
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#080f1d]/90 p-4">
            <div className="text-[11px] text-slate-400 mb-1">Current Waiting Queue</div>
            <div className="flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-bold text-amber-300">{analytics.currentWaiting}</span>
              <span className="text-xs text-slate-500">vs {analytics.fixedCurrentWaiting}</span>
            </div>
            <div className="mt-2 text-[11px] font-mono text-slate-400">
              Density: <span className="text-slate-200">{analytics.overallDensity}%</span> vs {analytics.fixedOverallDensity}%
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#080f1d]/90 p-4">
            <div className="text-[11px] text-slate-400 mb-1">Phase Switches Executed</div>
            <div className="flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-bold text-violet-300">{signal.phaseSwitchCount}</span>
              <span className="text-xs text-slate-500">switches</span>
            </div>
            <div className="mt-2 text-[11px] font-mono text-slate-400">
              Mode: {config.phaseMode === 'two_phase' ? '2-Phase NS/EW' : '4-Phase Protected'}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Average Waiting Time: Smart vs Fixed */}
        <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-100">Average Waiting Time: Smart vs. Fixed-Time</h3>
            </div>
            <span className="font-mono text-[10px] text-slate-400">seconds</span>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 10 }} stroke="#334155" />
                <YAxis tick={{ fill: '#64748b', fontSize: 10 }} stroke="#334155" />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="avgWaitSmart"
                  name="Smart Adaptive (s)"
                  stroke="#22d3ee"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="avgWaitFixed"
                  name="Fixed-Time (s)"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cumulative Vehicles Passed Over Time */}
        <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-100">Vehicles Passed Over Time</h3>
            </div>
            <span className="font-mono text-[10px] text-slate-400">cumulative</span>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="smartPassedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="fixedPassedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#64748b" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#64748b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 10 }} stroke="#334155" />
                <YAxis tick={{ fill: '#64748b', fontSize: 10 }} stroke="#334155" />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  type="monotone"
                  dataKey="passedSmart"
                  name="Smart Adaptive"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill="url(#smartPassedGrad)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="passedFixed"
                  name="Fixed-Time"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="url(#fixedPassedGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Vehicle Count by Direction */}
        <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-100">Vehicle Count by Direction</h3>
            </div>
            <span className="font-mono text-[10px] text-slate-400">generated vs passed vs waiting</span>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={directionBarData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} stroke="#334155" />
                <YAxis tick={{ fill: '#64748b', fontSize: 10 }} stroke="#334155" />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="generated" name="Generated" fill="#38bdf8" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="passed" name="Passed" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="waiting" name="Waiting" fill="#f59e0b" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Traffic Density by Direction */}
        <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-orange-400" />
              <h3 className="text-sm font-semibold text-slate-100">Live Traffic Density by Direction (%)</h3>
            </div>
            <span className="font-mono text-[10px] text-slate-400">capacity: {config.roadCapacity} veh/dir</span>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={directionBarData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} stroke="#334155" />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 10 }} stroke="#334155" />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="density" name="Density (%)" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                  {directionBarData.map((entry) => (
                    <Cell key={entry.dir} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Congestion Trends Over Time (All 4 directions) */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-slate-100">Traffic Congestion Trends by Corridor (%)</h3>
          </div>
          <span className="font-mono text-[10px] text-slate-400">rolling 120s window</span>
        </div>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 10 }} stroke="#334155" />
              <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 10 }} stroke="#334155" />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="N" name="North (%)" stroke="#38bdf8" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="S" name="South (%)" stroke="#818cf8" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="E" name="East (%)" stroke="#34d399" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="W" name="West (%)" stroke="#fbbf24" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
