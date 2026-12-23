import { DIRECTIONS, classifyDensity } from './constants.js';

/**
 * Calculates per-direction waiting queues, traffic density percentages,
 * congestion classifications, and overall intersection metrics.
 */
export function calculateTrafficMetrics(vehicles, pendingBuffers, roadCapacity = 14) {
  const byDirection = {};
  let totalWaiting = 0;
  let totalActive = 0;
  let totalDensitySum = 0;

  for (const dir of DIRECTIONS) {
    const dirVehicles = [];
    let waitingCount = 0;
    let approachingCount = 0;
    let waitSum = 0;
    let maxWait = 0;
    let pcuWaiting = 0;
    const laneCounts = [0, 0];
    const typeCounts = { car: 0, motorcycle: 0, bus: 0, truck: 0 };

    for (const v of vehicles) {
      if (v.direction !== dir) continue;
      if (v.zone === 'approach') {
        dirVehicles.push(v);
        approachingCount++;
        laneCounts[v.lane]++;
        if (typeCounts[v.type] !== undefined) typeCounts[v.type]++;
        if (v.waiting || v.speed < 14) {
          waitingCount++;
          pcuWaiting += v.pcu || 1;
        }
        waitSum += v.waitTime;
        if (v.waitTime > maxWait) maxWait = v.waitTime;
      }
    }

    // Include upstream buffered vehicles that couldn't physically enter the visible lane yet
    const bufferedList = pendingBuffers[dir] || [];
    const buffered = bufferedList.length;
    for (const b of bufferedList) {
      if (typeCounts[b.type] !== undefined) typeCounts[b.type]++;
    }
    const bufferedWaitSum = bufferedList.reduce((acc, p) => acc + (p.bufferWait || 0), 0);
    const bufferedMaxWait = bufferedList.reduce((acc, p) => Math.max(acc, p.bufferWait || 0), 0);

    const effectiveWaiting = waitingCount + buffered;
    const effectiveApproaching = approachingCount + buffered;
    const totalMaxWait = Math.max(maxWait, bufferedMaxWait);
    const avgWait = effectiveApproaching > 0 ? (waitSum + bufferedWaitSum) / effectiveApproaching : 0;

    // Density = (Waiting vehicles / Road capacity) * 100
    const rawDensity = roadCapacity > 0 ? (effectiveWaiting / roadCapacity) * 100 : 0;
    const density = Math.min(100, Math.round(rawDensity));
    const tier = classifyDensity(density);

    // Queue length in meters (rough scale: 1m ≈ 7px)
    const estQueueMeters = Math.round((effectiveWaiting / 2) * 5.8);

    totalWaiting += effectiveWaiting;
    totalActive += effectiveApproaching;
    totalDensitySum += density;

    byDirection[dir] = {
      direction: dir,
      approaching: effectiveApproaching,
      detectedCount: effectiveApproaching,
      typeCounts,
      visibleOnRoad: approachingCount,
      buffered,
      waiting: effectiveWaiting,
      pcuWaiting: Math.round((pcuWaiting + buffered) * 10) / 10,
      laneCounts,
      density,
      rawDensity: Math.round(rawDensity * 10) / 10,
      status: tier.key,
      statusColor: tier.color,
      statusBadgeClass: tier.bgClass,
      barClass: tier.barClass,
      suggestedGreen: tier.greenDuration,
      avgWait: Math.round(avgWait * 10) / 10,
      maxWait: Math.round(totalMaxWait * 10) / 10,
      queueMeters: estQueueMeters,
    };
  }

  // Rank directions from MOST detected vehicles to FEWEST detected vehicles
  const ranking = DIRECTIONS
    .map((d) => ({
      direction: d,
      detectedCount: byDirection[d].detectedCount,
      waiting: byDirection[d].waiting,
      density: byDirection[d].density,
      status: byDirection[d].status,
      statusColor: byDirection[d].statusColor,
    }))
    .sort((a, b) => b.detectedCount - a.detectedCount || b.density - a.density);

  ranking.forEach((r, idx) => {
    byDirection[r.direction].rank = idx + 1;
  });

  const overallDensity = Math.min(100, Math.round(totalDensitySum / DIRECTIONS.length));
  const overallTier = classifyDensity(overallDensity);

  return {
    byDirection,
    ranking,
    mostCongestedDirection: ranking[0]?.direction || 'N',
    totalWaiting,
    totalActive,
    overallDensity,
    overallStatus: overallTier.key,
    overallColor: overallTier.color,
    overallBadgeClass: overallTier.bgClass,
    overallBarClass: overallTier.barClass,
  };
}
