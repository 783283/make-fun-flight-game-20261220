// Canvas renderer: a small perspective projector over the seeded valley.
// Dawn sky with aurora ribbons, faceted snow peaks, a terrain mesh,
// frozen lake, pine forest, lit cabins, glowing race gates, the home
// strip, and two low-poly aircraft (you and VEX) in chase or cockpit view.

import { peaks, pines, cabins, gates, runway, terrainHeight } from './world.js';

const FOV = 1.15; // focal length in screen-height units

export function makeCamera(plane, view, time) {
  const back = view === 'cockpit' ? 0.5 : 25;
  const up = view === 'cockpit' ? 2.2 : 7.5;
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  const cam = {
    x: plane.x - fx * back,
    y: plane.y + up - Math.sin(plane.pitch) * back * 0.55,
    z: plane.z - fz * back,
    heading: plane.heading,
    pitch: plane.pitch * 0.72 - 0.02,
    bank: plane.bank * 0.55,
  };
  if (view === 'title') { // slow orbit for the title screen
    const a = time * 0.07;
    cam.x = plane.x + Math.sin(a) * 46;
    cam.z = plane.z + Math.cos(a) * 46;
    cam.y = plane.y + 13;
    cam.heading = Math.atan2(plane.x - cam.x, plane.z - cam.z);
    cam.pitch = -0.16; cam.bank = 0;
  }
  const ch = Math.cos(cam.heading), sh = Math.sin(cam.heading);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  cam.fwd = [sh * cp, sp, ch * cp];
  cam.right = [ch, 0, -sh];
  cam.up = [
    cam.fwd[1] * cam.right[2] - cam.fwd[2] * cam.right[1],
    cam.fwd[2] * cam.right[0] - cam.fwd[0] * cam.right[2],
    cam.fwd[0] * cam.right[1] - cam.fwd[1] * cam.right[0],
  ];
  return cam;
}

function project(cam, w, h, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  let cx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
  let cy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  const cz = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
  if (cz < 1.2) return null;
  const cb = Math.cos(cam.bank), sb = Math.sin(cam.bank);
  const rx = cx * cb - cy * sb, ry = cx * sb + cy * cb;
  cx = rx; cy = ry;
  const f = h * FOV;
  return { x: w / 2 + (cx / cz) * f, y: h / 2 - (cy / cz) * f, z: cz, s: f / cz };
}

