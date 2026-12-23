import React from 'react';
import { Car, CheckCircle2, Hourglass, Clock, Radio, Gauge } from 'lucide-react';

export default function TopStatsBar({ snapshot }) {
  if (!snapshot) return null;
  const { analytics, metrics, signal } = snapshot;

  const activeColor =
    signal.stage === 'ALL_RED'
      ? 'text-red-400'
      : signal.stage === 'YELLOW'
      ? 'text-amber-400'
      : 'text-emerald-400';

  const activeBg =
    signal.stage === 'ALL_RED'
      ? 'bg-red-500/10 border-red-500/30'
      : signal.stage === 'YELLOW'
      ? 'bg-amber-500/10 border-amber-500/30'
      : 'bg-emerald-500/10 border-emerald-500/30';

  const stats = [
    {
      label: 'Vehicles Generated',
      value: analytics.generatedTotal.toLocaleString(),
      sub: `${snapshot.config.arrivalRates.N + snapshot.config.arrivalRates.S + snapshot.config.arrivalRates.E + snapshot.config.arrivalRates.W} veh/min`,
      icon: Car,
      iconColor: 'text-cyan-400',
      iconBg: 'bg-cyan-500/10 border-cyan-500/20',
    },
    {
      label: 'Vehicles Passed',
      value: analytics.passedTotal.toLocaleString(),
      sub: `Fixed ref: ${analytics.fixedPassedTotal}`,
      icon: CheckCircle2,
      iconColor: 'text-emerald-400',
      iconBg: 'bg-emerald-500/10 border-emerald-500/20',
    },
    {
      label: 'Currently Waiting',
      value: analytics.currentWaiting,
      sub: `${metrics.totalActive} in approach`,
      icon: Hourglass,
      iconColor: 'text-amber-400',
      iconBg: 'bg-amber-500/10 border-amber-500/20',
    },
    {
      label: 'Avg Waiting Time',
      value: `${analytics.avgWaitTime.toFixed(1)}s`,
      sub: analytics.fixedAvgWaitTime > 0 ? `Fixed ref: ${analytics.fixedAvgWaitTime.toFixed(1)}s` : 'Collecting...',
      icon: Clock,
      iconColor: 'text-violet-400',
      iconBg: 'bg-violet-500/10 border-violet-500/20',
    },
    {
      label: 'Active Signal',
      value: signal.stage === 'ALL_RED' ? 'ALL RED' : signal.activePhaseShort,
      sub: signal.isPreempting
        ? `PREEMPTING • ${signal.remaining}s`
        : signal.isClearingHighDensity && signal.stage === 'GREEN'
        ? `CLEARING • ${signal.remaining}s left`
        : `${signal.stage} • ${signal.remaining}s left`,
      icon: Radio,
      iconColor: activeColor,
      iconBg: activeBg,
      valueClass: activeColor,
    },
    {
      label: 'Overall Density',
      value: `${metrics.overallDensity}%`,
      sub: metrics.overallStatus,
      icon: Gauge,
      iconColor: 'text-sky-400',
      iconBg: 'bg-sky-500/10 border-sky-500/20',
      valueStyle: { color: metrics.overallColor },
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
      {stats.map((s) => {
        const Icon = s.icon;
        return (
          <div
            key={s.label}
            className="rounded-xl border border-slate-800/90 bg-[#0c1425]/90 px-3.5 py-3 backdrop-blur-sm transition-colors hover:border-slate-700"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-400 leading-tight">{s.label}</span>
              <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${s.iconBg}`}>
                <Icon className={`h-3.5 w-3.5 ${s.iconColor}`} />
              </div>
            </div>
            <div
              className={`mt-1.5 font-mono text-xl font-bold tracking-tight text-slate-100 ${s.valueClass || ''}`}
              style={s.valueStyle}
            >
              {s.value}
            </div>
            <div className="mt-0.5 text-[10px] font-mono text-slate-500 truncate">{s.sub}</div>
          </div>
        );
      })}
    </div>
  );
}
