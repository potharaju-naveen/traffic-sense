import { DIRECTIONS, PHASE_CONFIGS, classifyDensity, getSuggestedGreenDuration } from './constants.js';

/**
 * Signal Controller implementing:
 * - Adaptive Density-Based Smart Signal Algorithm
 * - Fixed-Time Baseline Algorithm (for head-to-head comparison)
 * - Manual Demonstration Mode (always enforces safe Green -> Yellow -> All Red -> Next Green)
 */
export class SignalController {
  constructor(mode = 'adaptive', config = {}) {
    this.mode = mode; // 'adaptive' | 'fixed'
    this.phaseMode = config.phaseMode || 'two_phase';
    this.controlMode = 'auto';
    this.minGreenTime = config.minGreenTime ?? 8;
    this.maxGreenTime = config.maxGreenTime ?? 50;
    this.maxWaitTime = config.maxWaitTime ?? 65;
    this.yellowDuration = config.yellowDuration ?? 3;
    this.allRedDuration = config.allRedDuration ?? 2;
    this.fixedGreenDuration = config.fixedGreenDuration ?? 30;
    this.preemptThreshold = config.preemptThreshold ?? 60;
    this.preemptMode = config.preemptMode || 'instant';

    this.phases = PHASE_CONFIGS[this.phaseMode].phases;
    this.activePhaseIdx = 0;
    this.stage = 'GREEN'; // 'GREEN' | 'YELLOW' | 'ALL_RED'
    this.stageElapsed = 0;
    this.stageDuration = mode === 'fixed' ? this.fixedGreenDuration : 18;
    this.pendingNextPhaseIdx = null;
    this.pendingReason = '';
    this.pendingGreenDuration = null;
    this.preemptCount = 0;
    this.extensionCount = 0;
    this.skippedCount = 0;
    this.lastSkipEvent = null;
    this.currentAutoAction = 'Scanning all four approaches & counting vehicles';
    this.isClearingHighDensity = false;
    this.isPreempting = false;
    this.isExtending = false;
    this.lastExtensionAt = 0;

    // Fairness & starvation prevention state
    this.lastServedTime = this.phases.map(() => 0);
    this.phaseSwitchCount = 0;
    this.lastDecision = null;
    this.decisionLog = [];
    this.lastPriorityScores = [];

    this.logDecision(0, `Initialized ${this.phases[0].label} phase (${Math.round(this.stageDuration)}s green)`);
  }

  reset(config = {}) {
    this.phaseMode = config.phaseMode || this.phaseMode;
    this.controlMode = 'auto';
    this.minGreenTime = config.minGreenTime ?? this.minGreenTime;
    this.maxGreenTime = config.maxGreenTime ?? this.maxGreenTime;
    this.maxWaitTime = config.maxWaitTime ?? this.maxWaitTime;
    this.yellowDuration = config.yellowDuration ?? this.yellowDuration;
    this.allRedDuration = config.allRedDuration ?? this.allRedDuration;
    this.fixedGreenDuration = config.fixedGreenDuration ?? this.fixedGreenDuration;
    this.preemptThreshold = config.preemptThreshold ?? this.preemptThreshold;
    this.preemptMode = config.preemptMode || this.preemptMode;

    this.phases = PHASE_CONFIGS[this.phaseMode].phases;
    this.activePhaseIdx = 0;
    this.stage = 'GREEN';
    this.stageElapsed = 0;
    this.stageDuration = this.mode === 'fixed' ? this.fixedGreenDuration : 16;
    this.pendingNextPhaseIdx = null;
    this.pendingReason = '';
    this.pendingGreenDuration = null;
    this.lastServedTime = this.phases.map(() => 0);
    this.phaseSwitchCount = 0;
    this.preemptCount = 0;
    this.extensionCount = 0;
    this.skippedCount = 0;
    this.lastSkipEvent = null;
    this.isClearingHighDensity = false;
    this.isPreempting = false;
    this.isExtending = false;
    this.lastExtensionAt = 0;
    this.currentAutoAction = 'AI scanner active • counting vehicles per direction';
    this.decisionLog = [];
    this.lastPriorityScores = [];
    this.logDecision(0, `Auto-started ${this.phases[0].label} (${Math.round(this.stageDuration)}s green)`);
  }

