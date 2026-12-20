// Aurora Vale: a dawn alpine valley built from a fixed seed.
// World units are metres. X east, Y up, Z north. The course runs north
// up the valley, loops over the frozen lake, and lands back at the strip.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(20261220);

// Valley floor height: gentle rise northward, walls climbing east and west.
export function terrainHeight(x, z) {
  const wall = Math.pow(Math.max(0, Math.abs(x) - 700) / 900, 1.7) * 620;
  const roll = Math.sin(z * 0.0016 + x * 0.0007) * 26 + Math.cos(x * 0.004 - z * 0.0011) * 14;
  const lakeDip = -18 * Math.exp(-((x - 150) ** 2 + (z - 5200) ** 2) / (2 * 850 ** 2));
  return 40 + z * 0.012 + wall + roll + lakeDip;
}

// Snow peaks ringing the valley, each a cone the renderer shades in facets.
export const peaks = [];
for (let i = 0; i < 46; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  peaks.push({
    x: side * (1500 + rng() * 2600),
    z: -600 + rng() * 9800,
    r: 700 + rng() * 900,
    h: 650 + rng() * 850,
    tone: rng(),
  });
}
for (let i = 0; i < 14; i++) { // far northern range closing the vista
  peaks.push({ x: -4200 + i * 650 + rng() * 300, z: 9800 + rng() * 1600,
               r: 900 + rng() * 700, h: 900 + rng() * 700, tone: rng() });
}

// Pine forest: billboard trees scattered where the slope is gentle.
export const pines = [];
for (let i = 0; i < 900; i++) {
  const x = (rng() - 0.5) * 3400;
  const z = -400 + rng() * 9400;
  const y = terrainHeight(x, z);
  if (y > 430) continue;                       // above the tree line
  if (Math.abs(x) < 90 && z > -500 && z < 700) continue; // keep the strip clear
  pines.push({ x, y, z, s: 9 + rng() * 13, tone: rng() });
}

// Village of lit cabins on the west shore of the lake.
export const cabins = [];
for (let i = 0; i < 26; i++) {
  const x = -620 + rng() * 380;
  const z = 4300 + rng() * 1500;
  cabins.push({ x, y: terrainHeight(x, z), z, w: 16 + rng() * 14, rot: rng() * Math.PI });
}

// The race course: 12 gates. Each gate is a ring the plane must thread;
// the bot flies the same line, so the course doubles as its racing line.
export const gates = [
  { x: 0,    y: 210, z: 900,  r: 46 },
  { x: -260, y: 300, z: 1700, r: 44 },
  { x: 240,  y: 380, z: 2500, r: 44 },
  { x: 60,   y: 300, z: 3300, r: 42 },
  { x: -420, y: 360, z: 4100, r: 42 },
  { x: -140, y: 470, z: 4900, r: 40 },
  { x: 420,  y: 430, z: 5600, r: 40 },
  { x: 640,  y: 330, z: 6400, r: 42 },
  { x: 180,  y: 270, z: 7100, r: 44 },
  { x: -380, y: 340, z: 6300, r: 42 },
  { x: -520, y: 260, z: 5200, r: 44 },
  { x: -160, y: 200, z: 3900, r: 46 },
];

// Home strip: threshold, heading south back down the valley for landing.
export const runway = { x: 0, z0: 620, z1: -260, width: 46, heading: Math.PI };
runway.y = terrainHeight(0, 180) + 2;

export const startPose = { x: 0, y: runway.y + 26, z: 560, heading: 0, speed: 62 };

export function gateAt(index) {
  return gates[Math.min(index, gates.length - 1)];
}
