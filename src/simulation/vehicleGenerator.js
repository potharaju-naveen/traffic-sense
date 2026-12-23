import { DIRECTIONS, LANE_COORDS, VEHICLE_TYPES } from './constants.js';

/**
 * Deterministic seeded PRNG (Mulberry32) so both the Smart Adaptive simulation
 * and the Shadow Fixed-Time simulation receive the exact same vehicle arrival stream!
 */
export function createSeededRandom(seed = 20261223) {
  let state = seed >>> 0;
  return function rand() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickVehicleType(rand) {
  const r = rand();
  let acc = 0;
  const types = Object.values(VEHICLE_TYPES);
  for (const t of types) {
    acc += t.weight;
    if (r <= acc) return t;
  }
  return VEHICLE_TYPES.car;
}

/**
 * Shared arrival schedule generator so both engines spawn identical vehicles
 * at identical simulation timestamps.
 */
export class SharedVehicleGenerator {
  constructor(seed = 20261223, initialRates = { N: 4, S: 4, E: 34, W: 30 }, initialCounts = null) {
    this.seed = seed;
    this.rand = createSeededRandom(seed);
    this.nextId = 1;
    this.rates = { ...initialRates };
    this.initialCounts = initialCounts ? { ...initialCounts } : null;
    this.nextSpawnAt = { N: 0.4, S: 1.1, E: 0.7, W: 1.6 };
    this.initialized = false;
  }

  reset(seed = this.seed, rates = this.rates, initialCounts = this.initialCounts) {
    this.seed = seed;
    this.rand = createSeededRandom(seed);
    this.nextId = 1;
    this.rates = { ...rates };
    this.initialCounts = initialCounts ? { ...initialCounts } : null;
    this.nextSpawnAt = { N: 0.3, S: 0.8, E: 0.5, W: 1.2 };
    this.initialized = false;
  }

  setRates(rates) {
    this.rates = { ...rates };
  }

  sampleInterval(ratePerMin) {
    if (!ratePerMin || ratePerMin <= 0) return Infinity;
    const lambdaPerSec = ratePerMin / 60;
    // Slight burstiness around exponential inter-arrival time, clamped to feel natural
    const u = Math.max(0.05, 1 - this.rand());
    const exp = -Math.log(u) / lambdaPerSec;
    return Math.max(0.85, Math.min(exp, (1 / lambdaPerSec) * 2.4));
  }

  /**
   * Produces a list of vehicle specs to spawn at simTime.
   * Both smart and fixed-time engines receive deep-cloned specs.
   */
  generateForTime(simTime) {
    const specs = [];

    if (!this.initialized) {
      this.initialized = true;
      // Seed realistic initial vehicles per approach (honors demo initialCounts so N/S=2, E/W=9/8 instantly!)
      DIRECTIONS.forEach((dir) => {
        const rate = this.rates[dir] || 0;
        if (rate <= 0 && !(this.initialCounts && this.initialCounts[dir])) return;
        const count =
          this.initialCounts && this.initialCounts[dir] !== undefined
            ? this.initialCounts[dir]
            : rate >= 24
            ? 4
            : rate >= 14
            ? 2
            : 2;
        for (let i = 0; i < count; i++) {
          const lane = i % 2;
          const row = Math.floor(i / 2);
          const spec = this.createVehicleSpec(dir, simTime, lane);
          // Place staggered down the approach road neatly behind the stop line (distToStop ≈ 333)
          spec.initialProgress = Math.max(15, 290 - row * 56 - lane * 12);
          specs.push(spec);
        }
      });
    }

    DIRECTIONS.forEach((dir) => {
      const rate = this.rates[dir] || 0;
      if (rate <= 0) {
        this.nextSpawnAt[dir] = simTime + 2.0;
        return;
      }
      let guard = 0;
      while (simTime >= this.nextSpawnAt[dir] && guard < 4) {
        specs.push(this.createVehicleSpec(dir, simTime));
        this.nextSpawnAt[dir] = this.nextSpawnAt[dir] + this.sampleInterval(rate);
        guard++;
      }
      // Prevent spawn bursts if rates were lowered/raised from 0
      if (this.nextSpawnAt[dir] < simTime - 1) {
        this.nextSpawnAt[dir] = simTime + this.sampleInterval(rate);
      }
    });

    return specs;
  }

  createVehicleSpec(dir, simTime, forcedLane = null) {
    const vType = pickVehicleType(this.rand);
    const lane = forcedLane !== null ? forcedLane : (this.rand() < 0.48 ? 0 : 1);
    const turnRoll = this.rand();
    let turn = 'straight';
    if (lane === 0 && turnRoll < 0.28) {
      turn = 'left';
    } else if (lane === 1 && turnRoll < 0.30) {
      turn = 'right';
    }

    const color = vType.colors[Math.floor(this.rand() * vType.colors.length)];
    const id = this.nextId++;

    return {
      id,
      type: vType.id,
      direction: dir,
      lane,
      turn,
      length: vType.length,
      width: vType.width,
      maxSpeed: vType.maxSpeed * (0.93 + this.rand() * 0.14),
      accel: vType.accel,
      decel: vType.decel,
      gap: vType.gap,
      pcu: vType.pcu,
      color,
      spawnTime: simTime,
      initialProgress: 0,
    };
  }
}

export function instantiateVehicle(spec) {
  const geo = LANE_COORDS[spec.direction];
  const laneGeo = geo.lanes[spec.lane];
  const curve = geo.exits[spec.turn](spec.lane);

  // Compute approximate quadratic bezier length through the intersection
  const curveLen = estimateBezierLength(curve.p0, curve.p1, curve.p2, 16);

  const distToStop =
    geo.axis === 'y'
      ? Math.abs(laneGeo.stop.y - laneGeo.spawn.y)
      : Math.abs(laneGeo.stop.x - laneGeo.spawn.x);

  const distAfterCurve =
    curve.exitAxis === 'y'
      ? Math.abs(curve.end.y - curve.p2.y)
      : Math.abs(curve.end.x - curve.p2.x);

  const startPos = spec.initialProgress || 0;
  const pose = samplePathPose(geo, laneGeo, curve, distToStop, curveLen, distAfterCurve, startPos);

  return {
    ...spec,
    pathPos: startPos,       // scalar distance along vehicle's full path from spawn
    distToStop,
    curveLen,
    distAfterCurve,
    totalPathLen: distToStop + curveLen + distAfterCurve,
    speed: startPos > 0 ? spec.maxSpeed * 0.55 : spec.maxSpeed * 0.72,
    braking: false,
    waiting: false,
    inIntersection: false,
    passedStopLine: false,
    waitTime: 0,
    stopCount: 0,
    wasStopped: false,
    exitTime: null,
    x: pose.x,
    y: pose.y,
    angle: pose.angle,
    zone: 'approach', // 'approach' | 'intersection' | 'exit'
  };
}

function estimateBezierLength(p0, p1, p2, steps = 16) {
  let len = 0;
  let prev = p0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const curr = {
      x: inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
      y: inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
    };
    len += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    prev = curr;
  }
  return len;
}

