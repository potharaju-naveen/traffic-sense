import React, { useEffect, useRef } from 'react';
import { CANVAS_SIZE, CENTER, ROAD, DIRECTIONS } from '../simulation/constants.js';

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawTree(ctx, x, y, r, shade = '#10b981') {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.arc(x + 3, y + 4, r, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  grad.addColorStop(0, shade);
  grad.addColorStop(1, '#064e3b');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCornerBlock(ctx, x, y, w, h, cornerIdx) {
  // Park/plaza ground base
  drawRoundedRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = '#0d192b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Subtle architectural inner building / rooftop with solar panels
  const bx = cornerIdx % 2 === 0 ? x + 22 : x + 64;
  const by = cornerIdx < 2 ? y + 22 : y + 64;
  const bw = w - 86;
  const bh = h - 86;

  // Building shadow
  drawRoundedRect(ctx, bx + 6, by + 8, bw, bh, 12);
  ctx.fillStyle = 'rgba(2, 6, 16, 0.55)';
  ctx.fill();

  // Rooftop body
  drawRoundedRect(ctx, bx, by, bw, bh, 12);
  const bGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  bGrad.addColorStop(0, '#16243d');
  bGrad.addColorStop(1, '#0f1a2e');
  ctx.fillStyle = bGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Inner rooftop detail (HVAC / solar grid)
  const pad = 16;
  if (bw > 60 && bh > 60) {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.06)';
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.18)';
    ctx.lineWidth = 0.8;
    const cols = 3;
    const rows = 2;
    const cellW = (bw - pad * 2 - 12) / cols;
    const cellH = (bh - pad * 2 - 40) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = bx + pad + c * (cellW + 6);
        const py = by + pad + r * (cellH + 6);
        ctx.fillRect(px, py, cellW, cellH);
        ctx.strokeRect(px, py, cellW, cellH);
      }
    }
    // Helipad / smart sensor hub dot on NW corner or lawn strip
    if (cornerIdx === 0) {
      ctx.beginPath();
      ctx.arc(bx + bw - 34, by + bh - 26, 14, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(34, 211, 238, 0.45)';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('H', bx + bw - 34, by + bh - 25);
    } else {
      ctx.fillStyle = '#1f304d';
      ctx.fillRect(bx + pad, by + bh - 30, 32, 14);
      ctx.fillRect(bx + pad + 40, by + bh - 26, 20, 10);
    }
  }

  // Green landscaped corner strip facing the intersection
  const stripX = cornerIdx % 2 === 0 ? x + w - 42 : x + 12;
  const stripY = cornerIdx < 2 ? y + h - 42 : y + 12;
  drawTree(ctx, stripX + 14, stripY + 14, 15, '#10b981');
  if (cornerIdx % 2 === 0) {
    drawTree(ctx, x + w - 28, cornerIdx < 2 ? y + h - 88 : y + 88, 12, '#059669');
    drawTree(ctx, x + w - 88, cornerIdx < 2 ? y + h - 28 : y + 28, 13, '#34d399');
  } else {
    drawTree(ctx, x + 28, cornerIdx < 2 ? y + h - 88 : y + 88, 12, '#059669');
    drawTree(ctx, x + 88, cornerIdx < 2 ? y + h - 28 : y + 28, 13, '#34d399');
  }
}

