// Cockpit instruments and screens: airspeed / altitude / attitude /
// throttle dials, compass ribbon, course minimap, race standings,
// gate banner, and the title, pause and results overlays.

import { gates, runway } from './world.js';

const INK = '#eef2fb';
const DIM = 'rgba(220,230,250,0.72)';
const AMBER = '#ffc456';
const CYAN = '#7ce0ff';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(10,16,38,0.58)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,240,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function dial(ctx, cx, cy, r, frac, label, value, colour) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8,12,30,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(170,200,245,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r * 0.78 : r * 0.86;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    ctx.strokeStyle = DIM;
    ctx.lineWidth = i % 5 === 0 ? 2 : 1;
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * r * 0.82, cy + Math.sin(na) * r * 0.82);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = DIM;
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillText(label, cx, cy + r * 0.52);
  ctx.fillStyle = INK;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(value, cx, cy + r * 0.52 + 17);
}

function attitude(ctx, cx, cy, r, pitch, bank) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-bank);
  const dy = pitch * r * 1.5;
  ctx.fillStyle = '#5d84c4';
  ctx.fillRect(-r * 1.6, -r * 1.6 + dy, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6a4e';
  ctx.fillRect(-r * 1.6, dy, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, dy); ctx.lineTo(r * 1.6, dy);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(170,200,245,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy); ctx.lineTo(cx - r * 0.16, cy);
  ctx.lineTo(cx, cy + r * 0.12); ctx.lineTo(cx + r * 0.16, cy);
  ctx.lineTo(cx + r * 0.55, cy);
  ctx.stroke();
}

function compass(ctx, w, heading) {
  const cw = 380, cx = w / 2, y = 34;
  panel(ctx, cx - cw / 2, y - 18, cw, 40, 10);
  const deg = ((heading * 180 / Math.PI) % 360 + 360) % 360;
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const bearing = Math.round((deg + d) / 5) * 5;
    const off = (bearing - deg) * 3.1;
    if (Math.abs(off) > cw / 2 - 8) continue;
    const norm = ((bearing % 360) + 360) % 360;
    if (names[norm]) {
      ctx.fillStyle = norm === 0 ? AMBER : INK;
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(names[norm], cx + off, y + 5);
    } else if (norm % 15 === 0) {
      ctx.fillStyle = DIM;
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText(String(norm / 10), cx + off, y + 4);
    } else {
      ctx.fillStyle = DIM;
      ctx.fillRect(cx + off, y - 4, 1.4, 7);
    }
  }
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + 13); ctx.lineTo(cx + 7, y + 13); ctx.lineTo(cx, y + 4);
  ctx.closePath();
  ctx.fillStyle = AMBER;
  ctx.fill();
}

