import { LANE_COORDS } from './constants.js';
import { samplePathPose } from './vehicleGenerator.js';

const OPPOSING = { N: 'S', S: 'N', E: 'W', W: 'E' };

function getFrontPos(v) {
  return v.pathPos + v.length / 2;
}

function getRearPos(v) {
  return v.pathPos - v.length / 2;
}

/**
 * Checks whether a left-turning vehicle should yield at the STOP LINE to oncoming
 * straight/right traffic during a permissive 2-phase green signal.
 */
function hasOncomingConflict(v, vehicles, signalStates) {
  if (v.turn !== 'left') return false;
  const oppDir = OPPOSING[v.direction];

  for (const o of vehicles) {
    if (o.id === v.id || o.direction !== oppDir) continue;
    if (o.turn === 'left') continue; // opposing lefts clear simultaneously without conflict

    // Oncoming straight/right currently inside intersection box and not yet past center conflict zone
    if (o.zone === 'intersection' && o.pathPos < o.distToStop + o.curveLen * 0.72) {
      return true;
    }

    // Only yield to approaching oncoming vehicles if opposing signal is green/yellow
    if ((signalStates[oppDir] === 'green' || signalStates[oppDir] === 'yellow') && o.zone === 'approach') {
      const rem = o.distToStop - getFrontPos(o);
      if (rem >= -6 && rem < 90 && o.speed > 14) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks at the STOP LINE whether a conflicting vehicle from a DIFFERENT road
 * is still clearing the intersection box (e.g., late yellow runner during phase change).
 */
function hasCrossRoadInBox(v, vehicles) {
  const oppDir = OPPOSING[v.direction];
  for (const o of vehicles) {
    if (o.id === v.id || o.direction === v.direction) continue;
    if (o.zone !== 'intersection') continue;
    // Allow opposing straight/right vehicles in 2-phase green (they don't conflict with our straight/right)
    if (o.direction === oppDir && v.turn !== 'left' && o.turn !== 'left') continue;
    if (o.direction === oppDir && v.turn === 'left' && o.turn === 'left') continue;
    // Perpendicular cross-traffic still inside the box: wait until it clears past 78% of box
    if (o.direction !== oppDir && o.pathPos < o.distToStop + o.curveLen * 0.82) {
      return true;
    }
  }
  return false;
}

/**
 * Forward car-following check for vehicles transitioning from approach -> intersection -> exit.
 * Prevents rear-ending a turning leader or merging vehicle without ever deadlocking cross-traffic.
 */
function getForwardLeader(v, vehicles) {
  const cos = Math.cos(v.angle);
  const sin = Math.sin(v.angle);
  let minGap = Infinity;
  let leadSpeed = v.maxSpeed;

  for (const o of vehicles) {
    if (o.id === v.id) continue;

    // 1. Same entry lane leader still near stop line / early intersection (regardless of turn intent!)
    if (
      o.direction === v.direction &&
      o.lane === v.lane &&
      o.pathPos > v.pathPos &&
      o.pathPos < o.distToStop + Math.max(o.length, 48) + 26
    ) {
      const gap = getRearPos(o) - getFrontPos(v) - v.gap;
      if (gap < minGap) {
        minGap = gap;
        leadSpeed = o.speed;
      }
      continue;
    }

    // 2. Geometric forward check along our heading (exit lane following & same-turn curve)
    const dx = o.x - v.x;
    const dy = o.y - v.y;
    const forward = dx * cos + dy * sin;
    const lateral = Math.abs(-dx * sin + dy * cos);

    // Only consider vehicles moving roughly in the same heading (within ~65 deg)
    const headingAlign = cos * Math.cos(o.angle) + sin * Math.sin(o.angle);
    if (headingAlign < 0.35) continue;

    const lateralBand = (v.width + o.width) * 0.58 + 6;
    if (forward > 0 && forward < 105 && lateral < lateralBand) {
      const gap = forward - (v.length + o.length) * 0.5 - v.gap;
      if (gap < minGap) {
        minGap = gap;
        leadSpeed = o.speed;
      }
    }
  }

  return { gap: minGap, leaderSpeed: leadSpeed };
}

/**
 * Steps vehicle physics for all active vehicles in the simulation by dt seconds.
 * Returns { exited: Vehicle[], completedWaitTimes: number[] }.
 */
export function stepVehicles(vehicles, signalStates, dt) {
  // 1. Group approach vehicles by (direction, lane) for deterministic car-following
  const approachGroups = {};
  for (const v of vehicles) {
    if (v.zone === 'approach') {
      const key = `${v.direction}_${v.lane}`;
      if (!approachGroups[key]) approachGroups[key] = [];
      approachGroups[key].push(v);
    }
  }
  for (const key of Object.keys(approachGroups)) {
    approachGroups[key].sort((a, b) => b.pathPos - a.pathPos);
  }

  // Build map of leader distance for approach vehicles
  const leaderCap = new Map();
  for (const key of Object.keys(approachGroups)) {
    const group = approachGroups[key];
    for (let i = 1; i < group.length; i++) {
      const follower = group[i];
      const leader = group[i - 1];
      const maxFront = getRearPos(leader) - follower.gap;
      leaderCap.set(follower.id, {
        gap: maxFront - getFrontPos(follower),
        leaderSpeed: leader.speed,
      });
    }
  }

  const exited = [];

  for (const v of vehicles) {
    const sig = signalStates[v.direction] || 'red';
    let targetSpeed = v.maxSpeed;
    let mustBrakeHard = false;

    // Gentle speed reduction while executing curved turns
    if (v.zone === 'intersection' && v.turn !== 'straight') {
      targetSpeed = Math.min(targetSpeed, v.turn === 'left' ? 76 : 72);
    }

    // Check stop line if still behind stop line
    if (v.zone === 'approach') {
      const distToLine = v.distToStop - getFrontPos(v);
      const stopTargetDist = distToLine - 5; // rest bumper neatly behind white line

      if (sig === 'red' || sig === 'all_red') {
        if (stopTargetDist >= -3) {
          if (stopTargetDist <= 0.5) {
            targetSpeed = 0;
            mustBrakeHard = true;
          } else {
            // Smooth kinematic stopping speed: v = sqrt(2 * a * d)
            const safeStopSpeed = Math.sqrt(Math.max(0, 2 * (v.decel * 0.72) * stopTargetDist));
            targetSpeed = Math.min(targetSpeed, safeStopSpeed);
            if (stopTargetDist < 16) mustBrakeHard = true;
          }
        }
      } else if (sig === 'yellow') {
        // If vehicle can safely stop before line, stop; if already too close/committed, clear it!
        const minStopDist = (v.speed * v.speed) / (2 * v.decel * 0.9);
        if (stopTargetDist > 4 && (stopTargetDist >= minStopDist * 0.78 || v.speed < 25)) {
          const safeStopSpeed = Math.sqrt(Math.max(0, 2 * (v.decel * 0.85) * stopTargetDist));
          targetSpeed = Math.min(targetSpeed, safeStopSpeed);
          if (stopTargetDist < 18) mustBrakeHard = true;
        }
      } else if (sig === 'green') {
        // Left-turn yield check when approaching stop line during permissive green
        if (v.turn === 'left' && stopTargetDist >= -6 && stopTargetDist < 28) {
          if (hasOncomingConflict(v, vehicles, signalStates)) {
            const safeYield = stopTargetDist <= 1 ? 0 : Math.sqrt(Math.max(0, 2 * (v.decel * 0.8) * Math.max(0, stopTargetDist)));
            targetSpeed = Math.min(targetSpeed, safeYield);
            mustBrakeHard = true;
          }
        }
        // Hold before entering box if perpendicular cross-traffic is still clearing
        if (stopTargetDist >= -6 && stopTargetDist < 18 && hasCrossRoadInBox(v, vehicles)) {
          targetSpeed = 0;
          mustBrakeHard = true;
        }
      }

      // Same-lane car following (including leaders that just entered the intersection ahead of us!)
      const followCap = leaderCap.has(v.id) ? leaderCap.get(v.id) : getForwardLeader(v, vehicles);
      if (followCap && followCap.gap < 110) {
        const { gap, leaderSpeed } = followCap;
        if (gap <= 1) {
          targetSpeed = 0;
          mustBrakeHard = true;
        } else {
          const followSpeed = Math.sqrt(Math.max(0, leaderSpeed * leaderSpeed + 2 * (v.decel * 0.68) * gap));
          const cushionSpeed = gap < 22 ? Math.min(leaderSpeed * 0.85, followSpeed) : followSpeed;
          targetSpeed = Math.min(targetSpeed, Math.max(0, cushionSpeed));
        }
      }
    } else {
      // Inside intersection or exit road: ONLY follow forward vehicles on same heading/lane
      // (Never freeze mid-intersection against perpendicular cross-traffic to guarantee zero deadlock!)
      const { gap, leaderSpeed } = getForwardLeader(v, vehicles);
      if (gap <= 1.5) {
        targetSpeed = Math.min(targetSpeed, Math.max(0, leaderSpeed * 0.5));
        mustBrakeHard = true;
      } else if (gap < 95) {
        const followSpeed = Math.sqrt(Math.max(0, leaderSpeed * leaderSpeed + 2 * (v.decel * 0.72) * gap));
        targetSpeed = Math.min(targetSpeed, followSpeed);
      }
    }

    // Update speed with realistic acceleration/deceleration
    const prevSpeed = v.speed;
    if (targetSpeed > v.speed) {
      v.speed = Math.min(targetSpeed, v.speed + v.accel * dt);
      v.braking = false;
    } else if (targetSpeed < v.speed) {
      const decelRate = mustBrakeHard ? v.decel * 1.35 : v.decel;
      v.speed = Math.max(targetSpeed, v.speed - decelRate * dt);
      v.braking = v.speed < prevSpeed - 0.5 || v.speed < 5;
    } else {
      v.braking = v.speed < 5 && v.zone === 'approach';
    }

    // Advance along path
    v.pathPos += v.speed * dt;

    // Hard clamp behind leader on approach so vehicles can NEVER interpenetrate
    if (v.zone === 'approach' && leaderCap.has(v.id)) {
      const group = approachGroups[`${v.direction}_${v.lane}`];
      const idx = group.indexOf(v);
      if (idx > 0) {
        const leader = group[idx - 1];
        const maxPos = getRearPos(leader) - v.gap - v.length / 2;
        if (v.pathPos > maxPos) {
          v.pathPos = maxPos;
          v.speed = Math.min(v.speed, leader.speed);
          v.braking = true;
        }
      }
    }

    // Zone transitions
    const prevZone = v.zone;
    if (v.pathPos <= v.distToStop) {
      v.zone = 'approach';
    } else if (v.pathPos <= v.distToStop + v.curveLen) {
      v.zone = 'intersection';
      v.passedStopLine = true;
    } else {
      v.zone = 'exit';
      v.passedStopLine = true;
    }

    v.inIntersection = v.zone === 'intersection';

    // Waiting time tracking (counts waiting before stop line)
    if (v.zone === 'approach' && v.speed < 12) {
      v.waiting = true;
      v.waitTime += dt;
      if (!v.wasStopped) {
        v.stopCount += 1;
        v.wasStopped = true;
      }
    } else {
      v.waiting = false;
      if (v.speed > 20) v.wasStopped = false;
    }

    // Sample updated world coordinates
    const geo = LANE_COORDS[v.direction];
    const laneGeo = geo.lanes[v.lane];
    const curve = geo.exits[v.turn](v.lane);
    const pose = samplePathPose(geo, laneGeo, curve, v.distToStop, v.curveLen, v.distAfterCurve, v.pathPos);
    v.x = pose.x;
    v.y = pose.y;
    v.angle = pose.angle;

    if (prevZone !== 'exit' && v.zone === 'exit') {
      v.justCleared = true;
    } else {
      v.justCleared = false;
    }

    if (v.pathPos >= v.totalPathLen) {
      exited.push(v);
    }
  }

  return exited;
}
