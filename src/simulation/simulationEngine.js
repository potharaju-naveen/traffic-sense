import { DEFAULT_CONFIG, DIRECTIONS, SCENARIOS } from './constants.js';
import { SharedVehicleGenerator, instantiateVehicle } from './vehicleGenerator.js';
import { calculateTrafficMetrics } from './queueAndDensity.js';
import { stepVehicles } from './vehiclePhysics.js';
import { SignalController } from './signalController.js';
import { AnalyticsEngine } from './analyticsEngine.js';

/**
 * Core Simulation Engine orchestrating:
 * 1) Live Smart Adaptive Intersection
 * 2) Twin Shadow Fixed-Time Intersection (identical arrival stream for real comparison!)
 */
export class SimulationEngine {
  constructor(initialConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...initialConfig };
    this.running = true;
    this.simTime = 0;
    this.seed = 20261223;

    const scInit = SCENARIOS[this.config.scenario]?.initialCounts || null;
    this.generator = new SharedVehicleGenerator(this.seed, this.config.arrivalRates, scInit);
    this.smartController = new SignalController('adaptive', this.config);
    this.fixedController = new SignalController('fixed', {
      ...this.config,
      controlMode: 'auto',
    });
    this.analytics = new AnalyticsEngine();

    this.smartVehicles = [];
    this.smartBuffers = { N: [], S: [], E: [], W: [] };

    this.fixedVehicles = [];
    this.fixedBuffers = { N: [], S: [], E: [], W: [] };

    // Live UI listeners
    this.listeners = new Set();
    this.lastEmitAt = 0;
    this.smartMetrics = calculateTrafficMetrics(this.smartVehicles, this.smartBuffers, this.config.roadCapacity);
    this.fixedMetrics = calculateTrafficMetrics(this.fixedVehicles, this.fixedBuffers, this.config.roadCapacity);
    this.clearedFlash = { N: 0, S: 0, E: 0, W: 0 };

