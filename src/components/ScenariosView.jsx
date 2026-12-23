import React from 'react';
import { Sliders, CheckCircle2, ArrowDown, ArrowUp, ArrowLeft, ArrowRight, Eye } from 'lucide-react';
import { SCENARIOS, DIRECTION_META } from '../simulation/constants.js';

const ICONS = { N: ArrowDown, S: ArrowUp, E: ArrowLeft, W: ArrowRight };

export default function ScenariosView({ snapshot, onSelectScenario, onSetRate, onUpdateConfig }) {
  if (!snapshot) return null;
  const { config } = snapshot;
  const totalRate = Object.values(config.arrivalRates).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      {/* Scenario Selection Cards */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-5">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-100">Traffic Demand Scenarios</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Switch scenarios dynamically while running — changes apply seamlessly to both the Smart Adaptive and Fixed-Time shadow simulations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {Object.values(SCENARIOS).map((sc) => {
            const active = config.scenario === sc.id;
            const sum = Object.values(sc.rates).reduce((a, b) => a + b, 0);
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSelectScenario(sc.id)}
                className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/10 shadow-[0_0_24px_rgba(34,211,238,0.12)]'
                    : 'border-slate-800 bg-slate-900/55 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: sc.badgeColor, boxShadow: `0 0 10px ${sc.badgeColor}` }}
                  />
                  {active && <CheckCircle2 className="h-4 w-4 text-cyan-400" />}
                </div>
                <h3 className="text-sm font-bold text-slate-100">{sc.name}</h3>
                <p className="text-xs text-slate-400 mt-1 min-h-[34px]">{sc.description}</p>
                <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between font-mono text-[11px]">
                  <span className="text-slate-500">Total inflow</span>
                  <span className="text-slate-200 font-semibold">
                    {sc.id === 'custom' && active ? totalRate : sum} veh/min
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Independent Per-Direction Arrival Rate Controls */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-100">Custom Per-Direction Vehicle Generation Rates</h3>
          </div>
          <span className="font-mono text-xs text-cyan-300 bg-cyan-500/10 border border-cyan-500/25 px-2.5 py-1 rounded-lg">
            Combined: {totalRate} veh/min
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {['N', 'S', 'E', 'W'].map((dir) => {
            const meta = DIRECTION_META[dir];
            const Icon = ICONS[dir];
            const rate = config.arrivalRates[dir];
            return (
              <div key={dir} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900"
                      style={{ color: meta.color }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-100">{meta.label} Road</div>
                      <div className="text-[10px] font-mono text-slate-500">{meta.heading}</div>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-lg font-bold text-slate-100">{rate}</span>
                    <span className="text-[10px] text-slate-400"> veh/min</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  step={1}
                  value={rate}
                  onChange={(e) => onSetRate(dir, Number(e.target.value))}
                  className="cmd-slider w-full"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1.5">
                  <span>0 (None)</span>
                  <span>15 (Med)</span>
                  <span>30 (High)</span>
                  <span>45 (Surge)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Visual Overlay Options */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/90 p-5">
        <div className="flex items-center gap-2 mb-3">
          <Eye className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-slate-100">Intersection Visualization Overlays</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { key: 'showDetectionBoxes', label: 'AI Detection & Radar', desc: 'Show bounding brackets and scanner sweep beams' },
            { key: 'showSensors', label: 'Induction-Loop Sensors', desc: 'Show road sensor pads behind stop lines' },
            { key: 'showPhaseArrows', label: 'Active Phase Flow Arrows', desc: 'Highlight permitted travel corridors' },
            { key: 'showHeatStrips', label: 'Density Heat Strips', desc: 'Color-coded congestion bars along curbs' },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => onUpdateConfig({ [opt.key]: !config[opt.key] })}
              className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                config[opt.key]
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-slate-800 bg-slate-900/50'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-slate-100">{opt.label}</span>
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    config[opt.key] ? 'bg-emerald-400 signal-glow-green' : 'bg-slate-600'
                  }`}
                />
              </div>
              <p className="text-[11px] text-slate-400">{opt.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
