import React, { useState } from 'react';
import {
  Wrench,
  Cpu,
  Camera,
  Radio,
  Lightbulb,
  Monitor,
  Zap,
  ShieldAlert,
  ArrowRight,
  CheckCircle2,
  Layers,
  Cable,
  IndianRupee,
} from 'lucide-react';

const ARCH_STAGES = [
  {
    title: 'Detection Layer',
    subtitle: 'Counts vehicles per lane',
    items: ['Overhead USB/CSI Camera (AI)', 'or IR / HC-SR04 Sensors (Budget)'],
    icon: Camera,
    color: 'text-cyan-400',
    border: 'border-cyan-500/35 bg-cyan-500/10',
  },
  {
    title: 'Edge Controller',
    subtitle: 'Runs density & skip logic',
    items: ['Raspberry Pi 5 / Jetson (CV)', 'or Arduino Mega / ESP32'],
    icon: Cpu,
    color: 'text-violet-400',
    border: 'border-violet-500/35 bg-violet-500/10',
  },
  {
    title: 'Driver & Power',
    subtitle: 'Safe current switching',
    items: ['220Ω–330Ω Resistors (LEDs)', 'MOSFET / Relay Module (12V)'],
    icon: Zap,
    color: 'text-amber-400',
    border: 'border-amber-500/35 bg-amber-500/10',
  },
  {
    title: 'Signal Heads',
    subtitle: 'Physical 4-way lights',
    items: ['12× R/Y/G LED Modules', '4× TM1637 Countdown Displays'],
    icon: Lightbulb,
    color: 'text-emerald-400',
    border: 'border-emerald-500/35 bg-emerald-500/10',
  },
  {
    title: 'Live Dashboard',
    subtitle: 'Telemetry & analytics',
    items: ['Wi-Fi / MQTT / WebSocket', 'Sends counts to Traffic Sense UI'],
    icon: Monitor,
    color: 'text-sky-400',
    border: 'border-sky-500/35 bg-sky-500/10',
  },
];

const BOM_ITEMS = [
  {
    tier: 'budget',
    category: 'Controller',
    name: 'Arduino Mega 2560 (or ESP32 DevKit)',
    qty: '1',
    purpose: 'Runs adaptive timing, empty-road switching & pin control for all 4 roads (Mega has 54 GPIO pins).',
    costInr: '₹650 – ₹1,100',
    costUsd: '$8 – $14',
  },
  {
    tier: 'budget',
    category: 'Sensors',
    name: 'IR Obstacle / HC-SR04 Ultrasonic Sensors',
    qty: '8 (2 per road)',
    purpose: 'Near & far sensors per approach detect queue presence (LOW / MEDIUM / HIGH density).',
    costInr: '₹400 – ₹750',
    costUsd: '$5 – $9',
  },
  {
    tier: 'ai',
    category: 'Compute',
    name: 'Raspberry Pi 5 (4GB/8GB) or Jetson Orin Nano',
    qty: '1',
    purpose: 'Runs Python + OpenCV + YOLOv8/YOLO11 for real-time vehicle classification & counting.',
    costInr: '₹6,000 – ₹18,000',
    costUsd: '$70 – $220',
  },
  {
    tier: 'ai',
    category: 'Vision',
    name: 'Wide-Angle Overhead USB Camera (1080p)',
    qty: '1 (or 4× lane cams)',
    purpose: 'Single overhead camera mounted above a tabletop intersection can monitor all 4 directions simultaneously.',
    costInr: '₹1,200 – ₹3,500',
    costUsd: '$15 – $42',
  },
  {
    tier: 'ai',
    category: 'I/O Bridge',
    name: 'ESP32 / Arduino Uno (via USB Serial)',
    qty: '1',
    purpose: 'Receives JSON signal commands from Pi/Jetson and safely drives the LEDs/displays.',
    costInr: '₹450 – ₹700',
    costUsd: '$5 – $9',
  },
  {
    tier: 'both',
    category: 'Signals',
    name: 'Traffic Light LED Modules (Red/Yellow/Green)',
    qty: '4 modules (12 LEDs)',
    purpose: 'One 3-LED signal head per direction (North, South, East, West).',
    costInr: '₹240 – ₹500',
    costUsd: '$3 – $6',
  },
  {
    tier: 'both',
    category: 'Displays',
    name: 'TM1637 4-Digit 7-Segment LED Displays',
    qty: '4',
    purpose: 'Shows live countdown timer beside each physical traffic signal head.',
    costInr: '₹320 – ₹480',
    costUsd: '$4 – $6',
  },
  {
    tier: 'both',
    category: 'Electronics',
    name: '220Ω–330Ω Resistors + Breadboard + Jumper Wires',
    qty: '1 kit',
    purpose: 'Limits LED current to protect microcontroller pins and simplifies clean wiring.',
    costInr: '₹250 – ₹400',
    costUsd: '$3 – $5',
  },
  {
    tier: 'both',
    category: 'Power',
    name: '5V 3A–5A Regulated Power Adapter + Barrel Jack',
    qty: '1',
    purpose: 'Prevents brownouts when all 4 displays, sensors, and LEDs switch simultaneously.',
    costInr: '₹350 – ₹650',
    costUsd: '$4 – $8',
  },
  {
    tier: 'both',
    category: 'Structure',
    name: 'Foamboard / Sunboard / Acrylic Base + Poles',
    qty: '1 (60×60 cm)',
    purpose: 'Tabletop 4-way road layout with painted lane markings, zebra crossings & signal gantries.',
    costInr: '₹400 – ₹900',
    costUsd: '$5 – $11',
  },
  {
    tier: 'both',
    category: 'Demo Props',
    name: 'Miniature Toy Cars, Bikes, Buses & Trucks',
    qty: '12 – 20',
    purpose: 'Place on approaches during live demo to trigger sensors or camera detections.',
    costInr: '₹300 – ₹600',
    costUsd: '$4 – $7',
  },
  {
    tier: 'ai',
    category: 'Full-Scale Only',
    name: '4-Channel Relay / MOSFET Module (12V/230V)',
    qty: '3 – 4',
    purpose: 'Required only if upgrading from 5V LEDs to high-brightness 12V outdoor signal lamps.',
    costInr: '₹350 – ₹600',
    costUsd: '$4 – $8',
  },
];

