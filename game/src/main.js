// Aurora Vale Grand Prix — main loop, flight model and race logic.
// You race VEX, an AI bot pilot, through 12 gates over a dawn alpine
// valley, then land on the home strip. First to touch down wins.

import { gates, runway, startPose, terrainHeight } from './world.js';
import { makeBot, stepBot, botProgress } from './bot.js';
import { makeCamera, drawWorld } from './render.js';
import { drawHud, drawTitle, drawPause, drawResults } from './hud.js';
import { startAudio, updateAudio, gateChime, thud, fanfare } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const keys = new Set();
let mouseX = 0, mouseY = 0, mouseSeen = false;

const state = {
  mode: 'title',           // title | race | pause | results
  view: 'chase',           // chase | cockpit
  now: 0,
  raceTime: 0,
  nextGate: 0,
  gatesHit: 0,
  streak: 0,
  bestStreak: 0,
  banner: '',
  bannerUntil: 0,
  gateDistance: 0,
  gateBearing: null,
  playerProgress: 0,
  botProgress: 0,
  winner: null,
  playerTime: 0,
  botTime: 0,
  landingGrade: '',
  muted: false,
  player: null,
  bot: null,
};

function resetRace() {
  state.player = {
    x: startPose.x, y: startPose.y, z: startPose.z,
    heading: startPose.heading, pitch: 0.02, bank: 0,
    speed: startPose.speed, throttle: 0.72, stalled: false, landed: false,
  };
  state.bot = makeBot();
  state.bot.y = startPose.y + 4;
  state.raceTime = 0;
  state.nextGate = 0;
  state.gatesHit = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.winner = null;
  state.playerTime = 0;
  state.botTime = 0;
  state.landingGrade = '';
  state.banner = 'GO!';
  state.bannerUntil = state.now + 1.4;
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function stepPlayer(dt) {
  const p = state.player;
  if (p.landed) { // rollout
    p.speed = Math.max(0, p.speed - dt * 14);
    p.x += Math.sin(p.heading) * p.speed * dt;
    p.z += Math.cos(p.heading) * p.speed * dt;
    p.pitch += (0 - p.pitch) * dt * 2;
    p.bank += (0 - p.bank) * dt * 2;
    return;
  }
  // Steering: mouse position relative to centre, arrows as backup.
  let steer = 0, climb = 0;
  if (mouseSeen) {
    steer = Math.max(-1, Math.min(1, (mouseX - W / 2) / (W * 0.32)));
    climb = Math.max(-1, Math.min(1, (H / 2 - mouseY) / (H * 0.3)));
  }
  if (keys.has('arrowleft') || keys.has('a')) steer -= 0.85;
  if (keys.has('arrowright') || keys.has('d')) steer += 0.85;
  if (keys.has('arrowup')) climb += 0.8;
  if (keys.has('arrowdown')) climb -= 0.8;

  if (keys.has('w')) p.throttle = Math.min(1, p.throttle + dt * 0.55);
  if (keys.has('s')) p.throttle = Math.max(0, p.throttle - dt * 0.55);
  const boost = keys.has('shift') ? 1.35 : 1;

  p.stalled = p.speed < 34;
  const authority = Math.min(1, p.speed / 55) * (p.stalled ? 0.45 : 1);
  const targetBank = -steer * 1.05 * authority;
  p.bank += (targetBank - p.bank) * Math.min(1, dt * 4.5);
  p.heading += -p.bank * 0.62 * authority * dt * (62 / Math.max(34, p.speed));
  const targetPitch = climb * 0.5 * authority + (p.stalled ? -0.34 : 0);
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 3.2);
  p.pitch = Math.max(-0.72, Math.min(0.62, p.pitch));

  const thrust = p.throttle * 30 * boost;
  const drag = 0.0042 * p.speed * p.speed + Math.abs(p.bank) * 2.4;
  const gravityAlong = -Math.sin(p.pitch) * 17;
  p.speed += (thrust - drag + gravityAlong) * dt;
  p.speed = Math.max(16, Math.min(128, p.speed));

  p.x += Math.sin(p.heading) * Math.cos(p.pitch) * p.speed * dt;
  p.z += Math.cos(p.heading) * Math.cos(p.pitch) * p.speed * dt;
  p.y += Math.sin(p.pitch) * p.speed * dt;
  p.y = Math.min(p.y, 1500);

  // Ground contact: landing on the strip, or a rough arrival elsewhere.
  const ground = terrainHeight(p.x, p.z);
  const onStrip = Math.abs(p.x - runway.x) < runway.width / 2 + 6
    && p.z < runway.z0 + 40 && p.z > runway.z1 - 40;
  const floorY = onStrip ? runway.y : ground;
  if (p.y <= floorY + 1.6) {
    p.y = floorY + 1.6;
    if (state.nextGate >= gates.length && onStrip) {
      p.landed = true;
      finishRace('you');
    } else if (Math.sin(p.pitch) * p.speed < -9 || Math.abs(p.bank) > 0.75) {
      thud();
      state.banner = 'ROUGH ARRIVAL — CLIMB AWAY';
      state.bannerUntil = state.now + 1.6;
      p.y = floorY + 26;
      p.pitch = 0.12;
      p.speed = Math.max(p.speed, 52);
      state.streak = 0;
    } else {
      p.y = floorY + 3;
      p.pitch = Math.max(p.pitch, 0.02);
    }
  }
}