function drawStaticArrow(ctx, x, y, angle, type = 'straight') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.34)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Straight stem
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(10, 0);
  ctx.stroke();

  // Straight head
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(6, -5);
  ctx.lineTo(6, 5);
  ctx.closePath();
  ctx.fill();

  if (type === 'left') {
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.quadraticCurveTo(2, 0, 2, -9);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, -13);
    ctx.lineTo(-2.5, -6);
    ctx.lineTo(6.5, -6);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'right') {
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.quadraticCurveTo(2, 0, 2, 9);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, 13);
    ctx.lineTo(-2.5, 6);
    ctx.lineTo(6.5, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBaseScene(ctx) {
  // Deep navy background
  ctx.fillStyle = '#070d19';
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

  // Subtle city grid lines
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.04)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= CANVAS_SIZE; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, CANVAS_SIZE);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(CANVAS_SIZE, i);
    ctx.stroke();
  }

  // Concrete sidewalks / outer curb aprons
  const curbStart = ROAD.start - ROAD.curbWidth;
  const curbSize = ROAD.width + ROAD.curbWidth * 2;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(curbStart, 0, curbSize, CANVAS_SIZE);
  ctx.fillRect(0, curbStart, CANVAS_SIZE, curbSize);

  // Dark asphalt roads
  ctx.fillStyle = '#181e29';
  ctx.fillRect(ROAD.start, 0, ROAD.width, CANVAS_SIZE);
  ctx.fillRect(0, ROAD.start, CANVAS_SIZE, ROAD.width);

  // Subtle center intersection box tone
  ctx.fillStyle = '#151b26';
  ctx.fillRect(ROAD.start, ROAD.start, ROAD.width, ROAD.width);

  // Subtle asphalt wear tracks along lanes
  ctx.fillStyle = 'rgba(255,255,255,0.015)';
  [334, 376, 424, 466].forEach((coord) => {
    ctx.fillRect(coord - 14, 0, 28, ROAD.start);
    ctx.fillRect(coord - 14, ROAD.end, 28, CANVAS_SIZE - ROAD.end);
    ctx.fillRect(0, coord - 14, ROAD.start, 28);
    ctx.fillRect(ROAD.end, coord - 14, CANVAS_SIZE - ROAD.end, 28);
  });

  // Curb inner edge lines (subtle white/grey border)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  // Vertical road edges
  [ROAD.start, ROAD.end].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ROAD.start);
    ctx.moveTo(x, ROAD.end);
    ctx.lineTo(x, CANVAS_SIZE);
    ctx.stroke();
  });
  // Horizontal road edges
  [ROAD.start, ROAD.end].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ROAD.start, y);
    ctx.moveTo(ROAD.end, y);
    ctx.lineTo(CANVAS_SIZE, y);
    ctx.stroke();
  });

  // Double amber center median dividers
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2.5;
  [-3, 3].forEach((off) => {
    // North leg
    ctx.beginPath();
    ctx.moveTo(CENTER + off, 0);
    ctx.lineTo(CENTER + off, ROAD.stopLineOffset > 0 ? 276 : ROAD.start);
    ctx.stroke();
    // South leg
    ctx.beginPath();
    ctx.moveTo(CENTER + off, 524);
    ctx.lineTo(CENTER + off, CANVAS_SIZE);
    ctx.stroke();
    // West leg
    ctx.beginPath();
    ctx.moveTo(0, CENTER + off);
    ctx.lineTo(276, CENTER + off);
    ctx.stroke();
    // East leg
    ctx.beginPath();
    ctx.moveTo(524, CENTER + off);
    ctx.lineTo(CANVAS_SIZE, CENTER + off);
    ctx.stroke();
  });

  // Dashed white lane dividers
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 16]);
  [355, 445].forEach((c) => {
    // North
    ctx.beginPath();
    ctx.moveTo(c, 0);
    ctx.lineTo(c, 272);
    ctx.stroke();
    // South
    ctx.beginPath();
    ctx.moveTo(c, 528);
    ctx.lineTo(c, CANVAS_SIZE);
    ctx.stroke();
    // West
    ctx.beginPath();
    ctx.moveTo(0, c);
    ctx.lineTo(272, c);
    ctx.stroke();
    // East
    ctx.beginPath();
    ctx.moveTo(528, c);
    ctx.lineTo(CANVAS_SIZE, c);
    ctx.stroke();
  });
  ctx.restore();

  // Pedestrian Zebra Crosswalks (all 4 sides)
  ctx.fillStyle = 'rgba(241, 245, 249, 0.65)';
  const stripeW = 8;
  const stripeGap = 15;
  for (let p = ROAD.start + 10; p <= ROAD.end - 16; p += stripeGap) {
    // North crosswalk
    ctx.fillRect(p, 286, stripeW, 22);
    // South crosswalk
    ctx.fillRect(p, 492, stripeW, 22);
    // West crosswalk
    ctx.fillRect(286, p, 22, stripeW);
    // East crosswalk
    ctx.fillRect(492, p, 22, stripeW);
  }

  // Stop Lines (crisp 5px solid white bars for incoming lanes only)
  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  // North incoming (x: 314..395, y: 276)
  ctx.fillRect(314, 275, 81, 5);
  // South incoming (x: 405..486, y: 520)
  ctx.fillRect(405, 520, 81, 5);
  // West incoming (x: 275, y: 405..486)
  ctx.fillRect(275, 405, 5, 81);
  // East incoming (x: 520, y: 314..395)
  ctx.fillRect(520, 314, 5, 81);

  // Subtle intersection box diagonal outline (smart box junction)
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.strokeRect(ROAD.start + 4, ROAD.start + 4, ROAD.width - 8, ROAD.width - 8);
  ctx.setLineDash([]);

  // Painted directional arrows on incoming lanes
  // North (Southbound, PI/2)
  drawStaticArrow(ctx, 376, 228, Math.PI / 2, 'left');
  drawStaticArrow(ctx, 334, 228, Math.PI / 2, 'right');
  // South (Northbound, -PI/2)
  drawStaticArrow(ctx, 424, 572, -Math.PI / 2, 'left');
  drawStaticArrow(ctx, 466, 572, -Math.PI / 2, 'right');
  // West (Eastbound, 0)
  drawStaticArrow(ctx, 228, 424, 0, 'left');
  drawStaticArrow(ctx, 228, 466, 0, 'right');
  // East (Westbound, PI)
  drawStaticArrow(ctx, 572, 376, Math.PI, 'left');
  drawStaticArrow(ctx, 572, 334, Math.PI, 'right');

  // Four corner smart-city blocks
  const blockSize = ROAD.start - ROAD.curbWidth - 18;
  drawCornerBlock(ctx, 14, 14, blockSize, blockSize, 0);
  drawCornerBlock(ctx, ROAD.end + ROAD.curbWidth + 4, 14, blockSize, blockSize, 1);
  drawCornerBlock(ctx, 14, ROAD.end + ROAD.curbWidth + 4, blockSize, blockSize, 2);
  drawCornerBlock(ctx, ROAD.end + ROAD.curbWidth + 4, ROAD.end + ROAD.curbWidth + 4, blockSize, blockSize, 3);

  // Subtle corner streetlamps
  const lamps = [
    [curbStart + 6, curbStart + 6],
    [ROAD.end + 8, curbStart + 6],
    [curbStart + 6, ROAD.end + 8],
    [ROAD.end + 8, ROAD.end + 8],
  ];
  lamps.forEach(([lx, ly]) => {
    const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 26);
    g.addColorStop(0, 'rgba(34, 211, 238, 0.25)');
    g.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Subtle road direction labels painted neatly on outer edge
  ctx.save();
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.52)';
  ctx.textAlign = 'center';
  ctx.fillText('NORTH CORRIDOR', CENTER, 22);
  ctx.fillText('SOUTH CORRIDOR', CENTER, CANVAS_SIZE - 14);
  ctx.save();
  ctx.translate(18, CENTER);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('WEST CORRIDOR', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(CANVAS_SIZE - 18, CENTER);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('EAST CORRIDOR', 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawDynamicOverlays(ctx, engine, timeSec) {
  const signals = engine.smartController.getDirectionSignals();
  const metrics = engine.smartMetrics;
  const cfg = engine.config;

  // 1. Dynamic density heat strips along approach shoulders
  if (cfg.showHeatStrips) {
    DIRECTIONS.forEach((dir) => {
      const m = metrics.byDirection[dir];
      const color = m.statusColor;
      const ratio = Math.max(0.08, m.density / 100);
      ctx.save();
      ctx.globalAlpha = 0.2 + ratio * 0.42;
      ctx.fillStyle = color;
      if (dir === 'N') ctx.fillRect(ROAD.start - 5, 270 - 220 * ratio, 5, 220 * ratio);
      if (dir === 'S') ctx.fillRect(ROAD.end, 530, 5, 220 * ratio);
      if (dir === 'W') ctx.fillRect(270 - 220 * ratio, ROAD.end, 220 * ratio, 5);
      if (dir === 'E') ctx.fillRect(530, ROAD.start - 5, 220 * ratio, 5);
      ctx.restore();
    });
  }

  // 2. Smart Induction-Loop Sensors behind each stop line
  if (cfg.showSensors) {
    const sensorBoxes = [
      { dir: 'N', x: 320, y: 248, w: 28, h: 18, lane: 1 },
      { dir: 'N', x: 362, y: 248, w: 28, h: 18, lane: 0 },
      { dir: 'S', x: 410, y: 534, w: 28, h: 18, lane: 0 },
      { dir: 'S', x: 452, y: 534, w: 28, h: 18, lane: 1 },
      { dir: 'W', x: 248, y: 410, w: 18, h: 28, lane: 0 },
      { dir: 'W', x: 248, y: 452, w: 18, h: 28, lane: 1 },
      { dir: 'E', x: 534, y: 320, w: 18, h: 28, lane: 1 },
      { dir: 'E', x: 534, y: 362, w: 18, h: 28, lane: 0 },
    ];

    sensorBoxes.forEach((b) => {
      const occupied = engine.smartVehicles.some(
        (v) =>
          v.direction === b.dir &&
          v.lane === b.lane &&
          v.x >= b.x - 12 &&
          v.x <= b.x + b.w + 12 &&
          v.y >= b.y - 12 &&
          v.y <= b.y + b.h + 12
      );
      const sig = signals[b.dir];
      ctx.save();
      ctx.lineWidth = occupied ? 1.8 : 1.2;
      if (occupied) {
        const c = sig === 'green' ? '#10b981' : sig === 'yellow' ? '#f59e0b' : '#22d3ee';
        ctx.strokeStyle = c;
        ctx.fillStyle = sig === 'green' ? 'rgba(16,185,129,0.2)' : 'rgba(34,211,238,0.16)';
      } else {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      }
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.restore();
    });
  }

  // 3. Active signal bar glow right along stop lines
  const drawStopGlow = (dir, x, y, w, h) => {
    const s = signals[dir];
    const color = s === 'green' ? '#10b981' : s === 'yellow' ? '#f59e0b' : '#ef4444';
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = s === 'green' ? 12 : 7;
    ctx.fillStyle = color;
    ctx.globalAlpha = s === 'green' ? 0.9 : 0.65;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  };
  drawStopGlow('N', 314, 275, 81, 4);
  drawStopGlow('S', 405, 521, 81, 4);
  drawStopGlow('W', 275, 405, 4, 81);
  drawStopGlow('E', 521, 314, 4, 81);

  // 4. Subtle animated phase flow corridors inside intersection center
  if (cfg.showPhaseArrows) {
    const stage = engine.smartController.stage;
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 5);
    const drawFlowChevron = (x, y, angle, color) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, -9);
      ctx.lineTo(6, 0);
      ctx.lineTo(-8, 9);
      ctx.stroke();
      ctx.restore();
    };

    if (stage === 'ALL_RED') {
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.28 + pulse * 0.25})`;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(ROAD.start + 14, ROAD.start + 14, ROAD.width - 28, ROAD.width - 28);
      ctx.restore();
    } else {
      const flowColor = stage === 'GREEN' ? `rgba(16, 185, 129, ${0.18 + pulse * 0.2})` : `rgba(245, 158, 11, ${0.2 + pulse * 0.2})`;
      const offset = ((timeSec * 48) % 60) - 30;
      if (signals.N === 'green' || signals.N === 'yellow') {
        drawFlowChevron(355, CENTER + offset, Math.PI / 2, flowColor);
      }
      if (signals.S === 'green' || signals.S === 'yellow') {
        drawFlowChevron(445, CENTER - offset, -Math.PI / 2, flowColor);
      }
      if (signals.W === 'green' || signals.W === 'yellow') {
        drawFlowChevron(CENTER + offset, 445, 0, flowColor);
      }
      if (signals.E === 'green' || signals.E === 'yellow') {
        drawFlowChevron(CENTER - offset, 355, Math.PI, flowColor);
      }
    }
  }

  // 5. Virtual AI Radar Scanning Sweep Beams & Detection Bounding Brackets
  if (cfg.showDetectionBoxes !== false) {
    const scanT = (timeSec * 0.65) % 1;
    const drawScanBeam = (dir, color) => {
      ctx.save();
      const grad =
        dir === 'N'
          ? ctx.createLinearGradient(0, 260 * scanT, 0, 260 * scanT + 26)
          : dir === 'S'
          ? ctx.createLinearGradient(0, 800 - 260 * scanT, 0, 800 - 260 * scanT - 26)
          : dir === 'W'
          ? ctx.createLinearGradient(260 * scanT, 0, 260 * scanT + 26, 0)
          : ctx.createLinearGradient(800 - 260 * scanT, 0, 800 - 260 * scanT - 26, 0);
      grad.addColorStop(0, 'rgba(34, 211, 238, 0)');
      grad.addColorStop(0.55, color);
      grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.28;
      if (dir === 'N') ctx.fillRect(314, 260 * scanT, 81, 26);
      if (dir === 'S') ctx.fillRect(405, 800 - 260 * scanT - 26, 81, 26);
      if (dir === 'W') ctx.fillRect(260 * scanT, 405, 26, 81);
      if (dir === 'E') ctx.fillRect(800 - 260 * scanT - 26, 314, 26, 81);
      ctx.restore();
    };

    DIRECTIONS.forEach((dir) => {
      const m = metrics.byDirection[dir];
      const sig = signals[dir];
      const beamColor =
        sig === 'green' ? '#10b981' : m.status === 'VERY HIGH' || m.status === 'HIGH' ? '#f97316' : '#22d3ee';
      drawScanBeam(dir, beamColor);
    });
  }
}

function drawDetectionBracket(ctx, v, signalState, dirStatus) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.angle);
  const hw = v.length / 2 + 4;
  const hh = v.width / 2 + 4;
  const arm = 5;
  const color =
    signalState === 'green'
      ? '#34d399'
      : dirStatus === 'VERY HIGH' || dirStatus === 'HIGH'
      ? '#fb923c'
      : '#22d3ee';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  // TL
  ctx.moveTo(-hw, -hh + arm); ctx.lineTo(-hw, -hh); ctx.lineTo(-hw + arm, -hh);
  // TR
  ctx.moveTo(hw - arm, -hh); ctx.lineTo(hw, -hh); ctx.lineTo(hw, -hh + arm);
  // BR
  ctx.moveTo(hw, hh - arm); ctx.lineTo(hw, hh); ctx.lineTo(hw - arm, hh);
  // BL
  ctx.moveTo(-hw + arm, hh); ctx.lineTo(-hw, hh); ctx.lineTo(-hw, hh - arm);
  ctx.stroke();
  ctx.restore();
}

function drawVehicle(ctx, v, timeSec) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.angle);

  const L = v.length;
  const W = v.width;
  const hL = L / 2;
  const hW = W / 2;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  drawRoundedRect(ctx, -hL + 1.5, -hW + 2.5, L, W, v.type === 'motorcycle' ? 3 : 4);
  ctx.fill();

  // Headlight cones (subtle glow ahead)
  if (v.type !== 'motorcycle') {
    const hlGrad = ctx.createLinearGradient(hL, 0, hL + 22, 0);
    hlGrad.addColorStop(0, 'rgba(254, 249, 195, 0.30)');
    hlGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = hlGrad;
    ctx.beginPath();
    ctx.moveTo(hL, -hW + 1);
    ctx.lineTo(hL + 22, -hW - 4);
    ctx.lineTo(hL + 22, hW + 4);
    ctx.lineTo(hL, hW - 1);
    ctx.closePath();
    ctx.fill();
  }

  // Body by vehicle class
  if (v.type === 'car') {
    drawRoundedRect(ctx, -hL, -hW, L, W, 4.5);
    ctx.fillStyle = v.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Windshield + rear glass
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -hL * 0.55, -hW + 2.2, L * 0.62, W - 4.4, 2.5);
    ctx.fill();

    // Painted roof cap
    ctx.fillStyle = v.color;
    drawRoundedRect(ctx, -hL * 0.32, -hW + 3, L * 0.33, W - 6, 2);
    ctx.fill();

    // Subtle specular sheen
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(-hL * 0.28, -hW + 3.2, L * 0.26, 2);
  } else if (v.type === 'bus') {
    drawRoundedRect(ctx, -hL, -hW, L, W, 4);
    ctx.fillStyle = v.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Side stripe + windshield
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(hL - 7, -hW + 2, 5, W - 4);
    ctx.fillRect(-hL + 2, -hW + 2, 3, W - 4);

    // Roof AC pods
    ctx.fillStyle = 'rgba(241,245,249,0.7)';
    drawRoundedRect(ctx, -10, -hW + 4, 10, W - 8, 2);
    ctx.fill();
    drawRoundedRect(ctx, 5, -hW + 4.5, 8, W - 9, 2);
    ctx.fill();

    // Roof center line
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(-hL + 7, -1, L - 17, 2);
  } else if (v.type === 'truck') {
    // Rear cargo trailer
    drawRoundedRect(ctx, -hL, -hW, L * 0.72, W, 2.5);
    ctx.fillStyle = '#cbd5e1';
    ctx.fill();
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Cargo rib lines
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
    ctx.lineWidth = 0.8;
    for (let rx = -hL + 7; rx < -hL + L * 0.7; rx += 7) {
      ctx.beginPath();
      ctx.moveTo(rx, -hW + 2);
      ctx.lineTo(rx, hW - 2);
      ctx.stroke();
    }

    // Cab connector
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-hL + L * 0.71, -hW * 0.5, 4, W * 0.5);

    // Truck cab
    drawRoundedRect(ctx, hL - L * 0.24, -hW + 1, L * 0.24, W - 2, 3);
    ctx.fillStyle = v.color;
    ctx.fill();
    // Cab windshield
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(hL - 4.5, -hW + 2.5, 3, W - 5);
  } else {
    // Motorcycle
    drawRoundedRect(ctx, -hL, -hW + 1, L, W - 2, 3);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    // Tank/body
    drawRoundedRect(ctx, -hL + 3, -hW + 1.8, L - 6, W - 3.6, 2);
    ctx.fillStyle = v.color;
    ctx.fill();
    // Rider helmet
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-1, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Front headlights
  ctx.fillStyle = '#fef08a';
  if (v.type === 'motorcycle') {
    ctx.beginPath();
    ctx.arc(hL - 0.5, 0, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(hL - 1.5, -hW + 1.8, 2, 2.8);
    ctx.fillRect(hL - 1.5, hW - 4.6, 2, 2.8);
  }

  // Brake lights (glow bright red when braking or stopped!)
  if (v.braking || v.waiting || v.speed < 8) {
    ctx.save();
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ff3b30';
    if (v.type === 'motorcycle') {
      ctx.fillRect(-hL - 0.5, -2, 2.2, 4);
    } else {
      ctx.fillRect(-hL - 0.5, -hW + 1.5, 2.4, 3.5);
      ctx.fillRect(-hL - 0.5, hW - 5, 2.4, 3.5);
    }
    ctx.restore();
  }

  // Turn signal blinkers
  if (v.turn !== 'straight' && v.zone !== 'exit') {
    const blinkOn = Math.floor(timeSec * 4) % 2 === 0;
    if (blinkOn) {
      ctx.save();
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#fbbf24';
      const ty = v.turn === 'left' ? -hW : hW - 2.4;
      ctx.fillRect(hL - 3, ty, 3, 2.4);
      ctx.fillRect(-hL, ty, 3, 2.4);
      ctx.restore();
    }
  }

  ctx.restore();
}

function SignalHeadOverlay({ dir, state, remaining, stage, isClearing, className }) {
  const isRed = state === 'red' || stage === 'ALL_RED';
  const isYellow = state === 'yellow' && stage !== 'ALL_RED';
  const isGreen = state === 'green' && stage !== 'ALL_RED';

  const timerColor = isGreen
    ? 'text-emerald-300 border-emerald-500/40 bg-emerald-950/90'
    : isYellow
    ? 'text-amber-300 border-amber-500/40 bg-amber-950/90'
    : 'text-rose-300 border-rose-500/40 bg-rose-950/90';

  const label = remaining !== null && remaining !== undefined ? `${remaining}s` : '—';

  return (
    <div
      title={`${dir} Signal (${state.toUpperCase()}) • Automated Density Control`}
      className={`flex items-center gap-1.5 rounded-xl border bg-[#080f1e]/92 px-2 py-1.5 backdrop-blur-md shadow-xl transition-all pointer-events-none ${
        isClearing && isGreen
          ? 'border-emerald-400/80 shadow-[0_0_20px_rgba(16,185,129,0.45)]'
          : 'border-slate-700/80'
      } ${className}`}
    >
      <div className="flex flex-col items-center gap-1 rounded-lg bg-slate-950/90 p-1 border border-slate-800">
        <span
          className={`h-2.5 w-2.5 rounded-full transition-all ${
            isRed ? 'bg-red-500 signal-glow-red' : 'bg-red-950/80'
          }`}
        />
        <span
          className={`h-2.5 w-2.5 rounded-full transition-all ${
            isYellow ? 'bg-amber-400 signal-glow-yellow' : 'bg-amber-950/80'
          }`}
        />
        <span
          className={`h-2.5 w-2.5 rounded-full transition-all ${
            isGreen ? 'bg-emerald-400 signal-glow-green' : 'bg-emerald-950/80'
          }`}
        />
      </div>
      <div className="flex flex-col items-start leading-none gap-1">
        <span className="font-mono text-[10px] font-bold tracking-wider text-slate-300">
          {dir}
        </span>
        <span
          className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded border min-w-[34px] text-center ${timerColor}`}
        >
          {isGreen || isYellow ? label : stage === 'ALL_RED' ? `${remaining}s` : 'STOP'}
        </span>
      </div>
    </div>
  );
}