function poly(ctx, pts, fill) {
  if (pts.some(p => !p)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function mix(a, b, t) {
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
}

function drawSky(ctx, w, h, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#141c44');
  g.addColorStop(0.38, '#2c3a74');
  g.addColorStop(0.62, '#7a5a8e');
  g.addColorStop(0.8, '#e08a5f');
  g.addColorStop(1, '#f7c489');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Stars fading toward the horizon.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 130; i++) {
    const sx = ((i * 379.7) % w + w) % w;
    const sy = ((i * 197.3) % (h * 0.42));
    ctx.globalAlpha = 0.25 + 0.55 * (1 - sy / (h * 0.42));
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;

  // Aurora ribbons drifting overhead.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const y = h * (0.1 + band * 0.055)
        + Math.sin(x * 0.004 + time * 0.24 + band * 1.7) * 26
        + Math.sin(x * 0.011 - time * 0.13) * 10;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band === 1 ? 'rgba(110,255,190,0.20)' : 'rgba(80,220,255,0.13)';
    ctx.lineWidth = 30 - band * 7;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Rising sun low in the east, with a halo.
  const sun = project(cam, w, h, cam.x + 9000, cam.y + 620, cam.z + 5200);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, 260);
    halo.addColorStop(0, 'rgba(255,214,150,0.85)');
    halo.addColorStop(0.25, 'rgba(255,170,110,0.35)');
    halo.addColorStop(1, 'rgba(255,150,100,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sun.x - 260, sun.y - 260, 520, 520);
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe9bd';
    ctx.fill();
  }
}

function drawPeaks(ctx, w, h, cam) {
  const list = peaks
    .map(p => ({ p, d: Math.hypot(p.x - cam.x, p.z - cam.z) }))
    .filter(o => o.d < 15000)
    .sort((a, b) => b.d - a.d);
  for (const { p, d } of list) {
    const baseY = terrainHeight(p.x, p.z) - 60;
    const apex = project(cam, w, h, p.x, baseY + p.h, p.z);
    const left = project(cam, w, h, p.x - p.r, baseY, p.z);
    const right = project(cam, w, h, p.x + p.r, baseY, p.z);
    const mid = project(cam, w, h, p.x + p.r * 0.18, baseY, p.z + p.r * 0.3);
    if (!apex || !left || !right || !mid) continue;
    const fog = Math.min(1, d / 13000);
    const lit = mix([233, 224, 238], [122, 116, 168], fog * 0.85);
    const shade = mix([148, 138, 188], [96, 92, 140], fog * 0.85);
    const rock = mix([104, 96, 138], [80, 76, 118], fog * 0.85);
    poly(ctx, [left, apex, mid], shade);
    poly(ctx, [mid, apex, right], lit);
    // Snow cap highlight near the summit.
    const capL = { x: apex.x + (left.x - apex.x) * 0.34, y: apex.y + (left.y - apex.y) * 0.34 };
    const capR = { x: apex.x + (right.x - apex.x) * 0.3, y: apex.y + (right.y - apex.y) * 0.3 };
    poly(ctx, [capL, apex, capR], mix([255, 246, 238], [170, 162, 200], fog));
    void rock;
  }
}

function drawTerrain(ctx, w, h, cam) {
  const cell = 420, span = 13;
  const gx = Math.round(cam.x / cell), gz = Math.round(cam.z / cell);
  const quads = [];
  for (let i = -span; i < span; i++) {
    for (let j = -span; j < span; j++) {
      const x0 = (gx + i) * cell, z0 = (gz + j) * cell;
      const cxm = x0 + cell / 2, czm = z0 + cell / 2;
      const d = Math.hypot(cxm - cam.x, czm - cam.z);
      if (d > 6800) continue;
      quads.push({ x0, z0, d });
    }
  }
  quads.sort((a, b) => b.d - a.d);
  for (const q of quads) {
    const corners = [
      [q.x0, q.z0], [q.x0 + cell, q.z0],
      [q.x0 + cell, q.z0 + cell], [q.x0, q.z0 + cell],
    ];
    const pts = corners.map(([x, z]) => project(cam, w, h, x, terrainHeight(x, z), z));
    if (pts.some(p => !p)) continue;
    const hm = terrainHeight(q.x0 + cell / 2, q.z0 + cell / 2);
    const fog = Math.min(1, q.d / 6400);
    let col;
    if (hm > 470) col = mix([242, 236, 246], [140, 130, 178], fog);
    else if (hm > 300) col = mix([186, 180, 210], [116, 110, 156], fog);
    else if (hm > 130) col = mix([122, 142, 146], [88, 94, 130], fog);
    else col = mix([98, 130, 122], [74, 84, 120], fog);
    poly(ctx, pts, col);
  }
  // Frozen lake: a pale mirror disc east of the village.
  const lakePts = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const x = 150 + Math.cos(a) * 780, z = 5200 + Math.sin(a) * 980;
    lakePts.push(project(cam, w, h, x, terrainHeight(150, 5200) + 6, z));
  }
  if (lakePts.every(p => p)) {
    poly(ctx, lakePts, 'rgba(196,222,240,0.92)');
    const glint = project(cam, w, h, 420, terrainHeight(150, 5200) + 8, 5000);
    if (glint) {
      ctx.beginPath();
      ctx.ellipse(glint.x, glint.y, 90 * glint.s / 40, 7 * glint.s / 40, -0.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,205,150,0.55)';
      ctx.fill();
    }
  }
}

