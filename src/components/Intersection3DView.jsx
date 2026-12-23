import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Camera, Compass, Pause, Radar, RotateCw, Sparkles, Zap } from 'lucide-react';
import { DIRECTION_META, DIRECTIONS } from '../simulation/constants.js';

const SCALE = 0.1; // 10 canvas px = 1 Three.js unit (800px => 80x80 world)

const CAMERA_PRESETS = {
  iso: { label: 'Isometric', pos: [36, 30, 38], target: [0, 1.5, 0] },
  drone: { label: 'Drone Top', pos: [0, 58, 9], target: [0, 0, 0] },
  street: { label: 'Street Level', pos: [-22, 7, 23], target: [3, 2, -2] },
  corridor: { label: 'East Approach', pos: [36, 13, -5], target: [0, 1.5, 0] },
};

function createBuildingTexture(accentHex = '#38bdf8') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#0f1c32');
  g.addColorStop(1, '#08101d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  let seed = accentHex.charCodeAt(1) * 131 + accentHex.charCodeAt(3) * 37;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 12; y < 500; y += 22) {
    for (let x = 6; x < 250; x += 32) {
      const r = rand();
      if (r > 0.38) {
        ctx.fillStyle =
          r > 0.85
            ? accentHex
            : r > 0.65
            ? 'rgba(254, 240, 138, 0.58)'
            : 'rgba(148, 197, 255, 0.30)';
        ctx.fillRect(x, y, 20, 11);
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(x, y, 20, 11);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#161e2b';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 151) % 256;
    const shade = 18 + (i % 18);
    ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 14})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createHoloBadge(dir) {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(11.5, 4.1, 1);
  sprite.renderOrder = 20;

  let lastKey = '';
  const update = (count, rank, statusLabel, borderColor, badgeBg, textAccent) => {
    const key = `${count}|${rank}|${statusLabel}|${borderColor}`;
    if (key === lastKey) return;
    lastKey = key;

    ctx.clearRect(0, 0, 360, 128);
    // Glass pill background
    ctx.fillStyle = 'rgba(7, 14, 28, 0.90)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 5;
    roundRect(ctx, 8, 8, 344, 112, 22);
    ctx.fill();
    ctx.stroke();

    // Status pill accent strip
    ctx.fillStyle = badgeBg;
    roundRect(ctx, 18, 18, 324, 34, 10);
    ctx.fill();

    ctx.font = 'bold 21px "JetBrains Mono", monospace';
    ctx.fillStyle = textAccent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${DIRECTION_META[dir].label.toUpperCase()}  •  #${rank}  •  ${statusLabel}`, 180, 36);

    ctx.font = 'bold 44px "JetBrains Mono", monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${count} VEH`, 180, 86);

    tex.needsUpdate = true;
  };

  return { sprite, tex, mat, update };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function buildCityEnvironment(scene) {
  const disposables = [];

  // Ground plane
  const groundGeo = new THREE.PlaneGeometry(200, 200);
  const groundMat = new THREE.MeshStandardMaterial({ color: '#060c18', roughness: 0.95, metalness: 0.06 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  scene.add(ground);
  disposables.push(groundGeo, groundMat);

  // Glowing smart-city ground grid
  const grid = new THREE.GridHelper(180, 44, 0x0ea5e9, 0x0e2038);
  grid.position.y = -0.06;
  scene.add(grid);

  // Subtle floating atmosphere stars/particles
  const starGeo = new THREE.BufferGeometry();
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = ((i * 97) % 140) - 70;
    starPos[i * 3 + 1] = 16 + ((i * 53) % 42);
    starPos[i * 3 + 2] = ((i * 131) % 140) - 70;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#7dd3fc', size: 0.45, transparent: true, opacity: 0.55 });
  scene.add(new THREE.Points(starGeo, starMat));
  disposables.push(starGeo, starMat);

  // Asphalt 4-way roadbed
  const asphaltTex = createAsphaltTexture();
  const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.8, metalness: 0.1 });
  disposables.push(asphaltTex, roadMat);

  const roadNSGeo = new THREE.BoxGeometry(17.6, 0.14, 120);
  const roadNS = new THREE.Mesh(roadNSGeo, roadMat);
  roadNS.position.y = -0.05;
  roadNS.receiveShadow = true;
  scene.add(roadNS);

  const roadEWGeo = new THREE.BoxGeometry(120, 0.145, 17.6);
  const roadEW = new THREE.Mesh(roadEWGeo, roadMat);
  roadEW.position.y = -0.05;
  roadEW.receiveShadow = true;
  scene.add(roadEW);
  disposables.push(roadNSGeo, roadEWGeo);

  // Raised concrete sidewalks on all 4 corners
  const curbMat = new THREE.MeshStandardMaterial({ color: '#243246', roughness: 0.88, metalness: 0.08 });
  const cornerGeo = new THREE.BoxGeometry(40, 0.3, 40);
  disposables.push(curbMat, cornerGeo);
  [
    [-29.2, -29.2],
    [29.2, -29.2],
    [-29.2, 29.2],
    [29.2, 29.2],
  ].forEach(([cx, cz]) => {
    const pad = new THREE.Mesh(cornerGeo, curbMat);
    pad.position.set(cx, 0.07, cz);
    pad.receiveShadow = true;
    scene.add(pad);
  });

  // Lane markings
  const yellowMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
  const whiteMat = new THREE.MeshBasicMaterial({ color: '#f1f5f9' });
  const dimWhiteMat = new THREE.MeshBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.52 });
  disposables.push(yellowMat, whiteMat, dimWhiteMat);

  const medNSGeo = new THREE.BoxGeometry(0.22, 0.025, 46);
  const medEWGeo = new THREE.BoxGeometry(46, 0.025, 0.22);
  disposables.push(medNSGeo, medEWGeo);
  [-0.3, 0.3].forEach((off) => {
    [-35.4, 35.4].forEach((pos) => {
      const mNS = new THREE.Mesh(medNSGeo, yellowMat);
      mNS.position.set(off, 0.035, pos);
      scene.add(mNS);
      const mEW = new THREE.Mesh(medEWGeo, yellowMat);
      mEW.position.set(pos, 0.035, off);
      scene.add(mEW);
    });
  });

  const dashNSGeo = new THREE.BoxGeometry(0.18, 0.02, 1.8);
  const dashEWGeo = new THREE.BoxGeometry(1.8, 0.02, 0.18);
  disposables.push(dashNSGeo, dashEWGeo);
  [-4.5, 4.5].forEach((lane) => {
    for (let p = 14.5; p <= 56; p += 3.6) {
      [p, -p].forEach((s) => {
        const dNS = new THREE.Mesh(dashNSGeo, dimWhiteMat);
        dNS.position.set(lane, 0.03, s);
        scene.add(dNS);
        const dEW = new THREE.Mesh(dashEWGeo, dimWhiteMat);
        dEW.position.set(s, 0.03, lane);
        scene.add(dEW);
      });
    }
  });

  // Zebra pedestrian crosswalks
  const zebraNSGeo = new THREE.BoxGeometry(0.85, 0.025, 2.2);
  const zebraEWGeo = new THREE.BoxGeometry(2.2, 0.025, 0.85);
  disposables.push(zebraNSGeo, zebraEWGeo);
  for (let p = -7.6; p <= 7.8; p += 1.6) {
    [-10.2, 10.2].forEach((z) => {
      const z1 = new THREE.Mesh(zebraNSGeo, whiteMat);
      z1.position.set(p, 0.035, z);
      scene.add(z1);
      const z2 = new THREE.Mesh(zebraEWGeo, whiteMat);
      z2.position.set(z, 0.035, p);
      scene.add(z2);
    });
  }

  // Stop line glow bars
  const stopGlowMeshes = {};
  const makeStopLine = (dir, x, z, w, d) => {
    const geo = new THREE.BoxGeometry(w, 0.06, d);
    const mat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#ef4444',
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, 0.05, z);
    scene.add(m);
    stopGlowMeshes[dir] = mat;
    disposables.push(geo, mat);
  };
  makeStopLine('N', -4.5, -12.3, 8.2, 0.48);
  makeStopLine('S', 4.5, 12.3, 8.2, 0.48);
  makeStopLine('W', -12.3, 4.5, 0.48, 8.2);
  makeStopLine('E', 12.3, -4.5, 0.48, 8.2);

  // Corner smart-city buildings with glowing windows & antennas
  const accents = ['#22d3ee', '#34d399', '#a78bfa', '#fbbf24'];
  const buildingDefs = [
    { x: -20, z: -20, w: 12, d: 12, h: 16, accent: accents[0] },
    { x: -34, z: -18, w: 10, d: 14, h: 25, accent: accents[2] },
    { x: -19, z: -34, w: 13, d: 10, h: 13, accent: accents[1] },
    { x: 20, z: -20, w: 13, d: 11, h: 21, accent: accents[1] },
    { x: 35, z: -20, w: 10, d: 12, h: 15, accent: accents[0] },
    { x: 21, z: -34, w: 12, d: 10, h: 29, accent: accents[3] },
    { x: -20, z: 20, w: 12, d: 13, h: 19, accent: accents[3] },
    { x: -34, z: 22, w: 10, d: 11, h: 14, accent: accents[0] },
    { x: -20, z: 35, w: 14, d: 10, h: 23, accent: accents[2] },
    { x: 20, z: 20, w: 11, d: 12, h: 26, accent: accents[2] },
    { x: 34, z: 20, w: 11, d: 13, h: 17, accent: accents[1] },
    { x: 21, z: 35, w: 13, d: 10, h: 14, accent: accents[0] },
  ];

  buildingDefs.forEach((b) => {
    const tex = createBuildingTexture(b.accent);
    const sideMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: '#ffffff',
      emissiveIntensity: 0.48,
      roughness: 0.4,
      metalness: 0.45,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#0e192c', roughness: 0.7, metalness: 0.35 });
    const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
    const mesh = new THREE.Mesh(geo, [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]);
    mesh.position.set(b.x, b.h / 2 + 0.2, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    const rimGeo = new THREE.BoxGeometry(b.w + 0.18, 0.26, b.d + 0.18);
    const rimMat = new THREE.MeshBasicMaterial({ color: b.accent, transparent: true, opacity: 0.72 });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(b.x, b.h + 0.18, b.z);
    scene.add(rim);

    if (b.h >= 24) {
      const antGeo = new THREE.CylinderGeometry(0.06, 0.08, 4.5, 6);
      const ant = new THREE.Mesh(antGeo, roofMat);
      ant.position.set(b.x, b.h + 2.4, b.z);
      scene.add(ant);
      const tipGeo = new THREE.SphereGeometry(0.22, 8, 8);
      const tipMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
      const tip = new THREE.Mesh(tipGeo, tipMat);
      tip.position.set(b.x, b.h + 4.7, b.z);
      scene.add(tip);
      disposables.push(antGeo, tipGeo, tipMat);
    }

    disposables.push(tex, sideMat, roofMat, geo, rimGeo, rimMat);
  });

  // Glowing corner smart streetlamps
  const lampPostGeo = new THREE.CylinderGeometry(0.1, 0.14, 5.2, 6);
  const lampPostMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7, roughness: 0.4 });
  const lampBulbGeo = new THREE.SphereGeometry(0.32, 10, 10);
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc' });
  disposables.push(lampPostGeo, lampPostMat, lampBulbGeo, lampBulbMat);
  [
    [-10.2, -10.2],
    [10.2, -10.2],
    [-10.2, 10.2],
    [10.2, 10.2],
  ].forEach(([lx, lz]) => {
    const p = new THREE.Mesh(lampPostGeo, lampPostMat);
    p.position.set(lx, 2.7, lz);
    scene.add(p);
    const b = new THREE.Mesh(lampBulbGeo, lampBulbMat);
    b.position.set(lx, 5.4, lz);
    scene.add(b);
  });

  // Trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#452b18', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.75 });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.8 });
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.24, 1.5, 6);
  const foliageGeo = new THREE.ConeGeometry(1.15, 2.8, 7);
  disposables.push(trunkMat, leafMat, leafDarkMat, trunkGeo, foliageGeo);
  [
    [-12.2, -15.2], [-15.2, -12.2], [-12.5, -18.5],
    [12.2, -15.2], [15.2, -12.2], [18.5, -12.5],
    [-12.2, 15.2], [-15.2, 12.2], [-18.5, 12.5],
    [12.2, 15.2], [15.2, 12.2], [12.5, 18.5],
  ].forEach(([tx, tz], idx) => {
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(tx, 0.95, tz);
    trunk.castShadow = true;
    scene.add(trunk);
    const cone = new THREE.Mesh(foliageGeo, idx % 2 === 0 ? leafMat : leafDarkMat);
    cone.position.set(tx, 2.8, tz);
    cone.castShadow = true;
    scene.add(cone);
  });

  // Dynamic density heat strips along approach shoulders
  const heatStrips = {};
  const makeHeatStrip = (dir, x, z, isNS) => {
    const geo = isNS ? new THREE.BoxGeometry(0.55, 0.1, 1) : new THREE.BoxGeometry(1, 0.1, 0.55);
    const mat = new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.82 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.15, z);
    scene.add(mesh);
    heatStrips[dir] = { mesh, mat, isNS };
    disposables.push(geo, mat);
  };
  makeHeatStrip('N', -9.2, -22, true);
  makeHeatStrip('S', 9.2, 22, true);
  makeHeatStrip('W', -22, 9.2, false);
  makeHeatStrip('E', 22, -9.2, false);

  // Virtual AI Radar Scanning Laser Sweep Bars (1 per approach)
  const radarBeams = {};
  const makeRadarBeam = (dir, isNS) => {
    const geo = isNS ? new THREE.BoxGeometry(8.5, 0.16, 1.4) : new THREE.BoxGeometry(1.4, 0.16, 8.5);
    const mat = new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.48 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(dir === 'N' ? -4.5 : dir === 'S' ? 4.5 : 0, 1.35, dir === 'W' ? 4.5 : dir === 'E' ? -4.5 : 0);
    scene.add(mesh);
    radarBeams[dir] = { mesh, mat, isNS };
    disposables.push(geo, mat);
  };
  makeRadarBeam('N', true);
  makeRadarBeam('S', true);
  makeRadarBeam('W', false);
  makeRadarBeam('E', false);

  // Animated 3D Active-Green Flow Chevrons inside intersection box
  const flowArrowGroup = new THREE.Group();
  const chevronShape = new THREE.Shape();
  chevronShape.moveTo(-1.1, -1.2);
  chevronShape.lineTo(0.8, 0);
  chevronShape.lineTo(-1.1, 1.2);
  chevronShape.lineTo(-0.4, 0);
  chevronShape.closePath();
  const chevronGeo = new THREE.ExtrudeGeometry(chevronShape, { depth: 0.08, bevelEnabled: false });
  chevronGeo.rotateX(-Math.PI / 2);
  const chevronMat = new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.65 });
  const chevrons = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(chevronGeo, chevronMat);
    m.position.y = 0.08;
    flowArrowGroup.add(m);
    return m;
  });
  scene.add(flowArrowGroup);
  disposables.push(chevronGeo, chevronMat);

  // Floating 3D Holographic Approach Signboards (always facing camera!)
  const holoBadges = {};
  const badgePositions = {
    N: [-4.5, 11.4, -18.5],
    S: [4.5, 11.4, 18.5],
    E: [18.5, 11.4, -4.5],
    W: [-18.5, 11.4, 4.5],
  };
  DIRECTIONS.forEach((dir) => {
    const badge = createHoloBadge(dir);
    badge.sprite.position.set(...badgePositions[dir]);
    scene.add(badge.sprite);
    holoBadges[dir] = badge;
    disposables.push(badge.tex, badge.mat);
  });

  // Overhead 3D Mast-Arm Traffic Signal Gantries
  const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.78 });
  const housingMat = new THREE.MeshStandardMaterial({ color: '#0a111e', roughness: 0.5, metalness: 0.5 });
  const lensGeo = new THREE.SphereGeometry(0.3, 12, 12);
  disposables.push(poleMat, housingMat, lensGeo);

  const signalHeads = {};
  const makeGantry = (dir, poleX, poleZ, armEndX, armEndZ, boxX, boxZ, armHorizontalX) => {
    const poleGeo = new THREE.CylinderGeometry(0.22, 0.28, 7.6, 10);
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(poleX, 3.8, poleZ);
    pole.castShadow = true;
    scene.add(pole);

    const armLen = Math.hypot(armEndX - poleX, armEndZ - poleZ);
    const armGeo = armHorizontalX
      ? new THREE.BoxGeometry(armLen, 0.24, 0.24)
      : new THREE.BoxGeometry(0.24, 0.24, armLen);
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set((poleX + armEndX) / 2, 7.1, (poleZ + armEndZ) / 2);
    arm.castShadow = true;
    scene.add(arm);

    const boxGeo = armHorizontalX
      ? new THREE.BoxGeometry(1.0, 2.45, 0.7)
      : new THREE.BoxGeometry(0.7, 2.45, 1.0);
    const box = new THREE.Mesh(boxGeo, housingMat);
    box.position.set(boxX, 6.25, boxZ);
    box.castShadow = true;
    scene.add(box);

    const makeLens = (yOff, colorHex) => {
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.12,
        roughness: 0.18,
      });
      const faceOff = 0.37;
      const lensA = new THREE.Mesh(lensGeo, mat);
      const lensB = new THREE.Mesh(lensGeo, mat);
      if (armHorizontalX) {
        lensA.position.set(boxX, 6.25 + yOff, boxZ + faceOff);
        lensB.position.set(boxX, 6.25 + yOff, boxZ - faceOff);
      } else {
        lensA.position.set(boxX + faceOff, 6.25 + yOff, boxZ);
        lensB.position.set(boxX - faceOff, 6.25 + yOff, boxZ);
      }
      scene.add(lensA, lensB);
      disposables.push(mat);
      return mat;
    };

    const red = makeLens(0.72, '#ef4444');
    const yellow = makeLens(0, '#f59e0b');
    const green = makeLens(-0.72, '#10b981');

    const glowLight = new THREE.PointLight('#ef4444', 12, 20, 1.5);
    glowLight.position.set(boxX, 5.2, boxZ);
    scene.add(glowLight);

    signalHeads[dir] = { red, yellow, green, glowLight };
    disposables.push(poleGeo, armGeo, boxGeo);
  };

  makeGantry('N', -10.8, -12.6, -2.8, -12.6, -4.5, -12.6, true);
  makeGantry('S', 10.8, 12.6, 2.8, 12.6, 4.5, 12.6, true);
  makeGantry('E', 12.6, -10.8, 12.6, -2.8, 12.6, -4.5, false);
  makeGantry('W', -12.6, 10.8, -12.6, 2.8, -12.6, 4.5, false);

  return { stopGlowMeshes, signalHeads, heatStrips, radarBeams, holoBadges, flowArrowGroup, chevrons, chevronMat, disposables };
}