  updateConfig(partial) {
    const prevPhaseMode = this.phaseMode;
    if (partial.minGreenTime !== undefined) this.minGreenTime = partial.minGreenTime;
    if (partial.maxGreenTime !== undefined) this.maxGreenTime = partial.maxGreenTime;
    if (partial.maxWaitTime !== undefined) this.maxWaitTime = partial.maxWaitTime;
    if (partial.yellowDuration !== undefined) this.yellowDuration = partial.yellowDuration;
    if (partial.allRedDuration !== undefined) this.allRedDuration = partial.allRedDuration;
    if (partial.fixedGreenDuration !== undefined) this.fixedGreenDuration = partial.fixedGreenDuration;
    if (partial.preemptThreshold !== undefined) this.preemptThreshold = partial.preemptThreshold;
    if (partial.preemptMode !== undefined) this.preemptMode = partial.preemptMode;
    this.controlMode = 'auto';

    if (partial.phaseMode && partial.phaseMode !== prevPhaseMode) {
      this.phaseMode = partial.phaseMode;
      this.phases = PHASE_CONFIGS[this.phaseMode].phases;
      this.activePhaseIdx = 0;
      this.stage = 'ALL_RED';
      this.stageElapsed = 0;
      this.stageDuration = Math.min(2, this.allRedDuration);
      this.pendingNextPhaseIdx = 0;
      this.lastServedTime = this.phases.map(() => 0);
      this.logDecision(0, `Switched signal configuration to ${PHASE_CONFIGS[this.phaseMode].name}`);
    }
  }

  logDecision(simTime, message, type = 'switch') {
    const entry = {
      id: `${simTime.toFixed(2)}-${this.decisionLog.length}`,
      simTime,
      message,
      type,
      phaseId: this.phases[this.activePhaseIdx]?.id,
    };
    this.lastDecision = entry;
    this.decisionLog.unshift(entry);
    if (this.decisionLog.length > 24) this.decisionLog.pop();
  }

  /**
   * Returns per-direction signal color: 'green' | 'yellow' | 'red'
   */
  getDirectionSignals() {
    const signals = { N: 'red', S: 'red', E: 'red', W: 'red' };
    if (this.stage === 'ALL_RED') return signals;
    const activePhase = this.phases[this.activePhaseIdx];
    if (!activePhase) return signals;
    const state = this.stage === 'GREEN' ? 'green' : 'yellow';
    for (const dir of activePhase.directions) {
      signals[dir] = state;
    }
    return signals;
  }

  /**
   * Requests a safe transition to a target phase (used by Manual Demonstration Mode).
   */
  requestPhase(phaseIdOrIndex, simTime, trafficMetrics) {
    let targetIdx =
      typeof phaseIdOrIndex === 'number'
        ? phaseIdOrIndex
        : this.phases.findIndex((p) => p.id === phaseIdOrIndex || p.directions.includes(phaseIdOrIndex));

    if (targetIdx < 0 || targetIdx >= this.phases.length) return;
    if (targetIdx === this.activePhaseIdx && this.stage === 'GREEN') return;

    this.manualTargetPhaseIdx = targetIdx;
    const targetPhase = this.phases[targetIdx];

    if (this.stage === 'GREEN') {
      this.pendingNextPhaseIdx = targetIdx;
      this.pendingReason = `Manual override → ${targetPhase.label}`;
      this.stage = 'YELLOW';
      this.stageElapsed = 0;
      this.stageDuration = this.yellowDuration;
      this.logDecision(simTime, `Manual demo: Yellow clearance before switching to ${targetPhase.label}`, 'manual');
    } else if (this.stage === 'YELLOW') {
      this.pendingNextPhaseIdx = targetIdx;
      this.pendingReason = `Manual override → ${targetPhase.label}`;
    } else if (this.stage === 'ALL_RED') {
      this.pendingNextPhaseIdx = targetIdx;
      this.pendingReason = `Manual override → ${targetPhase.label}`;
    }

    if (trafficMetrics) {
      this.computePriorityTable(trafficMetrics, simTime);
    }
  }