function minimap(ctx, w, state) {
  const mw = 168, mh = 210, x = w - mw - 18, y = 84;
  panel(ctx, x, y, mw, mh, 12);
  const toMap = (wx, wz) => [
    x + mw / 2 + wx * 0.052,
    y + mh - 22 - (wz + 300) * 0.0215,
  ];
  // Valley walls hint.
  ctx.strokeStyle = 'rgba(150,170,220,0.35)';
  ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let z = -300; z <= 7600; z += 400) {
      const [mx, my] = toMap(side * (760 + Math.sin(z * 0.001) * 160), z);
      if (z === -300) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
    }
    ctx.stroke();
  }
  // Lake.
  const [lx, ly] = toMap(150, 5200);
  ctx.beginPath();
  ctx.ellipse(lx, ly, 40, 21, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(150,200,235,0.5)';
  ctx.fill();
  // Course line and gates.
  ctx.beginPath();
  gates.forEach((g, i) => {
    const [mx, my] = toMap(g.x, g.z);
    if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  });
  ctx.strokeStyle = 'rgba(255,196,86,0.55)';
  ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  gates.forEach((g, i) => {
    const [mx, my] = toMap(g.x, g.z);
    ctx.beginPath();
    ctx.arc(mx, my, i === state.nextGate ? 5 : 3, 0, Math.PI * 2);
    ctx.fillStyle = i < state.nextGate ? '#6fe3a5'
      : i === state.nextGate ? AMBER : CYAN;
    ctx.fill();
  });
  // Runway.
  const [rx, ry] = toMap(runway.x, 180);
  ctx.fillStyle = '#dfe6f2';
  ctx.fillRect(rx - 2, ry - 9, 4, 18);
  // Aircraft markers with heading ticks.
  const marker = (plane, colour) => {
    const [mx, my] = toMap(plane.x, plane.z);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(plane.heading);
    ctx.beginPath();
    ctx.moveTo(0, -7); ctx.lineTo(4.5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.restore();
  };
  marker(state.bot, '#ff7d92');
  marker(state.player, '#ffffff');
  ctx.fillStyle = DIM;
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('AURORA VALE', x + 10, y + 16);
}

function racePanel(ctx, state) {
  const x = 18, y = 84, w = 216, h = 118;
  panel(ctx, x, y, w, h, 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillText('GRAND PRIX · GATE RACE', x + 14, y + 20);
  const rows = [
    { name: 'YOU', gate: state.nextGate, colour: '#ffffff', prog: state.playerProgress },
    { name: 'VEX (BOT)', gate: state.bot.gate, colour: '#ff7d92', prog: state.botProgress },
  ].sort((a, b) => b.prog - a.prog);
  rows.forEach((row, i) => {
    const ry = y + 48 + i * 34;
    ctx.fillStyle = i === 0 ? AMBER : DIM;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(`P${i + 1}`, x + 14, ry);
    ctx.fillStyle = row.colour;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(row.name, x + 52, ry);
    ctx.fillStyle = DIM;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(row.gate >= gates.length ? 'LANDING' : `gate ${row.gate + 1}/${gates.length}`,
      x + w - 14, ry);
    ctx.textAlign = 'left';
    // Progress bar.
    ctx.fillStyle = 'rgba(150,175,225,0.25)';
    ctx.fillRect(x + 52, ry + 7, w - 66, 4);
    ctx.fillStyle = row.colour;
    ctx.fillRect(x + 52, ry + 7, (w - 66) * Math.min(1, row.prog / (gates.length + 1)), 4);
  });
}

export function drawHud(ctx, w, h, state) {
  const p = state.player;
  compass(ctx, w, p.heading);
  racePanel(ctx, state);
  minimap(ctx, w, state);

  // Instrument cluster, bottom centre.
  const cy = h - 86;
  dial(ctx, w / 2 - 176, cy, 58, p.speed / 130, 'KNOTS',
    String(Math.round(p.speed * 1.944)), CYAN);
  attitude(ctx, w / 2, cy, 62, p.pitch, p.bank);
  dial(ctx, w / 2 + 176, cy, 58, Math.max(0, p.y) / 900, 'ALT FT',
    String(Math.round(p.y * 3.281)), AMBER);
  // Throttle lever gauge.
  const tx = w / 2 + 268, ty = cy - 58;
  panel(ctx, tx, ty, 34, 116, 9);
  ctx.fillStyle = 'rgba(150,175,225,0.25)';
  ctx.fillRect(tx + 13, ty + 12, 8, 76);
  ctx.fillStyle = AMBER;
  const th = 76 * p.throttle;
  ctx.fillRect(tx + 13, ty + 12 + 76 - th, 8, th);
  ctx.fillStyle = DIM;
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THR', tx + 17, ty + 104);

  // Race clock and gate callout, top centre under the compass.
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText(formatTime(state.raceTime), w / 2, 96);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  const callout = state.nextGate >= gates.length
    ? 'ALL GATES CLEAR — LAND ON THE STRIP'
    : `GATE ${state.nextGate + 1} OF ${gates.length} · ${Math.round(state.gateDistance)} m`;
  ctx.fillText(callout, w / 2, 118);

  if (state.banner && state.bannerUntil > state.now) {
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillStyle = AMBER;
    ctx.fillText(state.banner, w / 2, h * 0.3);
  }
  if (p.stalled) {
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillStyle = '#ff6b6b';
    ctx.fillText('STALL — NOSE DOWN', w / 2, h * 0.38);
  }
  // Guide arrow toward the next gate when it is off-centre.
  if (state.gateBearing !== null && Math.abs(state.gateBearing) > 0.12) {
    const ax = w / 2 + Math.sign(state.gateBearing) * 150;
    const ay = h * 0.42;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(state.gateBearing > 0 ? Math.PI / 2 : -Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -16); ctx.lineTo(11, 10); ctx.lineTo(0, 4); ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,196,86,0.9)';
    ctx.fill();
    ctx.restore();
  }
}

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function centreText(ctx, w, lines) {
  ctx.textAlign = 'center';
  for (const [text, y, font, colour] of lines) {
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.fillText(text, w / 2, y);
  }
}

export function drawTitle(ctx, w, h, time) {
  const g = ctx.createLinearGradient(0, h * 0.42, 0, h);
  g.addColorStop(0, 'rgba(8,12,32,0)');
  g.addColorStop(1, 'rgba(8,12,32,0.72)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.42, w, h * 0.58);
  centreText(ctx, w, [
    ['AURORA VALE', h * 0.56, '800 76px system-ui, sans-serif', '#ffffff'],
    ['G R A N D   P R I X', h * 0.56 + 44, '700 30px system-ui, sans-serif', AMBER],
    ['Race VEX, the valley bot, through 12 dawn gates — then land on the strip.',
      h * 0.56 + 92, '500 19px system-ui, sans-serif', INK],
    ['Mouse steers · W/S throttle · Shift boost · C camera · P pause · M mute',
      h * 0.56 + 124, '500 16px system-ui, sans-serif', DIM],
  ]);
  if (Math.sin(time * 3.2) > -0.25) {
    centreText(ctx, w, [
      ['CLICK OR PRESS ENTER TO RACE', h * 0.56 + 178,
        '800 22px system-ui, sans-serif', CYAN],
    ]);
  }
}

export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(6,10,28,0.55)';
  ctx.fillRect(0, 0, w, h);
  centreText(ctx, w, [
    ['PAUSED', h * 0.44, '800 54px system-ui, sans-serif', '#ffffff'],
    ['P or Esc to resume · R to restart the race', h * 0.44 + 46,
      '500 18px system-ui, sans-serif', DIM],
  ]);
}

export function drawResults(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(6,10,28,0.45)';
  ctx.fillRect(0, 0, w, h);
  const won = state.winner === 'you';
  panel(ctx, w / 2 - 300, h * 0.2, 600, 360, 18);
  centreText(ctx, w, [
    [won ? 'YOU WIN THE VALE' : 'VEX TAKES THE VALE', h * 0.2 + 78,
      '800 44px system-ui, sans-serif', won ? AMBER : '#ff7d92'],
    [`Your time  ${formatTime(state.playerTime)}`, h * 0.2 + 150,
      '700 24px system-ui, sans-serif', INK],
    [`VEX time  ${state.botTime ? formatTime(state.botTime) : '—'}`,
      h * 0.2 + 192, '700 24px system-ui, sans-serif', DIM],
    [`Gates threaded  ${state.gatesHit}/${gates.length} · clean streak best ${state.bestStreak}`,
      h * 0.2 + 240, '500 18px system-ui, sans-serif', INK],
    [`Landing  ${state.landingGrade}`, h * 0.2 + 274,
      '500 18px system-ui, sans-serif', INK],
    ['ENTER — race again', h * 0.2 + 326, '800 20px system-ui, sans-serif', CYAN],
  ]);
}