function createVehicle3D(v) {
  const group = new THREE.Group();
  const L = v.length * SCALE;
  const W = v.width * SCALE;
  const H = v.type === 'bus' ? 2.15 : v.type === 'truck' ? 2.25 : v.type === 'motorcycle' ? 1.55 : 1.3;
  const bodyMat = new THREE.MeshStandardMaterial({ color: v.color, roughness: 0.3, metalness: 0.38 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1, metalness: 0.88 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 });
  const headMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  const brakeMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ef4444', emissiveIntensity: 0.15 });

  if (v.type === 'car') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(L, 0.56, W), bodyMat);
    base.position.y = 0.44;
    base.castShadow = true;
    group.add(base);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(L * 0.56, 0.46, W * 0.86), glassMat);
    cabin.position.set(-L * 0.05, 0.88, 0);
    cabin.castShadow = true;
    group.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(L * 0.46, 0.08, W * 0.82), bodyMat);
    roof.position.set(-L * 0.05, 1.12, 0);
    group.add(roof);
  } else if (v.type === 'bus') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(L, 1.68, W), bodyMat);
    body.position.y = 1.05;
    body.castShadow = true;
    group.add(body);
    const windows = new THREE.Mesh(new THREE.BoxGeometry(L * 0.92, 0.58, W + 0.04), glassMat);
    windows.position.set(0, 1.32, 0);
    group.add(windows);
    const acMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 });
    const ac1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, W * 0.62), acMat);
    ac1.position.set(-0.8, 1.98, 0);
    const ac2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, W * 0.58), acMat);
    ac2.position.set(0.75, 1.98, 0);
    group.add(ac1, ac2);
  } else if (v.type === 'truck') {
    const trailerMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5, metalness: 0.25 });
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(L * 0.72, 1.88, W), trailerMat);
    trailer.position.set(-L * 0.14, 1.18, 0);
    trailer.castShadow = true;
    group.add(trailer);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(L * 0.24, 1.28, W * 0.94), bodyMat);
    cab.position.set(L * 0.37, 0.88, 0);
    cab.castShadow = true;
    group.add(cab);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.45, W * 0.84), glassMat);
    wind.position.set(L * 0.46, 1.16, 0);
    group.add(wind);
  } else {
    const bike = new THREE.Mesh(new THREE.BoxGeometry(L * 0.88, 0.45, W * 0.6), bodyMat);
    bike.position.y = 0.42;
    bike.castShadow = true;
    group.add(bike);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.62, 0.46), new THREE.MeshStandardMaterial({ color: '#1e293b' }));
    torso.position.set(-0.08, 0.85, 0);
    group.add(torso);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 }));
    helmet.position.set(-0.02, 1.32, 0);
    group.add(helmet);
  }

  if (v.type !== 'motorcycle') {
    const wGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.2, 8);
    wGeo.rotateX(Math.PI / 2);
    const wx = L * 0.31;
    const wz = W * 0.5;
    [
      [wx, 0.22, wz],
      [wx, 0.22, -wz],
      [-wx, 0.22, wz],
      [-wx, 0.22, -wz],
    ].forEach(([x, y, z]) => {
      const wheel = new THREE.Mesh(wGeo, wheelMat);
      wheel.position.set(x, y, z);
      group.add(wheel);
    });
  }

  const hGeo = new THREE.BoxGeometry(0.08, 0.16, 0.24);
  if (v.type === 'motorcycle') {
    const h = new THREE.Mesh(hGeo, headMat);
    h.position.set(L * 0.46, 0.52, 0);
    group.add(h);
  } else {
    [-W * 0.32, W * 0.32].forEach((z) => {
      const h = new THREE.Mesh(hGeo, headMat);
      h.position.set(L / 2 + 0.01, 0.46, z);
      group.add(h);
    });
  }

  const bGeo = new THREE.BoxGeometry(0.08, 0.16, v.type === 'motorcycle' ? 0.28 : 0.26);
  if (v.type === 'motorcycle') {
    const b = new THREE.Mesh(bGeo, brakeMat);
    b.position.set(-L * 0.46, 0.52, 0);
    group.add(b);
  } else {
    [-W * 0.32, W * 0.32].forEach((z) => {
      const b = new THREE.Mesh(bGeo, brakeMat);
      b.position.set(-L / 2 - 0.01, 0.48, z);
      group.add(b);
    });
  }

  // 3D AI Detection Wireframe Bounding Box around vehicle!
  const boxGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(L + 0.55, H + 0.35, W + 0.55));
  const boxMat = new THREE.LineBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.72 });
  const detectBox = new THREE.LineSegments(boxGeo, boxMat);
  detectBox.position.y = (H + 0.35) / 2 + 0.05;
  group.add(detectBox);

  group.userData = { brakeMat, detectBox, boxMat };
  return group;
}

