import React from 'react';
import { ArrowDown, ArrowUp, ArrowLeft, ArrowRight, Clock, CarFront, Zap } from 'lucide-react';
import { DIRECTION_META } from '../simulation/constants.js';

const DIR_ICONS = {
  N: ArrowDown,
  S: ArrowUp,
  E: ArrowLeft,
  W: ArrowRight,
};

export default function DirectionCards({ snapshot }) {
  if (!snapshot) return null;
  const { metrics, signal, config, analytics } = snapshot;
  const dirSignals = signal.directionSignals;
  const nextDirs = signal.nextPriorityDirections || [];
  const preemptThreshold = config.preemptThreshold ?? 60;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
      {['N', 'S', 'E', 'W'].map((dir) => {
        const meta = DIRECTION_META[dir];
        const m = metrics.byDirection[dir];
        const sigState = dirSignals[dir] || 'red';
        const Icon = DIR_ICONS[dir];
        const dirAnalytics = analytics.byDirection.find((d) => d.direction === dir);
        const isHighDensity = m.density >= preemptThreshold;
        const isNextPriority = nextDirs.includes(dir) && sigState === 'red' && m.waiting > 0;
        const skipActive =
          signal.lastSkipEvent &&
          snapshot.simTime <= signal.lastSkipEvent.expiresAt &&
          signal.lastSkipEvent.skippedDirections?.includes(dir) &&
          sigState === 'red';

        const autoBadge =
          sigState === 'green' && isHighDensity
            ? { label: signal.isExtending ? 'EXTENDING • CLEARING JAM' : 'CLEARING MOST VEHICLES', cls: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300' }
            : sigState === 'green'
            ? { label: 'AUTO GREEN FLOW', cls: 'border-emerald-500/25 bg-emerald-500/8 text-emerald-400' }
            : sigState === 'yellow'
            ? { label: 'YELLOW CLEARANCE', cls: 'border-amber-500/35 bg-amber-500/10 text-amber-300' }
            : skipActive
            ? { label: `SKIPPED (${m.detectedCount} VEH) • LOW COUNT`, cls: 'border-purple-500/50 bg-purple-500/15 text-purple-200' }
            : isHighDensity
            ? { label: 'MOST VEHICLES • QUEUED NEXT', cls: 'border-orange-500/45 bg-orange-500/15 text-orange-300 animate-pulse' }
            : isNextPriority
            ? { label: 'NEXT PRIORITY', cls: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300' }
            : { label: 'AI SCANNING', cls: 'border-slate-800 bg-slate-900/60 text-slate-400' };

        const signalPill =
          sigState === 'green'
            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
            : sigState === 'yellow'
            ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
            : 'bg-red-500/15 text-red-300 border-red-500/40';

        const ledClass =
          sigState === 'green'
            ? 'bg-emerald-400 signal-glow-green'
            : sigState === 'yellow'
            ? 'bg-amber-400 signal-glow-yellow'
            : 'bg-red-500 signal-glow-red';

        return (
          <div
            key={dir}
            className={`rounded-xl border bg-[#0d1527]/90 p-3.5 transition-all ${
              sigState === 'green' && isHighDensity
                ? 'border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.12)]'
                : isHighDensity && sigState === 'red'
                ? 'border-orange-500/45'
                : 'border-slate-800/90 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-900/90"
                  style={{ color: meta.color }}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-semibold text-slate-100">{meta.label}</h3>
                    <span className={`font-mono text-[9px] font-bold px-1.5 py-0.2 rounded ${
                      m.rank === 1 && m.detectedCount > 0
                        ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                        : 'bg-slate-800/80 text-slate-400'
                    }`}>
                      #{m.rank ?? '-'}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">{meta.heading}</span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className={`inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-mono font-bold border ${m.statusBadgeClass}`}>
                      {m.status}
                    </span>
                    <span className="text-[10px] font-mono text-cyan-300/90 font-semibold">
                      {m.detectedCount ?? m.approaching} detected
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${signalPill}`}>
                  <span className={`h-2 w-2 rounded-full ${ledClass}`} />
                  {sigState === 'green' || sigState === 'yellow' ? `${signal.remaining}s` : 'RED'}
                </span>
              </div>
            </div>

            {/* Density Progress Bar */}
            <div className="mb-2.5">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-slate-400">Traffic Density</span>
                <span className="font-mono font-bold" style={{ color: m.statusColor }}>
                  {m.density}% <span className="text-slate-500 font-normal">({m.waiting}/{config.roadCapacity})</span>
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${m.barClass}`}
                  style={{ width: `${Math.min(100, m.density)}%` }}
                />
              </div>
            </div>

            {/* Compact stats row */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/70 text-[11px]">
              <div className="flex items-center gap-1 text-slate-400">
                <CarFront className="h-3 w-3 text-cyan-400/80" />
                <span className="font-mono text-slate-200 font-semibold">{m.approaching}</span>
                <span className="text-[10px]">veh</span>
              </div>
              <div className="flex items-center gap-1 text-slate-400">
                <Clock className="h-3 w-3 text-amber-400/80" />
                <span className="font-mono text-slate-200 font-semibold">{m.maxWait}s</span>
                <span className="text-[10px]">max</span>
              </div>
              <div className="text-right font-mono text-[10px] text-slate-400">
                <span className="text-emerald-400 font-semibold">{dirAnalytics?.passed ?? 0}</span> passed
              </div>
            </div>

            {/* Live Automated Controller Status */}
            <div className={`mt-2 w-full flex items-center justify-center gap-1.5 rounded-lg border py-1 font-mono text-[10px] font-bold tracking-wider ${autoBadge.cls}`}>
              <Zap className="h-3 w-3" />
              {autoBadge.label}
            </div>
          </div>
        );
      })}
    </div>
  );
}