const PIN_MAP = [
  { dir: 'North (N)', red: 'D2', yellow: 'D3', green: 'D4', sensorNear: 'D22', sensorFar: 'D23', display: 'D30 (CLK) / D31 (DIO)' },
  { dir: 'South (S)', red: 'D5', yellow: 'D6', green: 'D7', sensorNear: 'D24', sensorFar: 'D25', display: 'D32 (CLK) / D33 (DIO)' },
  { dir: 'East (E)', red: 'D8', yellow: 'D9', green: 'D10', sensorNear: 'D26', sensorFar: 'D27', display: 'D34 (CLK) / D35 (DIO)' },
  { dir: 'West (W)', red: 'D11', yellow: 'D12', green: 'D13', sensorNear: 'D28', sensorFar: 'D29', display: 'D36 (CLK) / D37 (DIO)' },
];

const BUILD_STEPS = [
  {
    step: '01',
    title: 'Build the 4-Way Intersection Base',
    desc: 'Cut a 60×60 cm sunboard/acrylic sheet. Paint dark grey roads, white lane dividers, stop lines, and zebra crosswalks matching the 2D layout.',
  },
  {
    step: '02',
    title: 'Mount Signal Gantries & Countdown Displays',
    desc: 'Install 4 corner poles using thin PVC pipes or wooden dowels. Wire R/Y/G LEDs through 220Ω–330Ω resistors and glue TM1637 displays beside each signal.',
  },
  {
    step: '03',
    title: 'Install Detection Sensors or Overhead Camera',
    desc: 'Budget build: place 2 IR/HC-SR04 sensors per road (stop-line + mid-queue). AI build: mount a wide-angle USB camera ~65 cm directly above the center.',
  },
  {
    step: '04',
    title: 'Port the Adaptive Signal Logic to Firmware',
    desc: 'Implement the same state machine: Green → Yellow (3s) → All-Red (2s) → Next Green, plus skip-low-count ranking and instant empty-road switching.',
  },
  {
    step: '05',
    title: 'Connect Real-Time Telemetry (Optional)',
    desc: 'Send JSON counts (`{"N":2,"S":2,"E":9,"W":8}`) over WebSocket or MQTT from ESP32/Raspberry Pi to mirror physical state on your dashboard.',
  },
  {
    step: '06',
    title: 'Test Asymmetric & Empty-Road Cases',
    desc: 'Place 2 toy cars on N/S and 8+ on E/W. Confirm the controller skips South after North, clears East/West first, and switches immediately once a road clears.',
  },
];