function drawProps(ctx, w, h, cam, time) {
  const items = [];
  for (const t of pines) {
    const d = Math.hypot(t.x - cam.x, t.z - cam.z);
    if (d < 3400) items.push({ kind: 'pine', o: t, d });
  }
  for (const c of cabins) {
    const d = Math.hypot(c.x - cam.x, c.z - cam.z);
    if (d < 5200) items.push({ kind: 'cabin', o: c, d });
  }
  items.sort((a, b) => b.d - a.d);
  for (const { kind, o } of items) {
    if (kind === 'pine') {
      const base = project(cam, w, h, o.x, o.y, o.z);
      const top = project(cam, w, h, o.x, o.y + o.s, o.z);
      if (!base || !top) continue;
      const halfW = Math.max(1, o.s * 0.34 * base.s);
      const fog = Math.min(1, base.z / 3400);
      ctx.fillStyle = mix([38, 74, 66], [70, 76, 110], fog);
      ctx.beginPath();
      ctx.moveTo(base.x - halfW, base.y);
      ctx.lineTo(top.x, top.y);
      ctx.lineTo(base.x + halfW, base.y);
      ctx.closePath(); ctx.fill();
      // Snow dusting on the crown.
      ctx.fillStyle = `rgba(240,240,248,${0.5 * (1 - fog)})`;
      ctx.beginPath();
      ctx.moveTo(top.x - halfW * 0.32, top.y + (base.y - top.y) * 0.3);
      ctx.lineTo(top.x, top.y);
      ctx.lineTo(top.x + halfW * 0.32, top.y + (base.y - top.y) * 0.3);
      ctx.closePath(); ctx.fill();
    } else {
      const hw = o.w / 2, hh = o.w * 0.62;
      const c = Math.cos(o.rot), s = Math.sin(o.rot);
      const corner = (lx, ly, lz) => project(cam, w, h,
        o.x + lx * c - lz * s, o.y + ly, o.z + lx * s + lz * c);
      const a = corner(-hw, 0, -hw), b = corner(hw, 0, -hw);
      const c2 = corner(hw, hh, -hw), d2 = corner(-hw, hh, -hw);
      const ridge = corner(0, hh * 1.55, -hw);
      if (!a || !b || !c2 || !d2 || !ridge) continue;
      poly(ctx, [a, b, c2, d2], '#5a4638');
      poly(ctx, [d2, c2, ridge], '#e8e2ee');
      // Warm window glow.
      const win = corner(0, hh * 0.45, -hw - 0.4);
      if (win) {
        const flicker = 0.75 + 0.25 * Math.sin(time * 3 + o.x);
        ctx.fillStyle = `rgba(255,190,90,${flicker})`;
        const ws = Math.max(1.2, 1.5 * win.s);
        ctx.fillRect(win.x - ws / 2, win.y - ws / 2, ws, ws);
      }
    }
  }
}

function drawRunway(ctx, w, h, cam, time) {
  const hw = runway.width / 2;
  const corners = [
    [runway.x - hw, runway.z0], [runway.x + hw, runway.z0],
    [runway.x + hw, runway.z1], [runway.x - hw, runway.z1],
  ].map(([x, z]) => project(cam, w, h, x, runway.y, z));
  if (corners.every(p => p)) poly(ctx, corners, '#3c414e');
  // Centreline dashes and threshold bars.
  ctx.fillStyle = '#e8ecf4';
  for (let z = runway.z1 + 40; z < runway.z0 - 30; z += 90) {
    const a = project(cam, w, h, runway.x - 1.6, runway.y + 0.4, z);
    const b = project(cam, w, h, runway.x + 1.6, runway.y + 0.4, z);
    const c = project(cam, w, h, runway.x + 1.6, runway.y + 0.4, z + 42);
    const d = project(cam, w, h, runway.x - 1.6, runway.y + 0.4, z + 42);
    if (a && b && c && d) poly(ctx, [a, b, c, d], '#dfe6f2');
  }
  // Edge lights, amber, pulsing in sequence toward the threshold.
  for (let z = runway.z1; z <= runway.z0; z += 80) {
    for (const side of [-1, 1]) {
      const p = project(cam, w, h, runway.x + side * (hw + 4), runway.y + 1.6, z);
      if (!p) continue;
      const pulse = 0.55 + 0.45 * Math.sin(time * 4 - z * 0.02);
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.1, 0.55 * p.s), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,178,84,${pulse})`;
      ctx.fill();
    }
  }
}

function drawGates(ctx, w, h, cam, nextGate, time) {
  const order = gates.map((g, i) => ({ g, i, d: Math.hypot(g.x - cam.x, g.z - cam.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { g, i } of order) {
    const centre = project(cam, w, h, g.x, g.y, g.z);
    if (!centre) continue;
    const radius = g.r * centre.s;
    if (radius < 2) continue;
    const isNext = i === nextGate;
    const done = i < nextGate;
    const pulse = isNext ? 0.75 + 0.25 * Math.sin(time * 5) : 1;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = done ? 'rgba(120,200,160,0.35)'
      : isNext ? `rgba(255,196,86,${pulse})` : 'rgba(120,220,255,0.55)';
    ctx.lineWidth = Math.max(1.6, radius * 0.055);
    ctx.stroke();
    if (isNext) {
      ctx.beginPath();
      ctx.arc(centre.x, centre.y, radius * 1.14, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,196,86,0.25)';
      ctx.lineWidth = Math.max(1, radius * 0.03);
      ctx.stroke();
      // Beacon column so the next gate reads from far away.
      const top = project(cam, w, h, g.x, g.y + 420, g.z);
      if (top) {
        ctx.beginPath();
        ctx.moveTo(centre.x, centre.y);
        ctx.lineTo(top.x, top.y);
        ctx.strokeStyle = 'rgba(255,196,86,0.20)';
        ctx.lineWidth = Math.max(1, radius * 0.05);
        ctx.stroke();
      }
    }
    // Gate number tag.
    if (radius > 14) {
      ctx.font = `700 ${Math.min(30, radius * 0.42)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = done ? 'rgba(160,230,190,0.8)' : 'rgba(255,240,210,0.95)';
      ctx.fillText(String(i + 1), centre.x, centre.y - radius - 8);
    }
  }
}