export default function Intersection3DView({ engine, snapshot }) {
  const containerRef = useRef(null);
  const [activePreset, setActivePreset] = useState('iso');
  const [autoRotate, setAutoRotate] = useState(true);
  const [showRadar, setShowRadar] = useState(true);
  const targetCamRef = useRef(null);
  const autoRotateRef = useRef(autoRotate);
  const showRadarRef = useRef(showRadar);

  useEffect(() => { autoRotateRef.current = autoRotate; }, [autoRotate]);
  useEffect(() => { showRadarRef.current = showRadar; }, [showRadar]);

  const applyPreset = (key) => {
    const p = CAMERA_PRESETS[key];
    if (!p) return;
    setActivePreset(key);
    setAutoRotate(false);
    targetCamRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !engine) return undefined;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040914');
    scene.fog = new THREE.FogExp2('#040914', 0.0075);

    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.5, 240);
    camera.position.set(...CAMERA_PRESETS.iso.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 12;
    controls.maxDistance = 90;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.55;
    controls.target.set(0, 1.5, 0);

    const onControlStart = () => { targetCamRef.current = null; };
    controls.addEventListener('start', onControlStart);

    // Rich smart-city lighting
    scene.add(new THREE.HemisphereLight('#7dd3fc', '#0f172a', 0.95));

    const moon = new THREE.DirectionalLight('#e0f2fe', 1.6);
    moon.position.set(28, 46, 24);
    moon.castShadow = true;
    moon.shadow.mapSize.width = 1024;
    moon.shadow.mapSize.height = 1024;
    moon.shadow.camera.near = 10;
    moon.shadow.camera.far = 120;
    moon.shadow.camera.left = -48;
    moon.shadow.camera.right = 48;
    moon.shadow.camera.top = 48;
    moon.shadow.camera.bottom = -48;
    scene.add(moon);

    const rimLight = new THREE.DirectionalLight('#22d3ee', 0.55);
    rimLight.position.set(-32, 20, -28);
    scene.add(rimLight);

    const city = buildCityEnvironment(scene);
    const vehicleMeshes = new Map();

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let rafId;
    let lastTs = performance.now();

    const animate = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const tSec = now / 1000;

      engine.tick(dt);

      const dirSignals = engine.smartController.getDirectionSignals();
      const stage = engine.smartController.stage;
      const skipEv =
        engine.smartController.lastSkipEvent && engine.simTime <= engine.smartController.lastSkipEvent.expiresAt
          ? engine.smartController.lastSkipEvent
          : null;
      const radarOn = showRadarRef.current;

      DIRECTIONS.forEach((dir) => {
        const s = stage === 'ALL_RED' ? 'red' : dirSignals[dir];
        const m = engine.smartMetrics.byDirection[dir];
        const isSkipped = Boolean(skipEv && skipEv.skippedDirections?.includes(dir) && s === 'red');
        const head = city.signalHeads[dir];
        if (head) {
          head.red.emissiveIntensity = s === 'red' ? 2.6 : 0.08;
          head.yellow.emissiveIntensity = s === 'yellow' ? 2.6 : 0.08;
          head.green.emissiveIntensity = s === 'green' ? 2.6 : 0.08;
          const col = s === 'green' ? '#10b981' : s === 'yellow' ? '#f59e0b' : '#ef4444';
          head.glowLight.color.set(col);
          head.glowLight.intensity = s === 'green' ? 16 : 9;
        }
        const stopMat = city.stopGlowMeshes[dir];
        if (stopMat) {
          const col = s === 'green' ? '#10b981' : s === 'yellow' ? '#f59e0b' : isSkipped ? '#a855f7' : '#ef4444';
          stopMat.color.set(col);
          stopMat.emissive.set(col);
        }

        const strip = city.heatStrips[dir];
        if (strip && m) {
          const len = Math.max(1.2, (m.density / 100) * 24);
          strip.mat.color.set(m.statusColor);
          if (strip.isNS) {
            strip.mesh.scale.set(1, 1, len);
            strip.mesh.position.z = dir === 'N' ? -13 - len / 2 : 13 + len / 2;
          } else {
            strip.mesh.scale.set(len, 1, 1);
            strip.mesh.position.x = dir === 'W' ? -13 - len / 2 : 13 + len / 2;
          }
        }

        // Sweep virtual AI radar beam
        const beam = city.radarBeams[dir];
        if (beam) {
          beam.mesh.visible = radarOn;
          const phase = ((tSec * 0.72 + (dir === 'N' ? 0 : dir === 'E' ? 0.25 : dir === 'S' ? 0.5 : 0.75)) % 1);
          const dist = 13.5 + phase * 24;
          if (beam.isNS) beam.mesh.position.z = dir === 'N' ? -dist : dist;
          else beam.mesh.position.x = dir === 'W' ? -dist : dist;
          beam.mat.color.set(
            s === 'green' ? '#10b981' : isSkipped ? '#a855f7' : m?.status === 'VERY HIGH' || m?.status === 'HIGH' ? '#f97316' : '#22d3ee'
          );
          beam.mat.opacity = Math.sin(phase * Math.PI) * 0.55;
        }

        // Update floating 3D holographic signboard
        const holo = city.holoBadges[dir];
        if (holo && m) {
          if (s === 'green') {
            holo.update(m.detectedCount, m.rank ?? '-', 'CLEARING', '#10b981', 'rgba(16,185,129,0.28)', '#6ee7b7');
          } else if (isSkipped) {
            holo.update(m.detectedCount, m.rank ?? '-', 'SKIPPED', '#a855f7', 'rgba(168,85,247,0.32)', '#e9d5ff');
          } else if (m.status === 'VERY HIGH' || m.status === 'HIGH') {
            holo.update(m.detectedCount, m.rank ?? '-', 'HIGH QUEUE', '#f97316', 'rgba(249,115,22,0.28)', '#fdba74');
          } else if (m.rank === 1 && m.detectedCount > 0) {
            holo.update(m.detectedCount, m.rank, 'PRIORITY', '#22d3ee', 'rgba(34,211,238,0.25)', '#a5f3fc');
          } else {
            holo.update(m.detectedCount, m.rank ?? '-', 'LOW WAIT', '#475569', 'rgba(51,65,85,0.45)', '#cbd5e1');
          }
        }
      });

      // Animate glowing flow chevrons through intersection box for active green phase
      const activeDirs = engine.smartController.phases[engine.smartController.activePhaseIdx]?.directions || [];
      if (stage === 'GREEN' && activeDirs.length > 0) {
        const d0 = activeDirs[0];
        city.flowArrowGroup.visible = true;
        city.chevronMat.color.set('#10b981');
        const drift = ((tSec * 8) % 6) - 3;
        city.chevrons.forEach((ch, idx) => {
          const offset = (idx - 1) * 4.5 + drift * 0.4;
          if (d0 === 'N') { ch.position.set(-4.5, 0.1, offset); ch.rotation.y = -Math.PI / 2; }
          else if (d0 === 'S') { ch.position.set(4.5, 0.1, -offset); ch.rotation.y = Math.PI / 2; }
          else if (d0 === 'W') { ch.position.set(offset, 0.1, 4.5); ch.rotation.y = 0; }
          else { ch.position.set(-offset, 0.1, -4.5); ch.rotation.y = Math.PI; }
        });
      } else {
        city.flowArrowGroup.visible = false;
      }

      // Sync 3D vehicles & wireframe AI detection brackets
      const liveIds = new Set();
      for (const v of engine.smartVehicles) {
        liveIds.add(v.id);
        let mesh = vehicleMeshes.get(v.id);
        if (!mesh) {
          mesh = createVehicle3D(v);
          scene.add(mesh);
          vehicleMeshes.set(v.id, mesh);
        }
        mesh.position.set((v.x - 400) * SCALE, 0, (v.y - 400) * SCALE);
        mesh.rotation.y = -v.angle;

        if (mesh.userData?.brakeMat) {
          const braking = v.braking || v.waiting || v.speed < 8;
          mesh.userData.brakeMat.emissiveIntensity = braking ? 2.8 : 0.15;
          mesh.userData.brakeMat.color.set(braking ? '#ff3b30' : '#7f1d1d');
        }
        if (mesh.userData?.detectBox && mesh.userData?.boxMat) {
          mesh.userData.detectBox.visible = radarOn && v.zone === 'approach';
          const sig = dirSignals[v.direction];
          const st = engine.smartMetrics.byDirection[v.direction]?.status;
          mesh.userData.boxMat.color.set(
            sig === 'green' ? '#34d399' : st === 'VERY HIGH' || st === 'HIGH' ? '#fb923c' : '#22d3ee'
          );
        }
      }

      for (const [id, mesh] of vehicleMeshes.entries()) {
        if (!liveIds.has(id)) {
          scene.remove(mesh);
          vehicleMeshes.delete(id);
        }
      }

      if (targetCamRef.current) {
        camera.position.lerp(targetCamRef.current.pos, 0.08);
        controls.target.lerp(targetCamRef.current.target, 0.08);
        if (camera.position.distanceTo(targetCamRef.current.pos) < 0.25) targetCamRef.current = null;
      }

      controls.autoRotate = autoRotateRef.current;
      controls.update();
      renderer.render(scene, camera);

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      vehicleMeshes.forEach((m) => scene.remove(m));
      vehicleMeshes.clear();
      city.disposables.forEach((d) => d.dispose?.());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [engine]);

  const sig = snapshot?.signal;
  const metrics = snapshot?.metrics;
  const ranking = metrics?.ranking || [];
  const skipEvent =
    sig?.lastSkipEvent && snapshot?.simTime <= sig.lastSkipEvent.expiresAt ? sig.lastSkipEvent : null;

  return (
    <div className="space-y-3">
      {/* Header Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-[#0c1425]/92 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-300">
            <Box className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-100">3D AI Vehicle Detection & Smart Skip</h2>
            <p className="text-[11px] text-slate-400">
              Drag to orbit 360° • Scroll to zoom • Holographic counters show live detected counts per road
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => engine.setScenario('demo_ew')}
            className="inline-flex items-center gap-1 rounded-lg border border-purple-500/50 bg-purple-500/15 px-2.5 py-1 text-xs font-semibold text-purple-200 hover:bg-purple-500/25 transition-all cursor-pointer"
          >
            <Sparkles className="h-3 w-3" />
            Demo: E/W Heavy
          </button>
          <button
            type="button"
            onClick={() => setShowRadar((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
              showRadar
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radar className="h-3 w-3" />
            AI Scan
          </button>
          <Camera className="h-3.5 w-3.5 text-slate-500 mx-0.5 hidden sm:block" />
          {Object.entries(CAMERA_PRESETS).map(([key, preset]) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                activePreset === key && !autoRotate
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAutoRotate((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
              autoRotate
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            {autoRotate ? <Pause className="h-3 w-3" /> : <RotateCw className="h-3 w-3" />}
            Orbit
          </button>
        </div>
      </div>

      {/* Prominent AI Skip Callout Banner */}
      {skipEvent && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-500/50 bg-gradient-to-r from-purple-950/70 via-indigo-950/60 to-emerald-950/55 px-4 py-2.5 font-mono text-xs text-purple-100 shadow-[0_0_25px_rgba(168,85,247,0.18)]">
          <div className="flex items-center gap-2 font-bold">
            <Zap className="h-4 w-4 text-purple-300 shrink-0" />
            <span>
              AI SKIPPED <span className="text-purple-300">{skipEvent.skippedLabel.toUpperCase()} ({skipEvent.skippedCount} veh)</span>
              {' → '}CLEARING <span className="text-emerald-300">{skipEvent.chosenLabel.toUpperCase()} ({skipEvent.chosenCount} veh detected!)</span>
            </span>
          </div>
          <span className="text-[10px] text-purple-300">Low-count skips: {sig?.skippedCount ?? 0}</span>
        </div>
      )}

      {/* Main 3D WebGL Viewport */}
      <div className="relative h-[62vh] min-h-[460px] max-h-[760px] w-full rounded-2xl border border-slate-700/80 bg-[#040914] overflow-hidden shadow-[0_0_60px_rgba(0,0,0,0.65)]">
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Top-Left Live Phase + Ranking HUD */}
        <div className="absolute top-3 left-3 flex flex-col gap-2 pointer-events-none">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#081020]/88 px-3 py-1.5 backdrop-blur-md">
              <span className={`h-2 w-2 rounded-full ${snapshot?.running ? 'bg-emerald-400 animate-subtle-pulse' : 'bg-amber-400'}`} />
              <span className="font-mono text-[11px] font-bold text-slate-200">
                {sig?.stage === 'ALL_RED' ? 'ALL-RED' : `${sig?.activePhaseShort} • ${sig?.stage}`} ({sig?.remaining ?? 0}s)
              </span>
            </div>
            {sig?.isClearingHighDensity && sig?.stage === 'GREEN' && (
              <div className="rounded-xl border border-emerald-400/55 bg-emerald-950/90 px-3 py-1.5 font-mono text-[11px] font-bold text-emerald-300 backdrop-blur-md">
                CLEARING MOST VEHICLES
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-slate-700/70 bg-[#081020]/84 px-2.5 py-1.5 backdrop-blur-md font-mono text-[10px]">
            <span className="text-cyan-400 font-bold">RANK:</span>
            {ranking.map((r, i) => (
              <span
                key={r.direction}
                className={`px-1.5 py-0.5 rounded font-bold ${
                  i === 0 && r.detectedCount > 0 ? 'bg-orange-500/25 text-orange-300' : 'text-slate-300'
                }`}
              >
                #{i + 1} {r.direction}:{r.detectedCount}
              </span>
            ))}
          </div>
        </div>

        {/* Bottom-Left Compact 4-Direction Density Pills */}
        <div className="absolute bottom-3 left-3 grid grid-cols-2 sm:grid-cols-4 gap-2 pointer-events-none">
          {DIRECTIONS.map((dir) => {
            const m = metrics?.byDirection?.[dir];
            const s = sig?.directionSignals?.[dir] || 'red';
            const led =
              s === 'green' ? 'bg-emerald-400 signal-glow-green' : s === 'yellow' ? 'bg-amber-400 signal-glow-yellow' : 'bg-red-500 signal-glow-red';
            return (
              <div
                key={dir}
                className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#081020]/88 px-2.5 py-1.5 backdrop-blur-md font-mono"
              >
                <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${led}`} />
                <div className="leading-tight">
                  <div className="text-[10px] font-bold text-slate-300">{DIRECTION_META[dir].label}</div>
                  <div className="text-[11px] font-bold" style={{ color: m?.statusColor }}>
                    {m?.detectedCount ?? 0} veh <span className="text-slate-500 font-normal">({m?.density ?? 0}%)</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom-Right Subtle Legend */}
        <div className="absolute bottom-3 right-3 hidden md:flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#081020]/88 px-3 py-1.5 text-[10px] font-mono text-slate-400 backdrop-blur-md pointer-events-none">
          <Compass className="h-3.5 w-3.5 text-cyan-400" />
          <span>WebGL 3D • {sig?.skippedCount ?? 0} low-count skips • {snapshot?.analytics?.passedTotal ?? 0} passed</span>
        </div>
      </div>
    </div>
  );
}