  /**
   * Computes priority scores for every eligible phase for transparency & fairness.
   */
  computePriorityTable(trafficMetrics, simTime) {
    const scores = this.phases.map((phase, idx) => {
      const dirStats = phase.directions.map((d) => trafficMetrics.byDirection[d]);
      const maxDensity = Math.max(...dirStats.map((s) => s.density));
      const avgDensity = dirStats.reduce((a, b) => a + b.density, 0) / dirStats.length;
      const totalWaiting = dirStats.reduce((a, b) => a + b.waiting, 0);
      const maxWait = Math.max(...dirStats.map((s) => s.maxWait));
      const timeSinceServed = Math.max(0, simTime - (this.lastServedTime[idx] || 0));

      // Density drives core priority; maxWait prevents starvation; timeSinceServed breaks ties fairly
      const starvationBoost = maxWait >= this.maxWaitTime ? 1000 + maxWait : (maxWait / this.maxWaitTime) * 28;
      const fairnessBoost = Math.min(20, timeSinceServed * 0.28);
      const combinedScore = avgDensity * 0.55 + maxDensity * 0.45 + starvationBoost + fairnessBoost;

      const allocatedGreen = getSuggestedGreenDuration(maxDensity, this.minGreenTime, this.maxGreenTime);
      const tier = classifyDensity(maxDensity);

      return {
        phaseIdx: idx,
        phaseId: phase.id,
        label: phase.label,
        short: phase.short,
        directions: phase.directions,
        maxDensity: Math.round(maxDensity),
        avgDensity: Math.round(avgDensity),
        totalWaiting,
        maxWait: Math.round(maxWait),
        starving: maxWait >= this.maxWaitTime,
        timeSinceServed: Math.round(timeSinceServed),
        score: Math.round(combinedScore * 10) / 10,
        suggestedGreen: allocatedGreen,
        tier: tier.key,
        tierColor: tier.color,
        isActive: idx === this.activePhaseIdx,
      };
    });

    this.lastPriorityScores = scores;
    return scores;
  }

  /**
   * Selects the next optimal phase using the Adaptive Smart Signal Algorithm.
   */
  pickNextAdaptivePhase(trafficMetrics, simTime) {
    const table = this.computePriorityTable(trafficMetrics, simTime);
    const candidates = table.filter((s) => s.phaseIdx !== this.activePhaseIdx);

    if (candidates.length === 0) {
      return { idx: this.activePhaseIdx, green: this.minGreenTime, reason: 'Single phase fallback' };
    }

    // 1. Starvation protection: pick most overdue phase if any exceeds maxWaitTime
    const starving = candidates.filter((c) => c.starving);
    if (starving.length > 0) {
      starving.sort((a, b) => b.maxWait - a.maxWait || b.maxDensity - a.maxDensity);
      const chosen = starving[0];
      return {
        idx: chosen.phaseIdx,
        green: chosen.suggestedGreen,
        reason: `Max wait protection (${chosen.maxWait}s ≥ ${this.maxWaitTime}s) • ${chosen.label} (${chosen.maxDensity}% ${chosen.tier}) → ${chosen.suggestedGreen}s green`,
        type: 'starvation',
      };
    }

    // 2. Sort by priority score; on equal density, rotate fairly by longest timeSinceServed
    candidates.sort((a, b) => {
      if (Math.abs(b.maxDensity - a.maxDensity) <= 4 && Math.abs(b.score - a.score) <= 6) {
        return b.timeSinceServed - a.timeSinceServed;
      }
      return b.score - a.score;
    });

    // If every candidate has zero waiting vehicles, rotate round-robin fairly
    const chosen = candidates.every((c) => c.totalWaiting === 0)
      ? table[(this.activePhaseIdx + 1) % this.phases.length]
      : candidates[0];

    const reason =
      chosen.totalWaiting === 0
        ? `Equal-density rotation → ${chosen.label} (${chosen.suggestedGreen}s baseline green)`
        : `Highest priority (score ${chosen.score}): ${chosen.label} at ${chosen.maxDensity}% [${chosen.tier}], ${chosen.totalWaiting} waiting → ${chosen.suggestedGreen}s green`;

    return {
      idx: chosen.phaseIdx,
      green: chosen.suggestedGreen,
      reason,
      type: 'adaptive',
    };
  }