    // Run a tiny initial tick so the intersection immediately shows vehicles arriving
    this.step(0.05);
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emitSnapshot(force = false) {
    if (!force && this.simTime - this.lastEmitAt < 0.12) return;
    this.lastEmitAt = this.simTime;
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  start() {
    this.running = true;
    this.emitSnapshot(true);
  }

  pause() {
    this.running = false;
    this.emitSnapshot(true);
  }

  resume() {
    this.running = true;
    this.emitSnapshot(true);
  }

  reset(useInitialCounts = true) {
    this.simTime = 0;
    this.seed = (this.seed + 137) % 9999999;
    const scInit = useInitialCounts ? (SCENARIOS[this.config.scenario]?.initialCounts || null) : null;
    this.generator.reset(this.seed, this.config.arrivalRates, scInit);
    this.smartVehicles = [];
    this.smartBuffers = { N: [], S: [], E: [], W: [] };
    this.fixedVehicles = [];
    this.fixedBuffers = { N: [], S: [], E: [], W: [] };
    this.clearedFlash = { N: 0, S: 0, E: 0, W: 0 };

    this.smartController.reset(this.config);
    this.fixedController.reset({ ...this.config, controlMode: 'auto' });
    this.analytics.reset();

    this.smartMetrics = calculateTrafficMetrics(this.smartVehicles, this.smartBuffers, this.config.roadCapacity);
    this.fixedMetrics = calculateTrafficMetrics(this.fixedVehicles, this.fixedBuffers, this.config.roadCapacity);

    this.step(0.05);
    this.emitSnapshot(true);
  }

  setScenario(scenarioId) {
    const sc = SCENARIOS[scenarioId];
    if (!sc) return;
    this.config.scenario = scenarioId;
    this.config.arrivalRates = { ...sc.rates };
    this.generator.setRates(this.config.arrivalRates);
    // For the AI Demo (E/W Heavy) preset, immediately reset with the exact dramatic N=2, S=2, E=9, W=8 lineup!
    if (sc.initialCounts) {
      this.reset(true);
      return;
    }
    this.emitSnapshot(true);
  }

  setArrivalRate(direction, rate) {
    this.config.scenario = 'custom';
    this.config.arrivalRates = {
      ...this.config.arrivalRates,
      [direction]: Math.max(0, Math.min(45, Number(rate) || 0)),
    };
    this.generator.setRates(this.config.arrivalRates);
    this.emitSnapshot(true);
  }

  updateConfig(partial) {
    const merged = { ...this.config, ...partial, controlMode: 'auto' };
    // Guarantee minGreenTime never exceeds maxGreenTime
    if (merged.minGreenTime > merged.maxGreenTime) {
      if (partial.minGreenTime !== undefined) {
        merged.maxGreenTime = merged.minGreenTime;
      } else {
        merged.minGreenTime = merged.maxGreenTime;
      }
    }
    this.config = merged;
    this.smartController.updateConfig(this.config);
    this.fixedController.updateConfig({
      ...this.config,
      controlMode: 'auto',
    });
    if (partial.arrivalRates) {
      this.generator.setRates(partial.arrivalRates);
    }
    this.emitSnapshot(true);
  }

  canSpawnInLane(vehicles, spec) {
    const targetPos = spec.initialProgress || 0;
    for (const v of vehicles) {
      if (v.direction !== spec.direction || v.lane !== spec.lane || v.zone !== 'approach') continue;
      const dist = Math.abs(v.pathPos - targetPos);
      const minDist = (v.length + spec.length) * 0.5 + spec.gap + 4;
      if (dist < minDist) return false;
    }
    return true;
  }

  flushBuffer(vehicles, buffers, dt) {
    for (const dir of DIRECTIONS) {
      const q = buffers[dir];
      if (!q || q.length === 0) continue;
      for (const item of q) {
        item.bufferWait = (item.bufferWait || 0) + dt;
      }
      // Try releasing front vehicle if lane entrance is clear
      const front = q[0];
      if (this.canSpawnInLane(vehicles, front)) {
        const inst = instantiateVehicle(front);
        inst.waitTime = front.bufferWait || 0;
        if (inst.waitTime > 0) inst.stopCount = 1;
        vehicles.push(inst);
        q.shift();
      }
    }
  }

  /**
   * Advances simulation clock by realDeltaSec scaled by config.speed.
   */
  tick(realDeltaSec) {
    if (!this.running) return;
    const clampedReal = Math.min(0.05, Math.max(0, realDeltaSec));
    const scaled = clampedReal * this.config.speed;

    // Sub-step physics at <= 0.04s intervals for stability at 2x / 4x speeds
    let remaining = scaled;
    const maxStep = 0.04;
    while (remaining > 0.0001) {
      const h = Math.min(remaining, maxStep);
      this.step(h);
      remaining -= h;
    }

    this.emitSnapshot(false);
  }

  step(dt) {
    this.simTime += dt;

    // 1. Decay sensor flash indicators
    for (const d of DIRECTIONS) {
      this.clearedFlash[d] = Math.max(0, this.clearedFlash[d] - dt * 3.2);
    }

    // 2. Generate identical vehicle arrival stream for Smart & Fixed shadow systems
    const newSpecs = this.generator.generateForTime(this.simTime);
    for (const spec of newSpecs) {
      this.analytics.recordGenerated(spec.direction);
      // Smart queue
      if (this.canSpawnInLane(this.smartVehicles, spec) && this.smartBuffers[spec.direction].length === 0) {
        this.smartVehicles.push(instantiateVehicle(spec));
      } else {
        this.smartBuffers[spec.direction].push({ ...spec, bufferWait: 0 });
      }
      // Fixed-time shadow queue (exact same spec)
      if (this.canSpawnInLane(this.fixedVehicles, spec) && this.fixedBuffers[spec.direction].length === 0) {
        this.fixedVehicles.push(instantiateVehicle(spec));
      } else {
        this.fixedBuffers[spec.direction].push({ ...spec, bufferWait: 0 });
      }
    }

    // Release upstream buffered vehicles as road space clears
    this.flushBuffer(this.smartVehicles, this.smartBuffers, dt);
    this.flushBuffer(this.fixedVehicles, this.fixedBuffers, dt);

    // 3. Calculate density & queue metrics
    this.smartMetrics = calculateTrafficMetrics(this.smartVehicles, this.smartBuffers, this.config.roadCapacity);
    this.fixedMetrics = calculateTrafficMetrics(this.fixedVehicles, this.fixedBuffers, this.config.roadCapacity);

    // 4. Advance both signal controllers
    this.smartController.step(dt, this.simTime, this.smartMetrics);
    this.fixedController.step(dt, this.simTime, this.fixedMetrics);

    // 5. Advance vehicle physics for both worlds
    const smartSignals = this.smartController.getDirectionSignals();
    const fixedSignals = this.fixedController.getDirectionSignals();

    const exitedSmart = stepVehicles(this.smartVehicles, smartSignals, dt);
    for (const v of this.smartVehicles) {
      if (v.justCleared) this.clearedFlash[v.direction] = 1;
    }
    if (exitedSmart.length > 0) {
      const exitedIds = new Set(exitedSmart.map((e) => e.id));
      this.smartVehicles = this.smartVehicles.filter((v) => !exitedIds.has(v.id));
      for (const e of exitedSmart) {
        e.exitTime = this.simTime;
        this.analytics.recordPassed(e);
      }
    }

    const exitedFixed = stepVehicles(this.fixedVehicles, fixedSignals, dt);
    if (exitedFixed.length > 0) {
      const exitedIds = new Set(exitedFixed.map((e) => e.id));
      this.fixedVehicles = this.fixedVehicles.filter((v) => !exitedIds.has(v.id));
      for (const e of exitedFixed) {
        e.exitTime = this.simTime;
        this.analytics.recordFixedPassed(e);
      }
    }

    // 6. Sample rolling analytics
    const smartAvgWait = this.analytics.getAverageWait(this.smartVehicles, this.smartBuffers);
    const fixedAvgWait = this.analytics.getFixedAverageWait(this.fixedVehicles, this.fixedBuffers);
    this.analytics.maybeSample(this.simTime, this.smartMetrics, this.fixedMetrics, smartAvgWait, fixedAvgWait);
  }

  getSnapshot() {
    return {
      running: this.running,
      simTime: this.simTime,
      config: { ...this.config, arrivalRates: { ...this.config.arrivalRates } },
      signal: this.smartController.getState(),
      fixedSignal: {
        activePhaseLabel: this.fixedController.phases[this.fixedController.activePhaseIdx]?.label,
        stage: this.fixedController.stage,
        remaining: Math.ceil(Math.max(0, this.fixedController.stageDuration - this.fixedController.stageElapsed)),
        fixedGreenDuration: this.fixedController.fixedGreenDuration,
      },
      metrics: this.smartMetrics,
      analytics: this.analytics.getSummary(
        this.smartMetrics,
        this.fixedMetrics,
        this.smartVehicles,
        this.smartBuffers,
        this.fixedVehicles,
        this.fixedBuffers
      ),
    };
  }
}