function checkGate() {
  const p = state.player;
  if (state.nextGate >= gates.length) {
    state.gateDistance = Math.hypot(runway.x - p.x, runway.z0 - p.z);
    state.gateBearing = wrapAngle(Math.atan2(runway.x - p.x, runway.z0 - p.z) - p.heading);
    return;
  }
  const g = gates[state.nextGate];
  const d = Math.hypot(g.x - p.x, g.y - p.y, g.z - p.z);
  state.gateDistance = d;
  state.gateBearing = wrapAngle(Math.atan2(g.x - p.x, g.z - p.z) - p.heading);
  if (d < g.r) {
    const centred = d < g.r * 0.45;
    state.gatesHit++;
    state.streak = centred ? state.streak + 1 : 0;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    gateChime(state.nextGate);
    state.banner = centred ? `GATE ${state.nextGate + 1} · CENTRED!`
      : `GATE ${state.nextGate + 1} CLEAR`;
    state.bannerUntil = state.now + 1.5;
    state.nextGate++;
    if (state.nextGate >= gates.length) {
      state.banner = 'ALL GATES — LAND ON THE STRIP';
      state.bannerUntil = state.now + 2.2;
    }
  }
}

function playerProgress() {
  if (state.player.landed) return gates.length + 1;
  if (state.nextGate >= gates.length) return gates.length + 0.5;
  const g = gates[state.nextGate];
  const d = Math.hypot(g.x - state.player.x, g.y - state.player.y, g.z - state.player.z);
  return state.nextGate + 1 - Math.min(1, d / 1600);
}

function finishRace(who) {
  if (state.winner) return;
  state.winner = who;
  state.playerTime = state.raceTime;
  state.botTime = state.bot.finishTime || 0;
  const p = state.player;
  const sink = Math.abs(Math.sin(p.pitch) * p.speed);
  state.landingGrade = who !== 'you' ? 'VEX touched down first'
    : sink < 2.5 && Math.abs(p.bank) < 0.12 ? 'butter-smooth touchdown'
    : sink < 5 ? 'firm but tidy arrival' : 'bounced it in — style points pending';
  if (who === 'you') fanfare();
  setTimeout(() => { if (state.mode === 'race') state.mode = 'results'; }, 1600);
}

function step(dt) {
  state.now += dt;
  if (state.mode === 'title') {
    // Attract mode: both planes cruise the valley for the title orbit.
    state.player.heading += dt * 0.05;
    state.player.x += Math.sin(state.player.heading) * 40 * dt;
    state.player.z += Math.cos(state.player.heading) * 40 * dt;
    state.bot.x = state.player.x + Math.sin(state.now * 0.4) * 60;
    state.bot.z = state.player.z + 90;
    state.bot.y = state.player.y + 8 + Math.sin(state.now * 0.7) * 5;
    state.bot.heading = state.player.heading;
    state.bot.bank = Math.sin(state.now * 0.4) * 0.4;
    return;
  }
  if (state.mode !== 'race') return;
  state.raceTime += dt;
  stepPlayer(dt);
  state.playerProgress = playerProgress();
  stepBot(state.bot, dt, state.raceTime, state.playerProgress);
  state.botProgress = botProgress(state.bot);
  checkGate();
  if (state.bot.finished && !state.winner) finishRace('bot');
  updateAudio(state.player.throttle, state.player.speed, state.muted);
}