  /**
   * Advances the signal state machine by dt simulation seconds.
   * Purely automated adaptive clearing logic:
   * - Immediately preempts low-density green when a waiting road hits HIGH/VERY HIGH density
   * - Dynamically extends green time while a congested road is still clearing its queue
   * - Early-switches as soon as the active approach empties out
   * - Protects waiting approaches via maxWaitTime starvation guard
   */
  step(dt, simTime, trafficMetrics) {
    this.stageElapsed += dt;

    // Continuously update priority table for live dashboard visibility
    this.computePriorityTable(trafficMetrics, simTime);

    if (this.stage === 'GREEN') {
      if (this.mode === 'fixed') {
        if (this.stageElapsed >= this.stageDuration) {
          const nextIdx = (this.activePhaseIdx + 1) % this.phases.length;
          this.pendingNextPhaseIdx = nextIdx;
          this.pendingReason = `Fixed timer elapsed (${this.fixedGreenDuration}s)`;
          this.stage = 'YELLOW';
          this.stageElapsed = 0;
          this.stageDuration = this.yellowDuration;
        }
        return;
      }

      const activePhase = this.phases[this.activePhaseIdx];
      const activeStats = activePhase.directions.map((d) => trafficMetrics.byDirection[d]);
      const activeWaiting = activeStats.reduce((a, b) => a + b.waiting, 0);
      const activeApproaching = activeStats.reduce((a, b) => a + (b.detectedCount ?? b.approaching), 0);
      const activeMaxDensity = Math.max(...activeStats.map((s) => s.density));

      const otherScores = this.lastPriorityScores.filter((s) => s.phaseIdx !== this.activePhaseIdx);
      const sortedOthers = [...otherScores].sort((a, b) => b.maxDensity - a.maxDensity || b.score - a.score);
      const highestWaitingPhase = sortedOthers[0] || null;

      const maxOtherWaiting = Math.max(0, ...otherScores.map((s) => s.totalWaiting));
      const anyOtherStarving = otherScores.some((s) => s.starving);
      const densityGapThreshold = this.preemptMode === 'instant' ? 18 : 30;
      const effectivePreemptMin = this.preemptMode === 'instant' ? Math.min(this.minGreenTime, 7) : this.minGreenTime;

      // Track whether the active green phase is actively clearing high density
      this.isClearingHighDensity = activeMaxDensity >= this.preemptThreshold;

      // 0. Zero-Waste Empty-Road Fast Switch:
      // If the active green road is completely CLEAR (0 cars left on approach) and another road
      // has vehicles waiting, DO NOT wait for minGreenTime or the timer — switch IMMEDIATELY!
      const isRoadCompletelyClear = activeApproaching === 0 && maxOtherWaiting > 0 && this.stageElapsed >= 1.2;
      const isQueueClearedEarly = activeWaiting === 0 && activeApproaching <= 1 && maxOtherWaiting >= 2 && this.stageElapsed >= 2.2;

      // 1. Dynamic Green Extension: if active road is STILL congested and has time left under maxGreenTime,
      // extend green automatically (+8s) to flush the queue (unless another road is starving).
      const remaining = this.stageDuration - this.stageElapsed;
      const canExtend =
        !anyOtherStarving &&
        this.isClearingHighDensity &&
        activeWaiting > 0 &&
        remaining <= 2.5 &&
        this.stageDuration < this.maxGreenTime &&
        simTime - this.lastExtensionAt >= 5;

      if (canExtend) {
        const extra = Math.min(8, this.maxGreenTime - this.stageDuration);
        if (extra >= 2) {
          this.stageDuration += extra;
          this.lastExtensionAt = simTime;
          this.extensionCount += 1;
          this.isExtending = true;
          const msg = `AUTO-EXTEND +${Math.round(extra)}s: ${activePhase.label} still at ${activeMaxDensity}% density — flushing queue`;
          this.currentAutoAction = msg;
          this.logDecision(simTime, msg, 'extend');
        }
      } else if (remaining > 5) {
        this.isExtending = this.isClearingHighDensity && this.lastExtensionAt > 0 && simTime - this.lastExtensionAt < 8;
      }

      // 2. Proactive High-Density / High-Count Preemption:
      // If a waiting road has WAY more detected vehicles (or hits preemptThreshold),
      // cut the low-count green early to clear the jammed road right away!
      const activeTotalDetected = activeStats.reduce((a, b) => a + (b.detectedCount ?? b.approaching), 0);
      const countGapNeeded = this.preemptMode === 'instant' ? 3 : 5;
      const shouldPreemptHighDensity =
        highestWaitingPhase &&
        this.stageElapsed >= effectivePreemptMin &&
        ((highestWaitingPhase.maxDensity >= this.preemptThreshold &&
          highestWaitingPhase.maxDensity >= activeMaxDensity + densityGapThreshold) ||
          (highestWaitingPhase.totalWaiting >= activeTotalDetected + countGapNeeded &&
            highestWaitingPhase.totalWaiting >= 4));

      // 3. Early clear-out switch when active lane empties completely or another road is starving
      const shouldClearEarly =
        isRoadCompletelyClear ||
        isQueueClearedEarly ||
        (this.stageElapsed >= this.minGreenTime &&
          ((activeWaiting === 0 && maxOtherWaiting > 0) || anyOtherStarving));

      const reachedTargetDuration = this.stageElapsed >= this.stageDuration;
      const reachedMaxGreen = this.stageElapsed >= this.maxGreenTime;

      // Live descriptive auto status text
      if (!shouldPreemptHighDensity && !shouldClearEarly && !reachedTargetDuration && !reachedMaxGreen) {
        if (this.isClearingHighDensity) {
          this.currentAutoAction = `Clearing ${activePhase.label} (${activeMaxDensity}% congestion • ${activeWaiting} waiting)`;
        } else if (highestWaitingPhase && highestWaitingPhase.maxDensity >= this.preemptThreshold) {
          this.currentAutoAction = `Preparing auto-clear for ${highestWaitingPhase.label} (${highestWaitingPhase.maxDensity}% density)`;
        } else {
          this.currentAutoAction = `Serving ${activePhase.label} (${activeApproaching} veh) • monitoring all lanes`;
        }
      }

      if (shouldPreemptHighDensity || shouldClearEarly || reachedTargetDuration || reachedMaxGreen) {
        const decision = this.pickNextAdaptivePhase(trafficMetrics, simTime);
        const chosenIdx =
          shouldPreemptHighDensity && highestWaitingPhase ? highestWaitingPhase.phaseIdx : decision.idx;
        const chosenPhase = this.phases[chosenIdx];
        const chosenScore = this.lastPriorityScores.find((s) => s.phaseIdx === chosenIdx);
        const chosenDetected = chosenScore ? chosenScore.totalWaiting : 0;

        // Detect if AI intentionally SKIPPED the blind round-robin next direction (e.g. skipped South with 2 veh!)
        const naiveNextIdx = (this.activePhaseIdx + 1) % this.phases.length;
        const naiveNextPhase = this.phases[naiveNextIdx];
        const naiveScore = this.lastPriorityScores.find((s) => s.phaseIdx === naiveNextIdx);
        const naiveDetected = naiveScore ? naiveScore.totalWaiting : 0;
        let skipMsg = '';

        if (chosenIdx !== naiveNextIdx && chosenDetected > naiveDetected) {
          this.skippedCount += 1;
          this.lastSkipEvent = {
            simTime,
            expiresAt: simTime + 18,
            skippedPhaseId: naiveNextPhase.id,
            skippedDirections: naiveNextPhase.directions,
            skippedLabel: naiveNextPhase.label,
            skippedCount: naiveDetected,
            chosenPhaseId: chosenPhase.id,
            chosenDirections: chosenPhase.directions,
            chosenLabel: chosenPhase.label,
            chosenCount: chosenDetected,
          };
          skipMsg = `SKIPPED ${naiveNextPhase.label} (${naiveDetected} veh) → CLEARING ${chosenPhase.label} (${chosenDetected} veh detected)`;
        }

        const fastEmptyClear = isRoadCompletelyClear || isQueueClearedEarly;

        if (shouldPreemptHighDensity && highestWaitingPhase) {
          this.preemptCount += 1;
          this.isPreempting = true;
          this.pendingNextPhaseIdx = chosenIdx;
          this.pendingGreenDuration = Math.max(
            highestWaitingPhase.suggestedGreen,
            Math.min(this.maxGreenTime, 35)
          );
          this.pendingReason =
            skipMsg ||
            `HIGH-DENSITY PREEMPTION → Clearing ${highestWaitingPhase.label} (${highestWaitingPhase.maxDensity}% ${highestWaitingPhase.tier})`;
        } else {
          this.isPreempting = false;
          this.pendingNextPhaseIdx = chosenIdx;
          this.pendingGreenDuration = decision.green;
          this.pendingReason =
            fastEmptyClear
              ? `ROAD CLEAR — NO WAIT → ${skipMsg || `Immediately serving ${chosenPhase.label} (${chosenDetected} veh waiting)`}`
              : skipMsg ||
                (shouldClearEarly && activeWaiting === 0
                  ? `Active lane cleared early → ${decision.reason}`
                  : decision.reason);
        }
        this.currentAutoAction = this.pendingReason;
        this.isExtending = false;
        this.stage = 'YELLOW';
        this.stageElapsed = 0;
        // Shorter safe yellow clearance when the active road is completely empty (no moving traffic to stop)
        this.stageDuration = isRoadCompletelyClear
          ? Math.max(1.2, this.yellowDuration * 0.45)
          : this.yellowDuration;
        this.fastTransitionActive = isRoadCompletelyClear;
        this.logDecision(
          simTime,
          fastEmptyClear
            ? `INSTANT SWITCH: ${this.pendingReason}`
            : skipMsg
            ? `AI SKIP: ${skipMsg}`
            : `Yellow (${this.stageDuration.toFixed(1)}s) → ${this.pendingReason}`,
          fastEmptyClear ? 'fast' : skipMsg ? 'skip' : shouldPreemptHighDensity ? 'preempt' : decision.type || 'switch'
        );
      }
      return;
    }

    if (this.stage === 'YELLOW') {
      if (this.stageElapsed >= this.stageDuration) {
        this.stage = 'ALL_RED';
        this.stageElapsed = 0;
        this.stageDuration = this.fastTransitionActive
          ? Math.max(0.8, this.allRedDuration * 0.5)
          : this.allRedDuration;
        this.fastTransitionActive = false;
        this.currentAutoAction = `All-Red clearance (${this.stageDuration.toFixed(1)}s) before opening next lane`;
      }
      return;
    }

    if (this.stage === 'ALL_RED') {
      if (this.stageElapsed >= this.stageDuration) {
        const nextIdx =
          this.pendingNextPhaseIdx !== null
            ? this.pendingNextPhaseIdx
            : (this.activePhaseIdx + 1) % this.phases.length;

        this.activePhaseIdx = nextIdx;
        this.pendingNextPhaseIdx = null;
        this.stage = 'GREEN';
        this.stageElapsed = 0;
        this.lastServedTime[nextIdx] = simTime;
        this.phaseSwitchCount += 1;
        this.isPreempting = false;

        if (this.mode === 'fixed') {
          this.stageDuration = this.fixedGreenDuration;
        } else {
          const nextPhase = this.phases[nextIdx];
          const maxDensity = Math.max(
            ...nextPhase.directions.map((d) => trafficMetrics.byDirection[d].density)
          );
          const adaptiveGreen =
            this.pendingGreenDuration ||
            getSuggestedGreenDuration(maxDensity, this.minGreenTime, this.maxGreenTime);
          this.pendingGreenDuration = null;
          this.stageDuration = Math.max(this.minGreenTime, Math.min(this.maxGreenTime, adaptiveGreen));
          this.isClearingHighDensity = maxDensity >= this.preemptThreshold;
          this.currentAutoAction = this.isClearingHighDensity
            ? `CLEARING ${nextPhase.label} (${maxDensity}% HIGH DENSITY • ${Math.round(this.stageDuration)}s green)`
            : `Serving ${nextPhase.label} (${maxDensity}% density • ${Math.round(this.stageDuration)}s green)`;
        }

        this.logDecision(
          simTime,
          `GREEN: ${this.phases[nextIdx].label} (${Math.round(this.stageDuration)}s allocated)`,
          'green'
        );
      }
    }
  }