export function samplePathPose(geo, laneGeo, curve, distToStop, curveLen, distAfterCurve, s) {
  if (s <= distToStop) {
    if (geo.axis === 'y') {
      return {
        x: laneGeo.fixedCoord,
        y: laneGeo.spawn.y + geo.dir * s,
        angle: geo.dir > 0 ? Math.PI / 2 : -Math.PI / 2,
      };
    }
    return {
      x: laneGeo.spawn.x + geo.dir * s,
      y: laneGeo.fixedCoord,
      angle: geo.dir > 0 ? 0 : Math.PI,
    };
  }

  const sInCurve = s - distToStop;
  if (sInCurve <= curveLen) {
    const t = Math.max(0, Math.min(1, sInCurve / curveLen));
    const inv = 1 - t;
    const x = inv * inv * curve.p0.x + 2 * inv * t * curve.p1.x + t * t * curve.p2.x;
    const y = inv * inv * curve.p0.y + 2 * inv * t * curve.p1.y + t * t * curve.p2.y;
    const dx = 2 * inv * (curve.p1.x - curve.p0.x) + 2 * t * (curve.p2.x - curve.p1.x);
    const dy = 2 * inv * (curve.p1.y - curve.p0.y) + 2 * t * (curve.p2.y - curve.p1.y);
    return { x, y, angle: Math.atan2(dy, dx) };
  }

  const sExit = Math.min(distAfterCurve + 40, sInCurve - curveLen);
  if (curve.exitAxis === 'y') {
    return {
      x: curve.p2.x,
      y: curve.p2.y + curve.exitDir * sExit,
      angle: curve.exitDir > 0 ? Math.PI / 2 : -Math.PI / 2,
    };
  }
  return {
    x: curve.p2.x + curve.exitDir * sExit,
    y: curve.p2.y,
    angle: curve.exitDir > 0 ? 0 : Math.PI,
  };
}
