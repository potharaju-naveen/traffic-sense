export const CANVAS_SIZE = 800;
export const CENTER = 400;

export const ROAD = {
  start: 312,
  end: 488,
  width: 176,
  halfWidth: 88,
  medianWidth: 6,
  curbWidth: 14,
  stopLineOffset: 122, // 400 - 122 = 278, 400 + 122 = 522
  crosswalkStart: 86,  // 400 - 86 = 314 (inside 286..308)
  innerLaneOffset: 24, // 376, 424
  outerLaneOffset: 66, // 334, 466
  boxMin: 278,
  boxMax: 522,
};

export const STOP_LINES = {
  N: 278,
  S: 522,
  E: 522,
  W: 278,
};

export const DIRECTIONS = ['N', 'S', 'E', 'W'];

export const DIRECTION_META = {
  N: { id: 'N', label: 'North', short: 'N', axis: 'NS', heading: 'Southbound', color: '#38bdf8' },
  S: { id: 'S', label: 'South', short: 'S', axis: 'NS', heading: 'Northbound', color: '#818cf8' },
  E: { id: 'E', label: 'East', short: 'E', axis: 'EW', heading: 'Westbound', color: '#34d399' },
  W: { id: 'W', label: 'West', short: 'W', axis: 'EW', heading: 'Eastbound', color: '#fbbf24' },
};

// Lane geometry: lane 0 = inner (left-turn + straight), lane 1 = outer (straight + right-turn)
export const LANE_COORDS = {
  N: {
    axis: 'y',
    dir: 1,
    lanes: [
      { id: 0, fixedCoord: CENTER - ROAD.innerLaneOffset, spawn: { x: 376, y: -55 }, stop: { x: 376, y: 278 }, exitCoord: 376 },
      { id: 1, fixedCoord: CENTER - ROAD.outerLaneOffset, spawn: { x: 334, y: -55 }, stop: { x: 334, y: 278 }, exitCoord: 334 },
    ],
    exits: {
      straight: (lane) => ({
        p0: { x: lane === 0 ? 376 : 334, y: 278 },
        p1: { x: lane === 0 ? 376 : 334, y: 400 },
        p2: { x: lane === 0 ? 376 : 334, y: 522 },
        end: { x: lane === 0 ? 376 : 334, y: 865 },
        exitAxis: 'y',
        exitDir: 1,
      }),
      right: () => ({
        p0: { x: 334, y: 278 },
        p1: { x: 334, y: 334 },
        p2: { x: 278, y: 334 },
        end: { x: -65, y: 334 },
        exitAxis: 'x',
        exitDir: -1,
      }),
      left: () => ({
        p0: { x: 376, y: 278 },
        p1: { x: 376, y: 424 },
        p2: { x: 522, y: 424 },
        end: { x: 865, y: 424 },
        exitAxis: 'x',
        exitDir: 1,
      }),
    },
  },
  S: {
    axis: 'y',
    dir: -1,
    lanes: [
      { id: 0, fixedCoord: CENTER + ROAD.innerLaneOffset, spawn: { x: 424, y: 855 }, stop: { x: 424, y: 522 }, exitCoord: 424 },
      { id: 1, fixedCoord: CENTER + ROAD.outerLaneOffset, spawn: { x: 466, y: 855 }, stop: { x: 466, y: 522 }, exitCoord: 466 },
    ],
    exits: {
      straight: (lane) => ({
        p0: { x: lane === 0 ? 424 : 466, y: 522 },
        p1: { x: lane === 0 ? 424 : 466, y: 400 },
        p2: { x: lane === 0 ? 424 : 466, y: 278 },
        end: { x: lane === 0 ? 424 : 466, y: -65 },
        exitAxis: 'y',
        exitDir: -1,
      }),
      right: () => ({
        p0: { x: 466, y: 522 },
        p1: { x: 466, y: 466 },
        p2: { x: 522, y: 466 },
        end: { x: 865, y: 466 },
        exitAxis: 'x',
        exitDir: 1,
      }),
      left: () => ({
        p0: { x: 424, y: 522 },
        p1: { x: 424, y: 376 },
        p2: { x: 278, y: 376 },
        end: { x: -65, y: 376 },
        exitAxis: 'x',
        exitDir: -1,
      }),
    },
  },
  E: {
    axis: 'x',
    dir: -1,
    lanes: [
      { id: 0, fixedCoord: CENTER - ROAD.innerLaneOffset, spawn: { x: 855, y: 376 }, stop: { x: 522, y: 376 }, exitCoord: 376 },
      { id: 1, fixedCoord: CENTER - ROAD.outerLaneOffset, spawn: { x: 855, y: 334 }, stop: { x: 522, y: 334 }, exitCoord: 334 },
    ],
    exits: {
      straight: (lane) => ({
        p0: { x: 522, y: lane === 0 ? 376 : 334 },
        p1: { x: 400, y: lane === 0 ? 376 : 334 },
        p2: { x: 278, y: lane === 0 ? 376 : 334 },
        end: { x: -65, y: lane === 0 ? 376 : 334 },
        exitAxis: 'x',
        exitDir: -1,
      }),
      right: () => ({
        p0: { x: 522, y: 334 },
        p1: { x: 466, y: 334 },
        p2: { x: 466, y: 278 },
        end: { x: 466, y: -65 },
        exitAxis: 'y',
        exitDir: -1,
      }),
      left: () => ({
        p0: { x: 522, y: 376 },
        p1: { x: 376, y: 376 },
        p2: { x: 376, y: 522 },
        end: { x: 376, y: 865 },
        exitAxis: 'y',
        exitDir: 1,
      }),
    },
  },
  W: {
    axis: 'x',
    dir: 1,
    lanes: [
      { id: 0, fixedCoord: CENTER + ROAD.innerLaneOffset, spawn: { x: -55, y: 424 }, stop: { x: 278, y: 424 }, exitCoord: 424 },
      { id: 1, fixedCoord: CENTER + ROAD.outerLaneOffset, spawn: { x: -55, y: 466 }, stop: { x: 278, y: 466 }, exitCoord: 466 },
    ],
    exits: {
      straight: (lane) => ({
        p0: { x: 278, y: lane === 0 ? 424 : 466 },
        p1: { x: 400, y: lane === 0 ? 424 : 466 },
        p2: { x: 522, y: lane === 0 ? 424 : 466 },
        end: { x: 865, y: lane === 0 ? 424 : 466 },
        exitAxis: 'x',
        exitDir: 1,
      }),
      right: () => ({
        p0: { x: 278, y: 466 },
        p1: { x: 334, y: 466 },
        p2: { x: 334, y: 522 },
        end: { x: 334, y: 865 },
        exitAxis: 'y',
        exitDir: 1,
      }),
      left: () => ({
        p0: { x: 278, y: 424 },
        p1: { x: 424, y: 424 },
        p2: { x: 424, y: 278 },
        end: { x: 424, y: -65 },
        exitAxis: 'y',
        exitDir: -1,
      }),
    },
  },
};

