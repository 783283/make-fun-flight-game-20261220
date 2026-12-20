// VEX, the rival bot: an AI pilot racing the same gate line.
// It steers toward a look-ahead point on the course, banks into turns,
// wobbles like a human hand is on the stick, and eases off or presses
// on a little depending on the gap, so races stay close but honest.

import { gates, runway } from './world.js';

export function makeBot() {
  return {
    name: 'VEX',
    x: 26, y: 0, z: 560, heading: 0, pitch: 0, bank: 0,
    speed: 60, gate: 0, finished: false, finishTime: 0,
    wobblePhase: Math.random() * Math.PI * 2,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Target point: current gate, blended toward the next one when close,
// then the runway threshold once every gate is cleared.
function targetFor(bot) {
  if (bot.gate >= gates.length) return { x: runway.x, y: runway.y + 14, z: runway.z0 };
  const g = gates[bot.gate];
  const dx = g.x - bot.x, dy = g.y - bot.y, dz = g.z - bot.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < g.r * 0.95) { bot.gate++; return targetFor(bot); }
  const next = gates[Math.min(bot.gate + 1, gates.length - 1)];
  const blend = Math.max(0, 1 - dist / 900) * 0.35;
  return {
    x: g.x + (next.x - g.x) * blend,
    y: g.y + (next.y - g.y) * blend,
    z: g.z + (next.z - g.z) * blend,
  };
}

export function stepBot(bot, dt, raceTime, playerProgress) {
  if (bot.finished) { // victory lap: gentle climb away
    bot.heading += dt * 0.12;
    bot.y += dt * 6;
    bot.x += Math.sin(bot.heading) * bot.speed * dt;
    bot.z += Math.cos(bot.heading) * bot.speed * dt;
    return;
  }
  const t = targetFor(bot);
  const dx = t.x - bot.x, dy = t.y - bot.y, dz = t.z - bot.z;
  const wantHeading = Math.atan2(dx, dz);
  const turn = wrapAngle(wantHeading - bot.heading);
  const turnRate = Math.max(-0.55, Math.min(0.55, turn * 1.6));
  bot.heading += turnRate * dt;
  bot.bank += ((-turnRate * 1.15) - bot.bank) * Math.min(1, dt * 3);

  const horiz = Math.max(1, Math.hypot(dx, dz));
  const wantPitch = Math.atan2(dy, horiz);
  bot.pitch += (wantPitch - bot.pitch) * Math.min(1, dt * 2.2);

  // Cruise near 74 m/s; press when behind the player, relax when ahead.
  const myProgress = bot.gate + 1 - Math.min(1, Math.hypot(dx, dy, dz) / 1600);
  const gap = playerProgress - myProgress;
  const cruise = 74 + Math.max(-5, Math.min(7, gap * 6));
  bot.speed += (cruise - bot.speed) * Math.min(1, dt * 0.5);

  bot.wobblePhase += dt * 2.3;
  const wobble = Math.sin(bot.wobblePhase) * 1.6;
  const vx = Math.sin(bot.heading) * Math.cos(bot.pitch);
  const vz = Math.cos(bot.heading) * Math.cos(bot.pitch);
  bot.x += vx * bot.speed * dt;
  bot.z += vz * bot.speed * dt;
  bot.y += (Math.sin(bot.pitch) * bot.speed + wobble) * dt;

  if (bot.gate >= gates.length && bot.z < runway.z0 + 60 && bot.y < runway.y + 30) {
    bot.finished = true;
    bot.finishTime = raceTime;
  }
}

export function botProgress(bot) {
  if (bot.finished) return gates.length + 1;
  const g = gates[Math.min(bot.gate, gates.length - 1)];
  const d = Math.hypot(g.x - bot.x, g.y - bot.y, g.z - bot.z);
  return bot.gate + 1 - Math.min(1, d / 1600);
}
