import { DIRECTIONS } from './constants.js';

/**
 * Tracks real-time cumulative statistics, direction-wise counts,
 * and rolling time-series snapshots for Recharts analytics.
 */
export class AnalyticsEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.generatedTotal = 0;
    this.passedTotal = 0;
    this.waitTimeSum = 0;
    this.waitSampleCount = 0;

    this.fixedPassedTotal = 0;
    this.fixedWaitSum = 0;
    this.fixedWaitCount = 0;

    this.byDirection = {};
    for (const d of DIRECTIONS) {
      this.byDirection[d] = {
        generated: 0,
        passed: 0,
        waitSum: 0,
        waitCount: 0,
      };
    }

    this.history = [];
    this.lastSampleTime = -10;
    this.sampleInterval = 2.0; // seconds
    this.windowedPassed = 0;
    this.fixedWindowedPassed = 0;
  }

  recordGenerated(dir) {
    this.generatedTotal += 1;
    if (this.byDirection[dir]) {
      this.byDirection[dir].generated += 1;
    }
  }

  recordPassed(vehicle) {
    this.passedTotal += 1;
    this.windowedPassed += 1;
    this.waitTimeSum += vehicle.waitTime;
    this.waitSampleCount += 1;

    const d = this.byDirection[vehicle.direction];
    if (d) {
      d.passed += 1;
      d.waitSum += vehicle.waitTime;
      d.waitCount += 1;
    }
  }

  recordFixedPassed(vehicle) {
    this.fixedPassedTotal += 1;
    this.fixedWindowedPassed += 1;
    this.fixedWaitSum += vehicle.waitTime;
    this.fixedWaitCount += 1;
  }

  getAverageWait(activeVehicles = [], bufferedByDir = {}) {
    // Include currently waiting vehicles' accrued wait time for live responsiveness
    let sum = this.waitTimeSum;
    let count = this.waitSampleCount;
    for (const v of activeVehicles) {
      if (v.zone === 'approach' && v.waitTime > 0) {
        sum += v.waitTime;
        count += 1;
      }
    }
    for (const dir of DIRECTIONS) {
      for (const b of bufferedByDir[dir] || []) {
        if (b.bufferWait > 0) {
          sum += b.bufferWait;
          count += 1;
        }
      }
    }
    return count > 0 ? Math.round((sum / count) * 10) / 10 : 0;
  }

  getFixedAverageWait(fixedActive = [], fixedBuffers = {}) {
    let sum = this.fixedWaitSum;
    let count = this.fixedWaitCount;
    for (const v of fixedActive) {
      if (v.zone === 'approach' && v.waitTime > 0) {
        sum += v.waitTime;
        count += 1;
      }
    }
    for (const dir of DIRECTIONS) {
      for (const b of fixedBuffers[dir] || []) {
        if (b.bufferWait > 0) {
          sum += b.bufferWait;
          count += 1;
        }
      }
    }
    return count > 0 ? Math.round((sum / count) * 10) / 10 : 0;
  }

  maybeSample(simTime, smartMetrics, fixedMetrics, smartAvgWait, fixedAvgWait) {
    if (simTime - this.lastSampleTime < this.sampleInterval) return;
    this.lastSampleTime = simTime;

    const mins = Math.floor(simTime / 60);
    const secs = Math.floor(simTime % 60);
    const label = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    this.history.push({
      time: Math.round(simTime),
      label,
      passedSmart: this.passedTotal,
      passedFixed: this.fixedPassedTotal,
      throughputSmart: this.windowedPassed,
      throughputFixed: this.fixedWindowedPassed,
      avgWaitSmart: smartAvgWait,
      avgWaitFixed: fixedAvgWait,
      waitingSmart: smartMetrics.totalWaiting,
      waitingFixed: fixedMetrics.totalWaiting,
      overallDensity: smartMetrics.overallDensity,
      fixedOverallDensity: fixedMetrics.overallDensity,
      N: smartMetrics.byDirection.N.density,
      S: smartMetrics.byDirection.S.density,
      E: smartMetrics.byDirection.E.density,
      W: smartMetrics.byDirection.W.density,
    });

    this.windowedPassed = 0;
    this.fixedWindowedPassed = 0;

    if (this.history.length > 60) {
      this.history.shift();
    }
  }

  getSummary(smartMetrics, fixedMetrics, smartActive, smartBuffers, fixedActive, fixedBuffers) {
    const smartAvgWait = this.getAverageWait(smartActive, smartBuffers);
    const fixedAvgWait = this.getFixedAverageWait(fixedActive, fixedBuffers);

    // Real measured delta (positive means Smart reduced average wait)
    const waitImprovementPct =
      fixedAvgWait > 1 && this.waitSampleCount >= 5
        ? Math.round(((fixedAvgWait - smartAvgWait) / fixedAvgWait) * 1000) / 10
        : 0;

    const throughputDelta = this.passedTotal - this.fixedPassedTotal;

    const byDirectionSummary = DIRECTIONS.map((dir) => {
      const s = this.byDirection[dir];
      const live = smartMetrics.byDirection[dir];
      const avgDirWait = s.waitCount > 0 ? Math.round((s.waitSum / s.waitCount) * 10) / 10 : live.avgWait;
      return {
        direction: dir,
        generated: s.generated,
        passed: s.passed,
        waiting: live.waiting,
        density: live.density,
        avgWait: avgDirWait,
        status: live.status,
      };
    });

    return {
      generatedTotal: this.generatedTotal,
      passedTotal: this.passedTotal,
      fixedPassedTotal: this.fixedPassedTotal,
      currentWaiting: smartMetrics.totalWaiting,
      fixedCurrentWaiting: fixedMetrics.totalWaiting,
      avgWaitTime: smartAvgWait,
      fixedAvgWaitTime: fixedAvgWait,
      waitImprovementPct,
      throughputDelta,
      overallDensity: smartMetrics.overallDensity,
      fixedOverallDensity: fixedMetrics.overallDensity,
      byDirection: byDirectionSummary,
      history: this.history,
    };
  }
}
