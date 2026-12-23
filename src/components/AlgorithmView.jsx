import React from 'react';
import { Cpu, ShieldCheck, SlidersHorizontal, Terminal, ArrowRightLeft } from 'lucide-react';
import { DENSITY_TIERS, PHASE_CONFIGS } from '../simulation/constants.js';

export default function AlgorithmView({ snapshot, onUpdateConfig }) {
  if (!snapshot) return null;
  const { config, signal } = snapshot;

  const sliderItem = (label, key, min, max, step, unit, helper) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-300">{label}</span>
        <span className="font-mono font-bold text-cyan-300">
          {config[key]}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={config[key]}
        onChange={(e) => onUpdateConfig({ [key]: Number(e.target.value) })}
        className="cmd-slider w-full"
      />
      {helper && <p className="text-[10px] text-slate-500">{helper}</p>}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Autonomous High-Density Clearing Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-orange-500/30 bg-[#0d1527]/90 p-4">
          <div className="text-[11px] font-mono text-orange-300 uppercase">High-Density Preemptions</div>
          <div className="font-mono text-2xl font-bold text-slate-100 mt-1">{signal.preemptCount ?? 0}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Times green switched early to clear a jam</div>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-[#0d1527]/90 p-4">
          <div className="text-[11px] font-mono text-emerald-300 uppercase">Dynamic Green Extensions</div>
          <div className="font-mono text-2xl font-bold text-slate-100 mt-1">{signal.extensionCount ?? 0}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Auto +8s bursts to flush remaining queues</div>
        </div>
        <div className="rounded-xl border border-cyan-500/30 bg-[#0d1527]/90 p-4">
          <div className="text-[11px] font-mono text-cyan-300 uppercase">Auto Response Profile</div>
          <div className="flex gap-2 mt-2">
            {['instant', 'balanced'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateConfig({ preemptMode: mode })}
                className={`flex-1 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase cursor-pointer transition-all ${
                  config.preemptMode === mode
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode === 'instant' ? 'Instant Clear' : 'Balanced'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Phase Mode Selection */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-5">
        <div className="flex items-center gap-2 mb-3">
          <ArrowRightLeft className="h-4 w-4 text-cyan-400" />
          <h2 className="text-base font-bold text-slate-100">Configurable Signal Phases & Conflict Rules</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Object.values(PHASE_CONFIGS).map((pc) => {
            const active = config.phaseMode === pc.id;
            return (
              <button
                key={pc.id}
                type="button"
                onClick={() => onUpdateConfig({ phaseMode: pc.id })}
                className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/10 shadow-[0_0_20px_rgba(34,211,238,0.12)]'
                    : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-sm font-semibold text-slate-100">{pc.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                      active ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {active ? 'ACTIVE' : 'SELECT'}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{pc.description}</p>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {pc.phases.map((p) => (
                    <span
                      key={p.id}
                      className="rounded border border-slate-700 bg-slate-950/70 px-2 py-0.5 font-mono text-[10px] text-slate-300"
                    >
                      {p.id}: {p.directions.join('+')}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Priority Scoring Table + Timing Parameters */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-100">Live Adaptive Priority Matrix</h3>
            </div>
            <span className="font-mono text-[10px] text-slate-400">
              Safe cycle: Green → Yellow ({config.yellowDuration}s) → All-Red ({config.allRedDuration}s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-3">Phase</th>
                  <th className="py-2 px-3">Waiting</th>
                  <th className="py-2 px-3">Max Density</th>
                  <th className="py-2 px-3">Max Wait</th>
                  <th className="py-2 px-3">Idle Time</th>
                  <th className="py-2 px-3">Priority Score</th>
                  <th className="py-2 pl-3 text-right">Alloc. Green</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {(signal.priorityTable || []).map((row) => (
                  <tr key={row.phaseId} className={row.isActive ? 'bg-emerald-500/5' : ''}>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2 font-sans font-semibold text-slate-100">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            row.isActive ? 'bg-emerald-400 signal-glow-green' : 'bg-slate-600'
                          }`}
                        />
                        {row.label}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-200">{row.totalWaiting} veh</td>
                    <td className="py-2.5 px-3">
                      <span style={{ color: row.tierColor }} className="font-bold">
                        {row.maxDensity}%
                      </span>{' '}
                      <span className="text-[10px] text-slate-500">{row.tier}</span>
                    </td>
                    <td className={`py-2.5 px-3 ${row.starving ? 'text-red-400 font-bold' : 'text-slate-300'}`}>
                      {row.maxWait}s {row.starving ? '⚠' : ''}
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">{row.timeSinceServed}s</td>
                    <td className="py-2.5 px-3 font-bold text-cyan-300">{row.score}</td>
                    <td className="py-2.5 pl-3 text-right text-emerald-300 font-bold">{row.suggestedGreen}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Green-Light Duration Tiers */}
          <div className="mt-5 pt-4 border-t border-slate-800/80">
            <h4 className="text-xs font-semibold text-slate-300 mb-2.5 flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
              Density Classification & Green-Time Allocation Rules
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {DENSITY_TIERS.map((tier) => (
                <div key={tier.key} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-mono font-bold" style={{ color: tier.color }}>
                      {tier.label}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {tier.min}–{tier.max}%
                    </span>
                  </div>
                  <div className="font-mono text-lg font-bold text-slate-100">
                    {Math.max(config.minGreenTime, Math.min(config.maxGreenTime, tier.greenDuration))}s
                  </div>
                  <div className="text-[10px] text-slate-500">target green</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tunable Algorithm Sliders */}
        <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-100">Controller Parameters</h3>
          </div>

          {sliderItem('High-Density Clear Threshold', 'preemptThreshold', 40, 85, 5, '%', 'Density where auto-preemption & green extension activate.')}
          {sliderItem('Road Capacity', 'roadCapacity', 6, 24, 1, ' veh', 'Vehicles per direction equal to 100% density.')}
          {sliderItem('Minimum Green Time', 'minGreenTime', 6, 25, 1, 's', 'Prevents rapid signal flicker.')}
          {sliderItem('Maximum Green Time', 'maxGreenTime', 25, 70, 1, 's', 'Prevents one direction monopolizing green.')}
          {sliderItem('Max Waiting Threshold', 'maxWaitTime', 30, 120, 5, 's', 'Starvation guard promotes overdue phases.')}
          {sliderItem('Yellow Transition', 'yellowDuration', 2, 6, 1, 's', 'Amber warning before red.')}
          {sliderItem('All-Red Clearance', 'allRedDuration', 1, 5, 1, 's', 'Safety buffer so box clears completely.')}
          {sliderItem('Fixed-Time Reference', 'fixedGreenDuration', 15, 50, 5, 's', 'Green duration for shadow comparison engine.')}
        </div>
      </div>

      {/* Live Decision Log */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-5">
        <div className="flex items-center gap-2 mb-3">
          <Terminal className="h-4 w-4 text-cyan-400" />
          <h3 className="text-sm font-semibold text-slate-100">Real-Time Algorithm Decision Log</h3>
        </div>
        <div className="max-h-56 overflow-y-auto space-y-1.5 font-mono text-[11px] pr-1">
          {(signal.decisionLog || []).map((entry) => (
            <div
              key={entry.id}
              className="flex items-start gap-3 rounded-lg border border-slate-800/70 bg-slate-950/60 px-3 py-2"
            >
              <span className="text-cyan-400 shrink-0">
                [{String(Math.floor(entry.simTime / 60)).padStart(2, '0')}:
                {String(Math.floor(entry.simTime % 60)).padStart(2, '0')}]
              </span>
              <span className="text-slate-300">{entry.message}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