// Low-poly aircraft from transformed polygons; colours per pilot.
const PLANE_PARTS = [
  // fuselage spine, nose to tail
  { pts: [[0, 0.4, 4.6], [0.75, 0.1, 1.6], [0.6, 0.35, -2.6], [0, 0.75, -4.2],
          [-0.6, 0.35, -2.6], [-0.75, 0.1, 1.6]], shade: 1 },
  { pts: [[0, 0.4, 4.6], [0.75, 0.1, 1.6], [0.55, -0.55, 0.8], [0, -0.6, 3.4]], shade: 0.72 },
  { pts: [[0, 0.4, 4.6], [-0.55, -0.55, 0.8], [-0.75, 0.1, 1.6], [0, -0.6, 3.4]], shade: 0.82 },
  // main wing
  { pts: [[-6.4, 0.15, 0.4], [6.4, 0.15, 0.4], [5.6, 0.05, -1.15], [-5.6, 0.05, -1.15]], shade: 0.94, accent: true },
  // tailplane and fin
  { pts: [[-2.3, 0.55, -3.9], [2.3, 0.55, -3.9], [1.9, 0.5, -4.7], [-1.9, 0.5, -4.7]], shade: 0.9, accent: true },
  { pts: [[0, 0.6, -3.2], [0, 2.1, -4.4], [0, 0.7, -4.8]], shade: 1.05, accent: true },
  // canopy
  { pts: [[0, 1.05, 1.9], [0.5, 0.55, 0.7], [0, 0.8, -0.9], [-0.5, 0.55, 0.7]], shade: 0, glass: true },
];