export const VEHICLE_TYPES = {
  car: {
    id: 'car',
    label: 'Car',
    weight: 0.54,
    length: 30,
    width: 15,
    maxSpeed: 108,
    accel: 92,
    decel: 155,
    gap: 10,
    pcu: 1.0,
    colors: ['#38bdf8', '#e2e8f0', '#a78bfa', '#f43f5e', '#34d399', '#fbbf24', '#60a5fa', '#cbd5e1'],
  },
  motorcycle: {
    id: 'motorcycle',
    label: 'Motorcycle',
    weight: 0.22,
    length: 19,
    width: 8,
    maxSpeed: 122,
    accel: 125,
    decel: 175,
    gap: 8,
    pcu: 0.5,
    colors: ['#f97316', '#22d3ee', '#facc15', '#f43f5e', '#a3e635'],
  },
  bus: {
    id: 'bus',
    label: 'Bus',
    weight: 0.11,
    length: 50,
    width: 18,
    maxSpeed: 82,
    accel: 54,
    decel: 115,
    gap: 12,
    pcu: 2.5,
    colors: ['#f59e0b', '#06b6d4', '#10b981'],
  },
  truck: {
    id: 'truck',
    label: 'Truck',
    weight: 0.13,
    length: 44,
    width: 17,
    maxSpeed: 76,
    accel: 48,
    decel: 110,
    gap: 12,
    pcu: 2.2,
    colors: ['#64748b', '#94a3b8', '#475569', '#0ea5e9'],
  },
};