const SOFTWARE_MAPPING = [
  { sim: 'vehicleGenerator.js', hw: 'Real road traffic / toy vehicles entering sensors' },
  { sim: 'queueAndDensity.js', hw: 'OpenCV + YOLO bounding-box counter or IR/HC-SR04 sensor array' },
  { sim: 'signalController.js', hw: 'Arduino / ESP32 / Raspberry Pi scheduling firmware' },
  { sim: 'IntersectionCanvas.jsx', hw: 'Physical R/Y/G LED signal heads + TM1637 countdown displays' },
  { sim: 'analyticsEngine.js', hw: 'Cloud DB / InfluxDB / MQTT live telemetry dashboard' },
];

export default function HardwareGuideView() {
  const [tierFilter, setTierFilter] = useState('all'); // 'all' | 'budget' | 'ai'

  const filteredBom = BOM_ITEMS.filter((item) => {
    if (tierFilter === 'all') return true;
    return item.tier === 'both' || item.tier === tierFilter;
  });

  return (
    <div className="space-y-5">
      {/* Intro Hero Banner */}
      <div className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-[#0e1a32] via-[#0b1324] to-[#08101e] p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300 mb-2">
              <Wrench className="h-3 w-3" />
              Informational Blueprint • No Hardware Connected to Simulator
            </div>
            <h2 className="text-xl font-bold text-slate-100">
              How to Build This Smart Traffic System Physically
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
              A complete engineering guide covering recommended components, estimated costs, microcontroller pin mapping, architecture, and step-by-step assembly to turn this software simulation into a working physical prototype.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 shrink-0 font-mono text-center">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
              <div className="text-[10px] text-emerald-300 uppercase">Budget Sensor Build</div>
              <div className="text-base font-bold text-slate-100 mt-0.5">₹2.5k – ₹4.5k</div>
              <div className="text-[10px] text-slate-400">~$30 – $55</div>
            </div>
            <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2.5">
              <div className="text-[10px] text-violet-300 uppercase">AI Camera Build</div>
              <div className="text-base font-bold text-slate-100 mt-0.5">₹9k – ₹22k</div>
              <div className="text-[10px] text-slate-400">~$110 – $265</div>
            </div>
          </div>
        </div>
      </div>

      {/* Physical System Architecture Flow */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/92 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Layers className="h-4 w-4 text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-100">Physical Hardware Architecture Pipeline</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-stretch">
          {ARCH_STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            return (
              <div key={stage.title} className="relative flex items-stretch">
                <div className={`flex-1 rounded-xl border p-3.5 ${stage.border}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className={`h-4 w-4 shrink-0 ${stage.color}`} />
                    <span className="text-xs font-bold text-slate-100">{stage.title}</span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 mb-2">{stage.subtitle}</div>
                  <ul className="space-y-1 text-[11px] text-slate-200">
                    {stage.items.map((item) => (
                      <li key={item} className="leading-snug">• {item}</li>
                    ))}
                  </ul>
                </div>
                {idx < ARCH_STAGES.length - 1 && (
                  <ArrowRight className="hidden md:block h-4 w-4 text-slate-600 self-center -mx-1.5 shrink-0 z-10" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bill of Materials (BOM) */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/92 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-100">Recommended Components & Bill of Materials (BOM)</h3>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/80 p-0.5 text-xs font-semibold">
            {[
              { id: 'all', label: 'All Components' },
              { id: 'budget', label: 'Budget Sensor Build' },
              { id: 'ai', label: 'AI Vision Build' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTierFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 transition-all cursor-pointer ${
                  tierFilter === tab.id
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3">Component</th>
                <th className="py-2 px-3">Build Type</th>
                <th className="py-2 px-3">Qty</th>
                <th className="py-2 px-3">Role in System</th>
                <th className="py-2 pl-3 text-right">Est. Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredBom.map((item) => (
                <tr key={item.name} className="hover:bg-slate-800/25 transition-colors">
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-slate-100">{item.name}</div>
                    <div className="text-[10px] font-mono text-slate-500">{item.category}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        item.tier === 'ai'
                          ? 'border-violet-500/35 bg-violet-500/12 text-violet-300'
                          : item.tier === 'budget'
                          ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
                          : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                      }`}
                    >
                      {item.tier === 'both' ? 'Shared' : item.tier === 'ai' ? 'AI Vision' : 'Budget'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-200 whitespace-nowrap">{item.qty}</td>
                  <td className="py-2.5 px-3 text-slate-400 max-w-md">{item.purpose}</td>
                  <td className="py-2.5 pl-3 text-right font-mono whitespace-nowrap">
                    <div className="text-emerald-300 font-semibold">{item.costInr}</div>
                    <div className="text-[10px] text-slate-500">{item.costUsd}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pin Mapping + Software-to-Hardware Equivalence */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/92 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Cable className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-slate-100">Sample Arduino Mega 2560 Pin Mapping</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11px] font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase">
                  <th className="py-2 pr-2">Direction</th>
                  <th className="py-2 px-2 text-red-400">R</th>
                  <th className="py-2 px-2 text-amber-400">Y</th>
                  <th className="py-2 px-2 text-emerald-400">G</th>
                  <th className="py-2 px-2 text-cyan-400">Sensors</th>
                  <th className="py-2 pl-2">Countdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-200">
                {PIN_MAP.map((row) => (
                  <tr key={row.dir}>
                    <td className="py-2 pr-2 font-sans font-semibold text-slate-100">{row.dir}</td>
                    <td className="py-2 px-2">{row.red}</td>
                    <td className="py-2 px-2">{row.yellow}</td>
                    <td className="py-2 px-2">{row.green}</td>
                    <td className="py-2 px-2 text-cyan-300">{row.sensorNear}, {row.sensorFar}</td>
                    <td className="py-2 pl-2 text-slate-400 text-[10px]">{row.display}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500 mt-3">
            Always place a <span className="font-mono text-slate-300">220Ω–330Ω</span> resistor in series with each LED and share a common <span className="font-mono text-slate-300">GND</span> between the controller, sensors, and external 5V power supply.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/92 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Radio className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">How This Simulation Maps to Real Hardware</h3>
          </div>
          <div className="space-y-2.5">
            {SOFTWARE_MAPPING.map((m) => (
              <div
                key={m.sim}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3.5 py-2.5 text-xs"
              >
                <span className="font-mono font-semibold text-cyan-300 shrink-0">{m.sim}</span>
                <ArrowRight className="hidden sm:block h-3.5 w-3.5 text-slate-600 shrink-0" />
                <span className="text-slate-300 sm:text-right">{m.hw}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Step-by-Step Build Guide */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0c1425]/92 p-5">
        <div className="flex items-center gap-2 mb-4">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-100">Step-by-Step Physical Prototype Build Guide</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {BUILD_STEPS.map((s) => (
            <div key={s.step} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="font-mono text-xs font-bold text-cyan-400 mb-1">STEP {s.step}</div>
              <h4 className="text-sm font-semibold text-slate-100 mb-1">{s.title}</h4>
              <p className="text-xs text-slate-400 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Engineering Safety & Real-World Deployment Notes */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-slate-300">
            <div className="font-bold text-amber-300">Safety & Real-World Deployment Notes</div>
            <p>
              • <strong>Fail-Safe Interlock:</strong> Always include a hardware/watchdog rule that forces <span className="font-mono text-red-300">ALL-RED</span> if the camera, sensor, or controller stalls — never allow conflicting green signals simultaneously.
            </p>
            <p>
              • <strong>Power Isolation:</strong> Never power relays, 12V lamps, or 4 displays directly from the microcontroller's 5V pin; use a dedicated 5V/12V external supply with common ground.
            </p>
            <p>
              • <strong>Real Street Deployment:</strong> Full-scale outdoor intersections additionally require IP65 weatherproof enclosures, certified LED traffic lanterns, surge protection, UPS backup, thermal cameras/radar for fog or night conditions, and municipal compliance.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