export default function IntersectionCanvas({ engine, snapshot }) {
  const canvasRef = useRef(null);
  const baseCanvasRef = useRef(null);

  useEffect(() => {
    // Pre-render static road & city base scene once onto an offscreen canvas for blazing 60 FPS
    const off = document.createElement('canvas');
    off.width = CANVAS_SIZE * 2;
    off.height = CANVAS_SIZE * 2;
    const octx = off.getContext('2d');
    octx.scale(2, 2);
    drawBaseScene(octx);
    baseCanvasRef.current = off;
  }, []);

  useEffect(() => {
    let rafId;
    let lastTs = performance.now();

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (engine) {
        engine.tick(dt);
      }

      const canvas = canvasRef.current;
      if (canvas && engine) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetPx = Math.round(CANVAS_SIZE * dpr);
        if (canvas.width !== targetPx || canvas.height !== targetPx) {
          canvas.width = targetPx;
          canvas.height = targetPx;
        }
        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.scale(dpr, dpr);

        // Draw cached static background
        if (baseCanvasRef.current) {
          ctx.drawImage(baseCanvasRef.current, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
        }

        // Draw dynamic sensors, heat strips, stop glows & flow arrows
        drawDynamicOverlays(ctx, engine, now / 1000);

        // Draw vehicles + AI detection brackets for approaching vehicles
        const list = engine.smartVehicles;
        const dirSigs = engine.smartController.getDirectionSignals();
        const showBoxes = engine.config.showDetectionBoxes !== false;
        for (let i = 0; i < list.length; i++) {
          const v = list[i];
          drawVehicle(ctx, v, now / 1000);
          if (showBoxes && v.zone === 'approach') {
            const st = engine.smartMetrics.byDirection[v.direction]?.status;
            drawDetectionBracket(ctx, v, dirSigs[v.direction], st);
          }
        }

        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [engine]);

  const sig = snapshot?.signal;
  const dirSignals = sig?.directionSignals || { N: 'red', S: 'red', E: 'red', W: 'red' };
  const isClearing = Boolean(sig?.isClearingHighDensity);
  const isPreempting = Boolean(sig?.isPreempting);
  const isExtending = Boolean(sig?.isExtending);

  const hudLabel = isPreempting
    ? 'PREEMPTING HIGH DENSITY'
    : isExtending
    ? 'EXTENDING GREEN • FLUSHING JAM'
    : isClearing && sig?.stage === 'GREEN'
    ? 'CLEARING HIGH DENSITY'
    : '100% AUTO ADAPTIVE';

  const hudStyle =
    isPreempting
      ? 'border-orange-400/60 bg-orange-950/90 text-orange-300 animate-pulse'
      : isExtending || (isClearing && sig?.stage === 'GREEN')
      ? 'border-emerald-400/55 bg-emerald-950/90 text-emerald-300'
      : 'border-cyan-500/30 bg-[#081020]/90 text-cyan-300';

  return (
    <div className="relative w-full aspect-square max-w-[740px] mx-auto rounded-2xl border border-slate-700/70 bg-[#060c18] shadow-[0_0_50px_rgba(0,0,0,0.65)] overflow-hidden select-none">
      {/* Live 60 FPS Canvas */}
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Four Automated Traffic Signal Heads anchored flush to each stop-line corner */}
      <SignalHeadOverlay
        dir="NORTH"
        state={dirSignals.N}
        remaining={sig?.remaining}
        stage={sig?.stage}
        isClearing={isClearing && sig?.activeDirections?.includes('N')}
        className="absolute top-[33.5%] left-[34%] -translate-x-full -translate-y-full"
      />
      <SignalHeadOverlay
        dir="EAST"
        state={dirSignals.E}
        remaining={sig?.remaining}
        stage={sig?.stage}
        isClearing={isClearing && sig?.activeDirections?.includes('E')}
        className="absolute top-[33.5%] left-[66%] -translate-y-full"
      />
      <SignalHeadOverlay
        dir="SOUTH"
        state={dirSignals.S}
        remaining={sig?.remaining}
        stage={sig?.stage}
        isClearing={isClearing && sig?.activeDirections?.includes('S')}
        className="absolute top-[66.5%] left-[66%]"
      />
      <SignalHeadOverlay
        dir="WEST"
        state={dirSignals.W}
        remaining={sig?.remaining}
        stage={sig?.stage}
        isClearing={isClearing && sig?.activeDirections?.includes('W')}
        className="absolute top-[66.5%] left-[34%] -translate-x-full"
      />

      {/* Top-Left Compass + Live Phase Status Pill */}
      <div className="absolute top-3 left-3 flex items-center gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#081020]/90 px-2.5 py-1 backdrop-blur-md">
          <span className={`h-2 w-2 rounded-full ${snapshot?.running ? 'bg-emerald-400 animate-subtle-pulse' : 'bg-amber-400'}`} />
          <span className="font-mono text-[10px] font-semibold tracking-wider text-slate-200">
            {snapshot?.running ? 'LIVE 60 FPS' : 'PAUSED'}
          </span>
        </div>
        {sig?.stage === 'ALL_RED' && (
          <div className="rounded-lg border border-red-500/50 bg-red-950/90 px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider text-red-300 backdrop-blur-md animate-pulse">
            ALL-RED CLEARANCE
          </div>
        )}
      </div>

      {/* Top-Right Compact Automation Status Badge */}
      <div className="absolute top-3 right-3 pointer-events-none">
        <div className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider backdrop-blur-md ${hudStyle}`}>
          {hudLabel}
        </div>
      </div>

      {/* Bottom Vehicle Type Legend */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 hidden sm:flex items-center gap-3 rounded-xl border border-slate-700/70 bg-[#081020]/88 px-3 py-1.5 text-[10px] font-medium text-slate-300 backdrop-blur-md pointer-events-none">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-3.5 rounded-[2px] bg-sky-400" /> Car
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-1.5 w-2.5 rounded-full bg-orange-400" /> Motorcycle
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4.5 rounded-[2px] bg-amber-400" /> Bus
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 rounded-[2px] bg-slate-300" /> Truck
        </span>
      </div>
    </div>
  );
}