export const SCENARIOS = {
  low: {
    id: 'low',
    name: 'Low Traffic',
    description: 'Off-peak free-flow conditions with light arrivals across all corridors.',
    rates: { N: 8, S: 8, E: 7, W: 7 }, // vehicles per minute per direction
    badgeColor: '#10b981',
  },
  medium: {
    id: 'medium',
    name: 'Medium Traffic',
    description: 'Typical daytime urban volume with periodic asymmetric surges.',
    rates: { N: 18, S: 16, E: 15, W: 14 },
    badgeColor: '#f59e0b',
  },
  high: {
    id: 'high',
    name: 'High Traffic',
    description: 'Peak rush-hour demand pushing approaches toward saturation.',
    rates: { N: 32, S: 28, E: 26, W: 22 },
    badgeColor: '#ef4444',
  },
  demo_ew: {
    id: 'demo_ew',
    name: 'AI Demo (E/W Heavy)',
    description: 'North & South have only ~2 vehicles while East & West are heavily congested — watch the AI skip South and clear East/West first!',
    rates: { N: 4, S: 4, E: 34, W: 30 },
    initialCounts: { N: 2, S: 2, E: 9, W: 8 },
    badgeColor: '#a855f7',
  },
  custom: {
    id: 'custom',
    name: 'Custom Traffic',
    description: 'Independently configure vehicle arrival rates for each direction.',
    rates: { N: 28, S: 12, E: 24, W: 10 },
    badgeColor: '#22d3ee',
  },
};

export const DENSITY_TIERS = [
  { key: 'LOW', label: 'LOW', min: 0, max: 30, greenDuration: 15, color: '#10b981', bgClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', barClass: 'bg-emerald-500' },
  { key: 'MEDIUM', label: 'MEDIUM', min: 31, max: 60, greenDuration: 25, color: '#f59e0b', bgClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30', barClass: 'bg-amber-500' },
  { key: 'HIGH', label: 'HIGH', min: 61, max: 85, greenDuration: 35, color: '#f97316', bgClass: 'bg-orange-500/15 text-orange-400 border-orange-500/30', barClass: 'bg-orange-500' },
  { key: 'VERY HIGH', label: 'VERY HIGH', min: 86, max: 100, greenDuration: 45, color: '#ef4444', bgClass: 'bg-red-500/15 text-red-400 border-red-500/30', barClass: 'bg-red-500' },
];

export const PHASE_CONFIGS = {
  four_phase: {
    id: 'four_phase',
    name: 'AI Smart Skip (N / S / E / W)',
    description: 'Detects every vehicle per road independently. Instead of blind N→S→E→W order, skips low-count roads (e.g. South with 2 cars) and clears the busiest road first!',
    phases: [
      { id: 'N', label: 'North', short: 'NORTH', directions: ['N'], conflictsWith: ['S', 'E', 'W'] },
      { id: 'S', label: 'South', short: 'SOUTH', directions: ['S'], conflictsWith: ['N', 'E', 'W'] },
      { id: 'E', label: 'East', short: 'EAST', directions: ['E'], conflictsWith: ['N', 'S', 'W'] },
      { id: 'W', label: 'West', short: 'WEST', directions: ['W'], conflictsWith: ['N', 'S', 'E'] },
    ],
  },
  two_phase: {
    id: 'two_phase',
    name: '2-Phase Compatible (NS / EW)',
    description: 'Opposing approaches move together simultaneously. Left turns yield safely to oncoming traffic.',
    phases: [
      { id: 'NS', label: 'North–South', short: 'N-S', directions: ['N', 'S'], conflictsWith: ['EW'] },
      { id: 'EW', label: 'East–West', short: 'E-W', directions: ['E', 'W'], conflictsWith: ['NS'] },
    ],
  },
};

export const DEFAULT_CONFIG = {
  roadCapacity: 14,          // waiting vehicles per direction = 100% density
  minGreenTime: 7,           // seconds (fast safe response for auto-clearing)
  maxGreenTime: 50,          // seconds (allows flushing heavy jams safely)
  maxWaitTime: 65,           // seconds (starvation protection)
  yellowDuration: 3,         // seconds
  allRedDuration: 2,         // seconds
  fixedGreenDuration: 30,    // seconds (baseline fixed-time shadow controller)
  preemptThreshold: 50,      // % density where auto-clear preemption triggers
  preemptMode: 'instant',    // 'instant' | 'balanced'
  phaseMode: 'four_phase',   // default: AI Smart Skip individual direction control!
  controlMode: 'auto',       // fully automated density-based control
  speed: 1,                  // 0.5 | 1 | 2 | 4
  scenario: 'demo_ew',
  arrivalRates: { ...SCENARIOS.demo_ew.rates },
  showSensors: true,
  showPhaseArrows: true,
  showHeatStrips: true,
  showDetectionBoxes: true,
};

export function classifyDensity(density) {
  if (density <= 30) return DENSITY_TIERS[0];
  if (density <= 60) return DENSITY_TIERS[1];
  if (density <= 85) return DENSITY_TIERS[2];
  return DENSITY_TIERS[3];
}

export function getSuggestedGreenDuration(density, minGreen = 12, maxGreen = 48) {
  const tier = classifyDensity(density);
  return Math.max(minGreen, Math.min(maxGreen, tier.greenDuration));
}