  getState() {
    const activePhase = this.phases[this.activePhaseIdx] || this.phases[0];
    const remaining = Math.max(0, this.stageDuration - this.stageElapsed);
    const otherScores = (this.lastPriorityScores || []).filter((s) => !s.isActive);
    const nextPriority = [...otherScores].sort((a, b) => b.score - a.score)[0] || null;

    return {
      mode: this.mode,
      phaseMode: this.phaseMode,
      controlMode: 'auto',
      activePhaseId: activePhase.id,
      activePhaseLabel: activePhase.label,
      activePhaseShort: activePhase.short,
      activeDirections: activePhase.directions,
      stage: this.stage, // 'GREEN' | 'YELLOW' | 'ALL_RED'
      stageElapsed: Math.round(this.stageElapsed * 10) / 10,
      stageDuration: Math.round(this.stageDuration),
      remaining: Math.ceil(remaining),
      remainingExact: Math.round(remaining * 10) / 10,
      directionSignals: this.getDirectionSignals(),
      phaseSwitchCount: this.phaseSwitchCount,
      preemptCount: this.preemptCount,
      extensionCount: this.extensionCount,
      skippedCount: this.skippedCount,
      lastSkipEvent: this.lastSkipEvent,
      isClearingHighDensity: this.isClearingHighDensity,
      isPreempting: this.isPreempting,
      isExtending: this.isExtending,
      currentAutoAction: this.currentAutoAction,
      nextPriorityPhaseId: nextPriority ? nextPriority.phaseId : null,
      nextPriorityDirections: nextPriority ? nextPriority.directions : [],
      priorityTable: this.lastPriorityScores,
      decisionLog: this.decisionLog,
      phases: this.phases,
    };
  }
}