export function drawPlane(ctx, w, h, cam, plane, colours, time) {
  const ch = Math.cos(plane.heading), sh = Math.sin(plane.heading);
  const cp = Math.cos(plane.pitch), sp = Math.sin(plane.pitch);
  const cb = Math.cos(plane.bank), sb = Math.sin(plane.bank);
  const toWorld = ([lx, ly, lz]) => {
    // bank about the longitudinal axis, then pitch, then heading
    const bx = lx * cb - ly * sb, by = lx * sb + ly * cb, bz = lz;
    const py = by * cp + bz * sp, pz = -by * sp + bz * cp;
    return [plane.x + bx * ch + pz * sh, plane.y + py, plane.z - bx * sh + pz * ch];
  };
  const faces = PLANE_PARTS.map(part => {
    const world = part.pts.map(toWorld);
    const depth = world.reduce((s, p) =>
      s + Math.hypot(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z), 0) / world.length;
    return { part, pts: world.map(p => project(cam, w, h, p[0], p[1], p[2])), depth };
  }).sort((a, b) => b.depth - a.depth);
  for (const { part, pts } of faces) {
    if (pts.some(p => !p)) continue;
    const base = part.glass ? [70, 140, 190]
      : part.accent ? colours.accent : colours.body;
    const s = part.glass ? 1 : part.shade;
    poly(ctx, pts, mix([0, 0, 0], base, Math.min(1, s)));
    ctx.strokeStyle = 'rgba(20,24,44,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath(); ctx.stroke();
  }
  // Spinning propeller disc and nav lights.
  const nose = toWorld([0, 0.1, 4.9]);
  const np = project(cam, w, h, nose[0], nose[1], nose[2]);
  if (np) {
    ctx.beginPath();
    ctx.ellipse(np.x, np.y, 2.5 * np.s, 2.5 * np.s, plane.bank, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(220,228,240,0.16)';
    ctx.fill();
    const a = time * 46;
    ctx.beginPath();
    ctx.moveTo(np.x + Math.cos(a) * 2.4 * np.s, np.y + Math.sin(a) * 2.4 * np.s);
    ctx.lineTo(np.x - Math.cos(a) * 2.4 * np.s, np.y - Math.sin(a) * 2.4 * np.s);
    ctx.strokeStyle = 'rgba(30,34,52,0.7)';
    ctx.lineWidth = Math.max(1, 0.22 * np.s);
    ctx.stroke();
  }
  for (const [lx, colour] of [[-6.4, '#ff5a5a'], [6.4, '#5aff8a']]) {
    const tip = toWorld([lx, 0.15, 0.1]);
    const tp = project(cam, w, h, tip[0], tip[1], tip[2]);
    if (!tp) continue;
    ctx.beginPath();
    ctx.arc(tp.x, tp.y, Math.max(1.2, 0.3 * tp.s), 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

function drawCockpitFrame(ctx, w, h, bank) {
  // Dashboard silhouette and canopy pillars for the cockpit view.
  ctx.save();
  ctx.translate(w / 2, h);
  ctx.rotate(-bank * 0.35);
  ctx.beginPath();
  ctx.ellipse(0, h * 0.16, w * 0.62, h * 0.34, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(w * 0.62, h * 0.2);
  ctx.lineTo(-w * 0.62, h * 0.2);
  ctx.closePath();
  ctx.fillStyle = '#141a30';
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,180,230,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + side * w * 0.5, h);
    ctx.lineTo(w / 2 + side * w * 0.34, h * 0.52);
    ctx.lineTo(w / 2 + side * w * 0.4, h * 0.5);
    ctx.lineTo(w / 2 + side * w * 0.58, h);
    ctx.closePath();
    ctx.fillStyle = 'rgba(16,22,44,0.92)';
    ctx.fill();
  }
}

export function drawWorld(ctx, w, h, cam, state, time) {
  drawSky(ctx, w, h, cam, time);
  // Ground base below the horizon so dropped near quads never show sky.
  const horizonY = h / 2 - Math.tan(cam.pitch) * h * FOV;
  const gg = ctx.createLinearGradient(0, horizonY, 0, h);
  gg.addColorStop(0, '#7d8aa8');
  gg.addColorStop(0.25, '#5f7a76');
  gg.addColorStop(1, '#3d5a56');
  ctx.fillStyle = gg;
  ctx.fillRect(0, Math.max(0, horizonY), w, h);
  drawPeaks(ctx, w, h, cam);
  drawTerrain(ctx, w, h, cam);
  drawRunway(ctx, w, h, cam, time);
  drawProps(ctx, w, h, cam, time);
  drawGates(ctx, w, h, cam, state.nextGate, time);
  // Rival first, then the player on top in chase/title views.
  drawPlane(ctx, w, h, cam, state.bot,
    { body: [196, 62, 84], accent: [250, 214, 120] }, time);
  if (state.view !== 'cockpit') {
    drawPlane(ctx, w, h, cam, state.player,
      { body: [240, 238, 232], accent: [38, 118, 196] }, time);
  } else {
    drawCockpitFrame(ctx, w, h, state.player.bank);
  }
}