function draw() {
  const view = state.mode === 'title' ? 'title' : state.view;
  const cam = makeCamera(state.player, view, state.now);
  drawWorld(ctx, W, H, cam, state, state.now);
  if (state.mode === 'title') drawTitle(ctx, W, H, state.now);
  else {
    drawHud(ctx, W, H, state);
    if (state.mode === 'pause') drawPause(ctx, W, H);
    if (state.mode === 'results') drawResults(ctx, W, H, state);
  }
}

function startRace() {
  startAudio();
  resetRace();
  state.mode = 'race';
}

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === 'enter' && (state.mode === 'title' || state.mode === 'results')) startRace();
  if ((k === 'p' || k === 'escape') && state.mode === 'race') state.mode = 'pause';
  else if ((k === 'p' || k === 'escape') && state.mode === 'pause') state.mode = 'race';
  if (k === 'c' && state.mode === 'race')
    state.view = state.view === 'chase' ? 'cockpit' : 'chase';
  if (k === 'm') state.muted = !state.muted;
  if (k === 'r' && state.mode !== 'title') startRace();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouseX = (e.clientX - r.left) * (W / r.width);
  mouseY = (e.clientY - r.top) * (H / r.height);
  mouseSeen = true;
});
canvas.addEventListener('click', () => {
  if (state.mode === 'title' || state.mode === 'results') startRace();
});

// Fit the 1280x720 stage into the window, keeping aspect.
function fit() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fit);
fit();

resetRace();
state.mode = 'title';
// Title attract pose: cruising above the lake at dawn.
state.player.x = -240; state.player.y = 330; state.player.z = 4300;
state.player.heading = 0.5; state.player.bank = 0.35; state.player.pitch = 0.03;
state.nextGate = 5;

// Screenshot staging: deterministic poses for the entry's four stills.
if (shotMode) {
  const p = state.player;
  if (shotMode === 'cover') {
    state.mode = 'race'; state.view = 'chase';
    Object.assign(p, { x: -205, y: 428, z: 4360, heading: 0.1, pitch: 0.05, bank: -0.34, speed: 84, throttle: 0.85 });
    Object.assign(state.bot, { x: -128, y: 442, z: 4540, heading: 0.08, pitch: 0.04, bank: -0.26, gate: 5 });
    state.nextGate = 5; state.raceTime = 74.2;
    state.banner = 'GATE 6 · CENTRED!'; state.bannerUntil = 1e9;
  } else if (shotMode === 'race') {
    state.mode = 'race'; state.view = 'chase';
    Object.assign(p, { x: 300, y: 398, z: 3050, heading: -0.28, pitch: -0.05, bank: 0.44, speed: 96, throttle: 0.92 });
    Object.assign(state.bot, { x: 238, y: 386, z: 3180, heading: -0.2, pitch: -0.02, bank: 0.36, gate: 3 });
    state.nextGate = 3; state.raceTime = 41.6;
  } else if (shotMode === 'cockpit') {
    state.mode = 'race'; state.view = 'cockpit';
    Object.assign(p, { x: -60, y: 190, z: 1250, heading: -0.12, pitch: 0.06, bank: -0.18, speed: 78, throttle: 0.8 });
    Object.assign(state.bot, { x: 30, y: 205, z: 1420, heading: -0.05, pitch: 0.04, bank: -0.12, gate: 1 });
    state.nextGate = 1; state.raceTime = 18.9;
  } else if (shotMode === 'results') {
    state.mode = 'results'; state.view = 'chase';
    Object.assign(p, { x: 0, y: runway.y + 30, z: 300, heading: Math.PI, pitch: -0.04, bank: 0.05, speed: 58, throttle: 0.3 });
    Object.assign(state.bot, { x: 120, y: 240, z: 900, heading: 2.6, pitch: 0.05, bank: 0.3, gate: 12 });
    state.nextGate = 12; state.raceTime = 186.4;
    state.winner = 'you'; state.playerTime = 186.4; state.botTime = 191.2;
    state.gatesHit = 12; state.bestStreak = 5;
    state.landingGrade = 'butter-smooth touchdown';
  }
  state.playerProgress = playerProgress();
  state.botProgress = botProgress(state.bot);
  checkGate();
  state.now = 12;
  draw();
} else {
  let last = performance.now();
  const frame = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    step(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
