// Aurelia Vale — terrain, props and world rendering (Canvas 2D, no assets).
import { WORLD, REGIONS, LANDMARKS, BUILDINGS, ROADS } from './data.js';

export function hash(x, y) {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const lerp = (a, b, t) => a + (b - a) * t;

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return dist(px, py, ax + dx * t, ay + dy * t);
}
export function roadDist(x, y) {
  let m = 1e9;
  for (const road of ROADS) for (let i = 0; i < road.length - 1; i++)
    m = Math.min(m, segDist(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]));
  return m;
}

const RIVER = [[2420, 900], [2300, 1400], [2150, 2000], [2050, 2400], [1980, 2620], [2400, 2900], [3000, 3100], [3600, 3260], [4200, 3360]];
export function waterAt(x, y) {
  // The eastern sea and the southern bay.
  const sea = ((x - 4780) / 900) ** 2 + ((y - 3000) / 1300) ** 2;
  if (sea < 1) return 'sea';
  if (x > 4520 && y > 1900) return 'sea';
  // Mirror Lake, with the Drowned Bell at its heart.
  if (dist(x, y, 1980, 2620) < 330) return 'lake';
  // The Vale river.
  for (let i = 0; i < RIVER.length - 1; i++)
    if (segDist(x, y, RIVER[i][0], RIVER[i][1], RIVER[i + 1][0], RIVER[i + 1][1]) < 46) return 'river';
  // Frozen lake in Frostmere is walkable ice, handled as snow.
  return null;
}
export function regionAt(x, y) {
  let best = REGIONS[0], bd = 1e9;
  for (const r of REGIONS) { const d = dist(x, y, r.x, r.y) / r.r; if (d < bd) { bd = d; best = r; } }
  return best;
}
export function biomeAt(x, y) {
  const w = waterAt(x, y);
  if (w) return w;
  const sea = ((x - 4780) / 980) ** 2 + ((y - 3000) / 1380) ** 2;
  if (sea < 1 || dist(x, y, 1980, 2620) < 385) return 'beach';
  return regionAt(x, y).biome;
}

// ---- deterministic scatter: props, shards, pickups -------------------------
function scatter(seed, n, place) {
  const r = rng(seed), out = [];
  let guard = 0;
  while (out.length < n && guard++ < n * 60) {
    const p = place(r);
    if (p) out.push(p);
  }
  return out;
}
export const PROPS = scatter(1224, 2350, (r) => {
  const x = 60 + r() * (WORLD.w - 120), y = 60 + r() * (WORLD.h - 120);
  const b = biomeAt(x, y);
  if (b === 'sea' || b === 'lake' || b === 'river') return null;
  if (roadDist(x, y) < 52) return null;
  for (const bd of BUILDINGS) if (Math.abs(x - bd[0]) < 110 && Math.abs(y - bd[1]) < 100) return null;
  const kinds = {
    forest: ['pine', 'pine', 'pine', 'oak', 'bush', 'rock', 'flowers', 'tent'],
    town: ['oak', 'lamp', 'bush', 'flowers', 'fence', 'barrel', 'crate', 'hay', 'lamp'],
    desert: ['cactus', 'cactus', 'rock', 'bones', 'palm', 'bush', 'signpost'],
    snow: ['snowpine', 'snowpine', 'snowpine', 'rock', 'ice', 'bush', 'tent'],
    swamp: ['willow', 'willow', 'reeds', 'glowshroom', 'rock', 'bush', 'signpost'],
    coast: ['palm', 'palm', 'oak', 'rock', 'flowers', 'barrel', 'crate'],
    volcanic: ['basalt', 'basalt', 'lava', 'bones', 'rock', 'ashpine', 'signpost'],
    highland: ['pine', 'pine', 'crystal', 'rock', 'flowers', 'oak', 'tent'],
    beach: ['palm', 'rock', 'shell', 'crate'],
  }[b] || ['oak', 'rock'];
  return { x, y, kind: kinds[Math.floor(r() * kinds.length)], s: 0.8 + r() * 0.55, v: r() };
}).sort((a, b) => a.y - b.y);

// Campfires: rest spots on the roads between regions (press G to rest,
// heal and set your waking point). Hand-placed so every journey has one.
export const CAMPFIRES = [
  { x: 2520, y: 2280, name: 'Emberfall South Fire' },
  { x: 1650, y: 1560, name: 'Weald Road Fire' },
  { x: 2420, y: 1180, name: 'Shrine Road Fire' },
  { x: 3220, y: 1520, name: 'Dune Road Fire' },
  { x: 3520, y: 1980, name: 'Sable\u2019s Watch Fire' },
  { x: 3160, y: 2680, name: 'Harbour Road Fire' },
  { x: 1560, y: 2580, name: 'Mirefen Road Fire' },
  { x: 2060, y: 820, name: 'Frostmere Road Fire' },
  { x: 1180, y: 1980, name: 'Heartwood Fire' },
  { x: 4040, y: 2620, name: 'Cinder Shore Fire' },
];

export const SHARDS = scatter(777, 48, (r) => {
  const region = REGIONS[Math.floor(r() * REGIONS.length)];
  const a = r() * Math.PI * 2, d = 120 + r() * (region.r - 140);
  const x = clamp(region.x + Math.cos(a) * d, 80, WORLD.w - 80);
  const y = clamp(region.y + Math.sin(a) * d, 80, WORLD.h - 80);
  if (waterAt(x, y) === 'sea') return null;
  return { x, y, taken: false };
});
export const PICKUPS = [
  ...scatter(31, 24, (r) => { const a = r() * 6.283, d = 100 + r() * 560;
    const x = 1080 + Math.cos(a) * d, y = 1180 + Math.sin(a) * d;
    return waterAt(x, y) ? null : { x, y, item: 'moonherb', taken: false }; }),
  ...scatter(47, 20, (r) => { const a = r() * 6.283, d = 100 + r() * 540;
    const x = 920 + Math.cos(a) * d, y = 2840 + Math.sin(a) * d;
    return waterAt(x, y) ? null : { x, y, item: 'glowcap', taken: false }; }),
  ...scatter(59, 20, (r) => { const c = r() < 0.6 ? [2420, 680] : [1280, 470];
    const a = r() * 6.283, d = 120 + r() * 500;
    const x = c[0] + Math.cos(a) * d, y = c[1] + Math.sin(a) * d;
    return waterAt(x, y) ? null : { x, y, item: 'iron', taken: false }; }),
];

// ---- terrain rendering ------------------------------------------------------
const TILE = 72;
const GROUND = {
  town: ['#82b259', '#74a34e'], forest: ['#4f8c4b', '#427c40'], desert: ['#e6c47f', '#dab56d'],
  snow: ['#edf3f7', '#dce9f0'], swamp: ['#5f7d53', '#516c47'], coast: ['#abc987', '#9ab878'],
  volcanic: ['#6e5c53', '#5f4f47'], highland: ['#8cab6d', '#7d9b5f'], beach: ['#eed9a4', '#e4cb90'],
  sea: ['#2e7fa8', '#2a76a0'], lake: ['#3d94b8', '#3589ad'], river: ['#3d94b8', '#3589ad'],
};
export function drawTerrain(ctx, cam, vw, vh, t) {
  const x0 = Math.floor(cam.x / TILE) * TILE, y0 = Math.floor(cam.y / TILE) * TILE;
  for (let y = y0; y < cam.y + vh + TILE; y += TILE) {
    for (let x = x0; x < cam.x + vw + TILE; x += TILE) {
      const b = biomeAt(x + TILE / 2, y + TILE / 2);
      const g = GROUND[b] || GROUND.town;
      const h = hash(x / TILE, y / TILE);
      ctx.fillStyle = h < 0.5 ? g[0] : g[1];
      ctx.fillRect(x - cam.x, y - cam.y, TILE + 1, TILE + 1);
      const sx = x - cam.x, sy = y - cam.y;
      if (b === 'sea' || b === 'lake' || b === 'river') {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
        for (let i = 0; i < 2; i++) {
          const wy = sy + 14 + i * 30 + Math.sin(t * 1.6 + h * 9 + i) * 3;
          ctx.beginPath();
          ctx.moveTo(sx + 8 + h * 20, wy);
          ctx.quadraticCurveTo(sx + 26 + h * 20, wy - 5, sx + 44 + h * 16, wy);
          ctx.stroke();
        }
        // sun glitter dancing on the water
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        for (let i = 0; i < 3; i++) {
          const gx = sx + hash(x + i * 31, y + 9) * TILE;
          const gy = sy + hash(x + 9, y + i * 37) * TILE;
          const tw = Math.max(0, Math.sin(t * 2.6 + h * 24 + i * 2.1));
          if (tw > 0.72) ctx.fillRect(gx, gy, 7 * tw, 2);
        }
      } else {
        // speckles: grass tufts, sand ripples, snow sparkle, ash
        ctx.fillStyle = b === 'desert' || b === 'beach' ? 'rgba(160,120,60,0.35)'
          : b === 'snow' ? 'rgba(255,255,255,0.8)'
          : b === 'volcanic' ? 'rgba(30,22,20,0.4)' : 'rgba(20,60,25,0.30)';
        for (let i = 0; i < 5; i++) {
          const px = sx + hash(x + i * 13, y) * TILE, py = sy + hash(x, y + i * 17) * TILE;
          ctx.fillRect(px, py, b === 'snow' ? 3 : 5, 2);
        }
        if (h > 0.3 && (b === 'forest' || b === 'town' || b === 'highland' || b === 'coast' || b === 'swamp')) {
          // grass blades swaying in the wind
          ctx.strokeStyle = 'rgba(28,84,36,0.55)'; ctx.lineWidth = 1.8;
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const px = sx + hash(x + i * 29, y + 7) * TILE, py = sy + hash(x + 3, y + i * 23) * TILE;
            const sway = Math.sin(t * 1.8 + px * 0.05 + py * 0.03) * 2.6;
            ctx.moveTo(px, py); ctx.lineTo(px + sway, py - 7 - hash(i, x) * 5);
          }
          ctx.stroke();
        }
        if (b === 'forest' || b === 'town' || b === 'highland' || b === 'coast') {
          if (h > 0.82) { // wildflower dots
            ctx.fillStyle = ['#f2d06b', '#e88bb0', '#ffffff'][Math.floor(h * 30) % 3];
            for (let i = 0; i < 5; i++) {
              ctx.beginPath();
              ctx.arc(sx + hash(x + i * 7, y + 3) * TILE, sy + hash(x + 5, y + i * 11) * TILE, 2.4, 0, 6.283);
              ctx.fill();
            }
          }
        }
        if (b === 'volcanic' && h > 0.86) { // glowing lava crack
          ctx.strokeStyle = `rgba(255,${110 + Math.sin(t * 3 + h * 20) * 40},40,0.9)`;
          ctx.lineWidth = 3; ctx.beginPath();
          ctx.moveTo(sx + 6, sy + TILE * h);
          ctx.lineTo(sx + TILE * 0.5, sy + TILE * (1 - h));
          ctx.lineTo(sx + TILE - 6, sy + TILE * h * 0.7);
          ctx.stroke();
        }
      }
    }
  }
  // frozen lake sheet in Frostmere
  const fl = { x: 1150 - cam.x, y: 380 - cam.y };
  if (fl.x > -500 && fl.x < vw + 500 && fl.y > -400 && fl.y < vh + 400) {
    ctx.fillStyle = 'rgba(190,222,238,0.85)';
    ctx.beginPath(); ctx.ellipse(fl.x, fl.y, 300, 170, 0.2, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(fl.x - 220 + i * 90, fl.y - 60 + (i % 3) * 50);
      ctx.lineTo(fl.x - 140 + i * 90, fl.y - 20 + (i % 2) * 60);
      ctx.stroke();
    }
  }
  // roads
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of ROADS) {
    for (const [w, style] of [[34, 'rgba(196,164,110,0.95)'], [26, '#d3b57e'], [3, 'rgba(150,118,74,0.55)']]) {
      ctx.strokeStyle = style; ctx.lineWidth = w; ctx.beginPath();
      road.forEach(([x, y], i) => i ? ctx.lineTo(x - cam.x, y - cam.y) : ctx.moveTo(x - cam.x, y - cam.y));
      if (w === 3) ctx.setLineDash([16, 22]);
      ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // town plaza + market stalls in Emberfall
  const px = 2400 - cam.x, py = 1980 - cam.y;
  if (Math.abs(px) < vw + 400 && Math.abs(py) < vh + 400) {
    ctx.fillStyle = '#cbb086';
    ctx.beginPath(); ctx.ellipse(px, py, 210, 150, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(150,118,74,0.6)'; ctx.lineWidth = 3;
    for (const r of [70, 130, 195]) { ctx.beginPath(); ctx.ellipse(px, py, r, r * 0.72, 0, 0, 6.283); ctx.stroke(); }
    // fountain
    ctx.fillStyle = '#8a97a5'; ctx.beginPath(); ctx.ellipse(px, py, 46, 34, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#4aa8cc'; ctx.beginPath(); ctx.ellipse(px, py, 38, 27, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + t * 0.7;
      ctx.beginPath(); ctx.moveTo(px, py - 26);
      ctx.quadraticCurveTo(px + Math.cos(a) * 24, py - 40, px + Math.cos(a) * 34, py - 4);
      ctx.stroke();
    }
    ctx.fillStyle = '#6e7a86'; ctx.fillRect(px - 4, py - 34, 8, 30);
    // market stalls with striped awnings
    const stalls = [[-150, -70, '#c44a4a'], [130, -80, '#4a7ac4'], [-160, 60, '#4aa86a'], [150, 70, '#c49a3c'], [0, 120, '#8a5ac4']];
    for (const [dx, dy, c] of stalls) {
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(px + dx - 34, py + dy, 68, 26);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#f4ecd8' : c;
        ctx.beginPath();
        ctx.moveTo(px + dx - 40 + i * 14, py + dy + 2);
        ctx.lineTo(px + dx - 33 + i * 14, py + dy - 22);
        ctx.lineTo(px + dx - 19 + i * 14, py + dy - 22);
        ctx.lineTo(px + dx - 26 + i * 14, py + dy + 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e8b04a';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(px + dx - 22 + i * 15, py + dy + 12, 5, 0, 6.283); ctx.fill(); }
    }
    // flower planters ringing the plaza
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283 + 0.4;
      const fx2 = px + Math.cos(a) * 178, fy2 = py + Math.sin(a) * 128;
      ctx.fillStyle = '#8a6a44'; ctx.beginPath(); ctx.roundRect(fx2 - 20, fy2 - 8, 40, 17, 5); ctx.fill();
      ctx.fillStyle = '#4d8a48'; ctx.beginPath(); ctx.ellipse(fx2, fy2 - 9, 21, 8, 0, 0, 6.283); ctx.fill();
      for (let j = 0; j < 6; j++) {
        ctx.fillStyle = ['#e88bb0', '#f2d06b', '#ffffff', '#c49af0'][j % 4];
        ctx.beginPath(); ctx.arc(fx2 - 15 + j * 6.2, fy2 - 12 - (j % 2) * 4, 3.1, 0, 6.283); ctx.fill();
      }
    }
    // bunting between lantern posts
    ctx.strokeStyle = 'rgba(90,70,50,0.7)'; ctx.lineWidth = 2;
    for (const [ax, ay, bx, by] of [[-200, -120, 200, -120], [-210, 110, 210, 110]]) {
      ctx.beginPath(); ctx.moveTo(px + ax, py + ay);
      ctx.quadraticCurveTo(px, py + ay + 44, px + bx, py + by); ctx.stroke();
      for (let i = 1; i < 12; i++) {
        const tt = i / 12;
        const qx = lerp(lerp(px + ax, px, tt), lerp(px, px + bx, tt), tt);
        const qy = lerp(lerp(py + ay, py + ay + 44, tt), lerp(py + ay + 44, py + by, tt), tt);
        ctx.fillStyle = ['#e05a5a', '#f2d06b', '#5aa8e0', '#7ac47a'][i % 4];
        ctx.beginPath(); ctx.moveTo(qx - 7, qy); ctx.lineTo(qx + 7, qy); ctx.lineTo(qx, qy + 15); ctx.fill();
      }
    }
  }
  // harbour dock
  const dx = 4040 - cam.x, dy = 3140 - cam.y;
  if (Math.abs(dx) < vw + 400 && Math.abs(dy) < vh + 400) {
    ctx.fillStyle = '#9a7648';
    ctx.fillRect(dx - 160, dy - 16, 320, 34);
    ctx.fillStyle = 'rgba(70,50,30,0.5)';
    for (let i = 0; i < 14; i++) ctx.fillRect(dx - 160 + i * 24, dy - 16, 3, 34);
    for (const ox of [-140, -40, 70, 150]) { ctx.fillStyle = '#6e5232'; ctx.fillRect(dx + ox, dy + 14, 10, 26); }
  }
}

// ---- props, buildings, landmarks -------------------------------------------
export function drawProp(ctx, p, cam, t, night) {
  const x = p.x - cam.x, y = p.y - cam.y, s = p.s;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 4, 18 * s, 7 * s, 0, 0, 6.283); ctx.fill();
  const pine = (c1, c2, snow) => {
    ctx.fillStyle = '#6a4a2c'; ctx.fillRect(x - 3 * s, y - 14 * s, 6 * s, 16 * s);
    for (let i = 0; i < 3; i++) {
      const w = (30 - i * 7) * s, yy = y - 12 * s - i * 20 * s;
      ctx.fillStyle = i % 2 ? c2 : c1;
      ctx.beginPath(); ctx.moveTo(x - w, yy); ctx.lineTo(x + w, yy); ctx.lineTo(x, yy - 30 * s); ctx.fill();
      if (snow) { ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.moveTo(x - w * 0.45, yy - 16 * s); ctx.lineTo(x + w * 0.45, yy - 16 * s); ctx.lineTo(x, yy - 30 * s); ctx.fill(); }
    }
  };
  const roundTree = (c1, c2, fruit) => {
    ctx.fillStyle = '#6a4a2c'; ctx.fillRect(x - 4 * s, y - 22 * s, 8 * s, 24 * s);
    for (const [ox, oy, r, c] of [[0, -46, 30, c1], [-20, -32, 21, c2], [20, -32, 21, c2], [0, -30, 24, c1]]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + ox * s, y + oy * s, r * s, 0, 6.283); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(x - 10 * s, y - 54 * s, 13 * s, 0, 6.283); ctx.fill();
    if (fruit) { ctx.fillStyle = '#e05a5a';
      for (let i = 0; i < 6; i++) { ctx.beginPath();
        ctx.arc(x + (hash(p.x, i) - 0.5) * 52 * s, y - (28 + hash(i, p.y) * 34) * s, 3.4 * s, 0, 6.283); ctx.fill(); } }
  };
  switch (p.kind) {
    case 'pine': pine('#2e6a3e', '#35804a', false); break;
    case 'snowpine': pine('#3a6a5e', '#46806e', true); break;
    case 'ashpine': pine('#4a3c38', '#5a4842', false); break;
    case 'oak': roundTree('#4d9448', '#5da653', p.v > 0.6); break;
    case 'willow': roundTree('#6a9a5e', '#7fae6e', false);
      ctx.strokeStyle = 'rgba(90,140,80,0.7)'; ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x + i * 14 * s, y - 40 * s);
        ctx.quadraticCurveTo(x + i * 18 * s, y - 14 * s, x + i * 15 * s, y + 2); ctx.stroke(); } break;
    case 'palm': {
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 7 * s; ctx.beginPath();
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8 * s, y - 34 * s, x + 16 * s, y - 56 * s); ctx.stroke();
      ctx.strokeStyle = '#3f9a52'; ctx.lineWidth = 5 * s;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + p.v;
        ctx.beginPath(); ctx.moveTo(x + 16 * s, y - 56 * s);
        ctx.quadraticCurveTo(x + 16 * s + Math.cos(a) * 30 * s, y - 56 * s + Math.sin(a) * 12 * s - 12 * s,
          x + 16 * s + Math.cos(a) * 44 * s, y - 56 * s + Math.sin(a) * 22 * s + 8 * s); ctx.stroke(); }
      break; }
    case 'cactus': {
      ctx.fillStyle = '#3f8a52';
      const rr = (a, b, w, h) => { ctx.beginPath(); ctx.roundRect(a, b, w, h, 8 * s); ctx.fill(); };
      rr(x - 7 * s, y - 52 * s, 14 * s, 54 * s);
      rr(x - 24 * s, y - 38 * s, 10 * s, 24 * s); rr(x - 24 * s, y - 20 * s, 18 * s, 9 * s);
      rr(x + 14 * s, y - 44 * s, 10 * s, 26 * s); rr(x + 6 * s, y - 26 * s, 18 * s, 9 * s);
      ctx.fillStyle = '#e88bb0'; ctx.beginPath(); ctx.arc(x, y - 54 * s, 5 * s, 0, 6.283); ctx.fill();
      break; }
    case 'rock': case 'basalt': case 'ice': {
      ctx.fillStyle = p.kind === 'basalt' ? '#453a36' : p.kind === 'ice' ? '#bfe0ee' : '#8a929c';
      ctx.beginPath();
      ctx.moveTo(x - 20 * s, y + 2); ctx.lineTo(x - 12 * s, y - 20 * s); ctx.lineTo(x + 6 * s, y - 28 * s);
      ctx.lineTo(x + 20 * s, y - 8 * s); ctx.lineTo(x + 16 * s, y + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(x - 12 * s, y - 20 * s); ctx.lineTo(x + 6 * s, y - 28 * s); ctx.lineTo(x + 2 * s, y - 12 * s); ctx.closePath(); ctx.fill();
      break; }
    case 'crystal': {
      for (const [ox, h, c] of [[-12, 34, '#a878e0'], [0, 52, '#c49af0'], [13, 28, '#8a5cc4']]) {
        ctx.fillStyle = c; ctx.beginPath();
        ctx.moveTo(x + (ox - 8) * s, y); ctx.lineTo(x + ox * s, y - h * s); ctx.lineTo(x + (ox + 8) * s, y);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath(); ctx.moveTo(x + ox * s, y - h * s); ctx.lineTo(x + (ox + 8) * s, y); ctx.lineTo(x + ox * s, y); ctx.fill();
      }
      if (night > 0.3) { const g = ctx.createRadialGradient(x, y - 24 * s, 2, x, y - 24 * s, 60 * s);
        g.addColorStop(0, `rgba(190,140,255,${0.35 * night})`); g.addColorStop(1, 'rgba(190,140,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 24 * s, 60 * s, 0, 6.283); ctx.fill(); }
      break; }
    case 'lamp': {
      ctx.fillStyle = '#3c4148'; ctx.fillRect(x - 2, y - 44 * s, 4, 46 * s);
      ctx.fillStyle = '#2c3038'; ctx.beginPath();
      ctx.moveTo(x - 9 * s, y - 44 * s); ctx.lineTo(x + 9 * s, y - 44 * s); ctx.lineTo(x, y - 56 * s); ctx.fill();
      const glow = 0.35 + night * 0.65;
      ctx.fillStyle = `rgba(255,205,110,${glow})`;
      ctx.beginPath(); ctx.arc(x, y - 38 * s, 6 * s, 0, 6.283); ctx.fill();
      if (night > 0.25) { const g = ctx.createRadialGradient(x, y - 38 * s, 2, x, y - 38 * s, 74 * s);
        g.addColorStop(0, `rgba(255,195,100,${0.4 * night})`); g.addColorStop(1, 'rgba(255,195,100,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 38 * s, 74 * s, 0, 6.283); ctx.fill(); }
      break; }
    case 'bush': case 'reeds': case 'flowers': case 'shell': {
      if (p.kind === 'reeds') { ctx.strokeStyle = '#5d8a52'; ctx.lineWidth = 3;
        for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x + i * 5 * s, y);
          ctx.quadraticCurveTo(x + i * 6 * s, y - 22 * s, x + i * 8 * s, y - 34 * s); ctx.stroke(); } }
      else { ctx.fillStyle = '#4d8a48';
        for (const [ox, oy, r] of [[-12, -8, 14], [10, -10, 16], [0, -18, 15]]) {
          ctx.beginPath(); ctx.arc(x + ox * s, y + oy * s, r * s, 0, 6.283); ctx.fill(); }
        if (p.kind === 'flowers') { ctx.fillStyle = ['#f2d06b', '#e88bb0', '#fff'][Math.floor(p.v * 3)];
          for (let i = 0; i < 7; i++) { ctx.beginPath();
            ctx.arc(x + (hash(p.x, i * 3) - 0.5) * 36 * s, y - (6 + hash(i, p.y) * 20) * s, 3, 0, 6.283); ctx.fill(); } } }
      break; }
    case 'glowshroom': {
      ctx.fillStyle = '#e8e2d0'; ctx.fillRect(x - 3 * s, y - 14 * s, 6 * s, 14 * s);
      ctx.fillStyle = '#5cc4b8'; ctx.beginPath(); ctx.arc(x, y - 14 * s, 13 * s, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + (i - 1) * 7 * s, y - 20 * s, 2.2, 0, 6.283); ctx.fill(); }
      if (night > 0.2) { const g = ctx.createRadialGradient(x, y - 16 * s, 2, x, y - 16 * s, 46 * s);
        g.addColorStop(0, `rgba(90,220,200,${0.4 * night})`); g.addColorStop(1, 'rgba(90,220,200,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 16 * s, 46 * s, 0, 6.283); ctx.fill(); }
      break; }
    case 'lava': {
      ctx.fillStyle = '#3c2c28'; ctx.beginPath(); ctx.ellipse(x, y, 26 * s, 13 * s, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = `rgba(255,${120 + Math.sin(t * 2.4 + p.v * 9) * 45},40,0.95)`;
      ctx.beginPath(); ctx.ellipse(x, y, 19 * s, 8.5 * s, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,140,0.9)';
      ctx.beginPath(); ctx.ellipse(x - 5 * s, y - 2, 8 * s, 3.5 * s, 0, 0, 6.283); ctx.fill();
      break; }
    case 'bones': {
      ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 4 * s;
      for (let i = 0; i < 4; i++) { ctx.beginPath();
        ctx.arc(x, y, (10 + i * 6) * s, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); }
      break; }
    case 'barrel': {
      ctx.fillStyle = '#9a6a3c'; ctx.beginPath(); ctx.roundRect(x - 11 * s, y - 24 * s, 22 * s, 26 * s, 5); ctx.fill();
      ctx.fillStyle = '#6e4a26'; ctx.fillRect(x - 11 * s, y - 18 * s, 22 * s, 3); ctx.fillRect(x - 11 * s, y - 7 * s, 22 * s, 3);
      break; }
    case 'fence': {
      ctx.fillStyle = '#a8825c';
      for (let i = -1; i <= 1; i++) ctx.fillRect(x + i * 22 * s - 3, y - 22 * s, 6, 24 * s);
      ctx.fillRect(x - 34 * s, y - 18 * s, 68 * s, 5); ctx.fillRect(x - 34 * s, y - 9 * s, 68 * s, 5);
      break; }
    case 'campfire': {
      // stone ring, crossed logs, living flame with ember sparks
      ctx.fillStyle = '#7a828c';
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * 24 * s, y + Math.sin(a) * 11 * s, 6 * s, 0, 6.283); ctx.fill(); }
      ctx.fillStyle = 'rgba(60,44,30,0.9)';
      ctx.beginPath(); ctx.ellipse(x, y, 21 * s, 9 * s, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#5a3c22'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
      for (const a of [0.5, 2.2, 4.0]) { ctx.beginPath();
        ctx.moveTo(x - Math.cos(a) * 17 * s, y - Math.sin(a) * 6 * s);
        ctx.lineTo(x + Math.cos(a) * 17 * s, y + Math.sin(a) * 6 * s - 4 * s); ctx.stroke(); }
      const fl = 1 + Math.sin(t * 9 + p.x) * 0.14 + Math.sin(t * 23 + p.y) * 0.07;
      const glowR = (58 + night * 70) * s;
      const g = ctx.createRadialGradient(x, y - 16 * s, 3, x, y - 16 * s, glowR);
      g.addColorStop(0, `rgba(255,170,70,${0.34 + night * 0.4})`); g.addColorStop(1, 'rgba(255,140,50,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 16 * s, glowR, 0, 6.283); ctx.fill();
      for (const [w, hgt, c] of [[15, 40, '#e06a2c'], [10, 31, '#f29a3c'], [5.5, 21, '#ffe9a8']]) {
        ctx.fillStyle = c; ctx.beginPath();
        ctx.moveTo(x - w * s, y - 3 * s);
        ctx.quadraticCurveTo(x - w * 0.7 * s, y - hgt * 0.62 * s * fl, x + Math.sin(t * 7 + p.x) * 3 * s, y - hgt * s * fl);
        ctx.quadraticCurveTo(x + w * 0.7 * s, y - hgt * 0.62 * s * fl, x + w * s, y - 3 * s);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ffb04a';
      for (let i = 0; i < 4; i++) {
        const ph = (t * 0.55 + hash(p.x, i)) % 1;
        ctx.globalAlpha = 1 - ph;
        ctx.beginPath();
        ctx.arc(x + Math.sin(t * 3 + i * 2.4) * 9 * s, y - 14 * s - ph * 52 * s, 2.1 * s, 0, 6.283);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break; }
    case 'signpost': {
      ctx.fillStyle = '#6a4a2c'; ctx.fillRect(x - 3 * s, y - 52 * s, 6 * s, 54 * s);
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, y - 55 * s, 4.4 * s, 0, 6.283); ctx.fill();
      const boards = [[1, -46, '#a87644'], [-1, -34, '#96683c'], [1, -22, '#a87644']];
      for (const [dir, oy, c] of boards) {
        ctx.fillStyle = c; ctx.beginPath();
        ctx.moveTo(x, y + (oy - 5) * s);
        ctx.lineTo(x + dir * 34 * s, y + (oy - 5) * s);
        ctx.lineTo(x + dir * 42 * s, y + oy * s);
        ctx.lineTo(x + dir * 34 * s, y + (oy + 5) * s);
        ctx.lineTo(x, y + (oy + 5) * s);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(70,48,28,0.75)'; ctx.lineWidth = 1.8; ctx.beginPath();
        ctx.moveTo(x + dir * 6 * s, y + oy * s); ctx.lineTo(x + dir * 28 * s, y + oy * s); ctx.stroke();
      }
      break; }
    case 'tent': {
      const c = ['#c47a4a', '#7a9a5e', '#b84a5e', '#5c7a9e'][Math.floor(p.v * 4)];
      ctx.fillStyle = c; ctx.beginPath();
      ctx.moveTo(x - 38 * s, y + 2); ctx.lineTo(x, y - 48 * s); ctx.lineTo(x + 38 * s, y + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.20)'; ctx.beginPath();
      ctx.moveTo(x, y - 48 * s); ctx.lineTo(x + 38 * s, y + 2); ctx.lineTo(x + 6 * s, y + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3c2c22'; ctx.beginPath();
      ctx.moveTo(x - 11 * s, y + 2); ctx.lineTo(x, y - 30 * s); ctx.lineTo(x + 11 * s, y + 2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,70,50,0.8)'; ctx.lineWidth = 1.8;
      for (const dir of [-1, 1]) { ctx.beginPath();
        ctx.moveTo(x + dir * 34 * s, y - 8 * s); ctx.lineTo(x + dir * 50 * s, y + 4); ctx.stroke(); }
      ctx.fillStyle = '#f2c14e'; ctx.beginPath();
      ctx.moveTo(x, y - 48 * s); ctx.lineTo(x + 15 * s, y - 43 * s); ctx.lineTo(x, y - 38 * s); ctx.fill();
      break; }
    case 'hay': {
      ctx.fillStyle = '#e3c47f';
      ctx.beginPath(); ctx.ellipse(x, y - 13 * s, 25 * s, 15 * s, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(160,120,60,0.65)'; ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) { ctx.beginPath();
        ctx.ellipse(x, y - 13 * s, Math.abs(i) * 9 * s + 4, 14 * s, 0, 0, 6.283); ctx.stroke(); }
      ctx.strokeStyle = '#c9a63c';
      for (let i = 0; i < 5; i++) { ctx.beginPath();
        ctx.moveTo(x - 20 * s + i * 9 * s, y - 24 * s);
        ctx.lineTo(x - 24 * s + i * 10 * s, y - 32 * s); ctx.stroke(); }
      break; }
    case 'crate': {
      ctx.fillStyle = '#a87644'; ctx.fillRect(x - 16 * s, y - 30 * s, 32 * s, 32 * s);
      ctx.fillStyle = '#96683c'; ctx.fillRect(x + 8 * s, y - 18 * s, 24 * s, 20 * s);
      ctx.strokeStyle = 'rgba(70,48,28,0.8)'; ctx.lineWidth = 2.4;
      ctx.strokeRect(x - 16 * s, y - 30 * s, 32 * s, 32 * s);
      ctx.beginPath(); ctx.moveTo(x - 16 * s, y - 30 * s); ctx.lineTo(x + 16 * s, y + 2 * s);
      ctx.moveTo(x + 16 * s, y - 30 * s); ctx.lineTo(x - 16 * s, y + 2 * s); ctx.stroke();
      ctx.fillStyle = '#e05a5a';
      for (let i = 0; i < 4; i++) { ctx.beginPath();
        ctx.arc(x - 9 * s + i * 6.5 * s, y - 33 * s, 3.4 * s, 0, 6.283); ctx.fill(); }
      break; }
    default: break;
  }
}

export function drawBuilding(ctx, b, cam, night) {
  const [bx, by, w, h, roof, label] = b;
  const x = bx - cam.x, y = by - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.beginPath(); ctx.ellipse(x, y + h / 2 + 8, w * 0.58, 14, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#f0e4cc'; ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = 'rgba(160,130,90,0.35)';
  for (let i = 0; i < 4; i++) ctx.fillRect(x - w / 2, y - h / 2 + i * (h / 4), w, 2);
  // timber frame
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(x - w / 2, y - h / 2, 6, h); ctx.fillRect(x + w / 2 - 6, y - h / 2, 6, h);
  ctx.fillRect(x - w / 2, y + h / 2 - 6, w, 6);
  // roof
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 14, y - h / 2 + 6); ctx.lineTo(x, y - h / 2 - 52); ctx.lineTo(x + w / 2 + 14, y - h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.moveTo(x - w / 2 - 14, y - h / 2 + 6); ctx.lineTo(x, y - h / 2 - 52); ctx.lineTo(x, y - h / 2 + 6); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) { ctx.beginPath();
    ctx.moveTo(x - w / 2 - 14 + i * 4, y - h / 2 + 6 - i * 12);
    ctx.lineTo(x + w / 2 + 14 - i * 4, y - h / 2 + 6 - i * 12); ctx.stroke(); }
  // chimney + smoke handled by particles in main
  ctx.fillStyle = '#9a8a7a'; ctx.fillRect(x + w / 4, y - h / 2 - 44, 14, 30);
  // door + windows (lit at night)
  ctx.fillStyle = '#6a4a2c'; ctx.beginPath(); ctx.roundRect(x - 11, y + h / 2 - 38, 22, 38, [10, 10, 0, 0]); ctx.fill();
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x + 6, y + h / 2 - 18, 2.6, 0, 6.283); ctx.fill();
  for (const wx of [-w / 3, w / 3]) {
    ctx.fillStyle = night > 0.35 ? '#ffd98a' : '#b8d4e4';
    ctx.fillRect(x + wx - 10, y - 8, 20, 24);
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3; ctx.strokeRect(x + wx - 10, y - 8, 20, 24);
    ctx.beginPath(); ctx.moveTo(x + wx, y - 8); ctx.lineTo(x + wx, y + 16);
    ctx.moveTo(x + wx - 10, y + 4); ctx.lineTo(x + wx + 10, y + 4); ctx.stroke();
    if (night > 0.35) { const g = ctx.createRadialGradient(x + wx, y + 4, 2, x + wx, y + 4, 44);
      g.addColorStop(0, `rgba(255,205,120,${0.35 * night})`); g.addColorStop(1, 'rgba(255,205,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + wx, y + 4, 44, 0, 6.283); ctx.fill(); }
  }
  if (label) {
    ctx.font = '600 13px Georgia, serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(60,42,26,0.88)';
    ctx.beginPath(); ctx.roundRect(x - tw / 2, y + h / 2 + 12, tw, 20, 6); ctx.fill();
    ctx.fillStyle = '#f4e8cc'; ctx.fillText(label, x, y + h / 2 + 26);
  }
}

export function drawLandmark(ctx, lm, cam, t, night) {
  const x = lm.x - cam.x, y = lm.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.beginPath(); ctx.ellipse(x, y + 8, 52, 14, 0, 0, 6.283); ctx.fill();
  const stone = '#9aa2ac', stoneD = '#78828e';
  switch (lm.kind) {
    case 'tower': {
      ctx.fillStyle = stone; ctx.fillRect(x - 30, y - 190, 60, 196);
      ctx.fillStyle = stoneD; for (let i = 0; i < 6; i++) ctx.fillRect(x - 30, y - 190 + i * 34, 60, 3);
      ctx.fillStyle = '#7a4a8a';
      ctx.beginPath(); ctx.moveTo(x - 44, y - 186); ctx.lineTo(x, y - 262); ctx.lineTo(x + 44, y - 186); ctx.fill();
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, y - 268, 6, 0, 6.283); ctx.fill();
      // clock face
      ctx.fillStyle = '#f8f2dc'; ctx.beginPath(); ctx.arc(x, y - 148, 24, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#5a4a2c'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = '#3c3428'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y - 148); ctx.lineTo(x + Math.cos(t * 0.05) * 14, y - 148 + Math.sin(t * 0.05) * 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - 148); ctx.lineTo(x, y - 166); ctx.stroke();
      ctx.fillStyle = night > 0.35 ? '#ffd98a' : '#b8d4e4';
      ctx.fillRect(x - 9, y - 96, 18, 26); ctx.fillRect(x - 9, y - 52, 18, 26);
      ctx.fillStyle = '#5a4230'; ctx.beginPath(); ctx.roundRect(x - 13, y - 40, 26, 46, [12, 12, 0, 0]); ctx.fill();
      break; }
    case 'lighthouse': {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#e8e2d4' : '#c44a4a';
        const wTop = 26 - i * 2.4, wBot = 28 - i * 2.4;
        ctx.beginPath();
        ctx.moveTo(x - wBot, y - i * 42); ctx.lineTo(x + wBot, y - i * 42);
        ctx.lineTo(x + wTop, y - (i + 1) * 42); ctx.lineTo(x - wTop, y - (i + 1) * 42);
        ctx.fill();
      }
      ctx.fillStyle = '#3c4148'; ctx.fillRect(x - 20, y - 228, 40, 10);
      const beam = night > 0.15;
      ctx.fillStyle = beam ? '#ffe9a8' : '#cfd8de';
      ctx.fillRect(x - 13, y - 252, 26, 24);
      ctx.fillStyle = '#2c3038';
      ctx.beginPath(); ctx.moveTo(x - 20, y - 252); ctx.lineTo(x, y - 278); ctx.lineTo(x + 20, y - 252); ctx.fill();
      if (beam) {
        const a = t * 0.45;
        for (const dir of [0, Math.PI]) {
          const g = ctx.createLinearGradient(x, y - 240, x + Math.cos(a + dir) * 460, y - 240 + Math.sin(a + dir) * 120);
          g.addColorStop(0, `rgba(255,233,168,${0.5 * night})`); g.addColorStop(1, 'rgba(255,233,168,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y - 240);
          ctx.lineTo(x + Math.cos(a + dir - 0.09) * 460, y - 240 + Math.sin(a + dir - 0.09) * 120 - 26);
          ctx.lineTo(x + Math.cos(a + dir + 0.09) * 460, y - 240 + Math.sin(a + dir + 0.09) * 120 + 26);
          ctx.fill();
        }
      }
      break; }
    case 'obelisk': {
      ctx.fillStyle = '#d8c49a'; ctx.fillRect(x - 34, y - 16, 68, 20);
      ctx.fillStyle = '#cbb086';
      ctx.beginPath(); ctx.moveTo(x - 17, y - 16); ctx.lineTo(x - 11, y - 196); ctx.lineTo(x, y - 232);
      ctx.lineTo(x + 11, y - 196); ctx.lineTo(x + 17, y - 16); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(x, y - 232); ctx.lineTo(x + 11, y - 196); ctx.lineTo(x + 17, y - 16); ctx.lineTo(x, y - 16); ctx.fill();
      ctx.fillStyle = '#8a6a3c'; ctx.font = '16px Georgia, serif'; ctx.textAlign = 'center';
      for (let i = 0; i < 5; i++) ctx.fillText('✦', x, y - 46 - i * 34);
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, y - 238, 7, 0, 6.283); ctx.fill();
      break; }
    case 'hearttree': case 'witchtree': {
      const witch = lm.kind === 'witchtree';
      ctx.fillStyle = witch ? '#4a4238' : '#6a4a2c';
      ctx.beginPath(); ctx.moveTo(x - 26, y + 6); ctx.quadraticCurveTo(x - 14, y - 90, x - 8, y - 130);
      ctx.lineTo(x + 10, y - 130); ctx.quadraticCurveTo(x + 18, y - 80, x + 28, y + 6); ctx.fill();
      ctx.strokeStyle = witch ? '#4a4238' : '#6a4a2c'; ctx.lineWidth = 11; ctx.lineCap = 'round';
      for (const [ex, ey] of [[-88, -168], [88, -172], [-50, -205], [56, -210], [0, -226]]) {
        ctx.beginPath(); ctx.moveTo(x, y - 126); ctx.quadraticCurveTo(x + ex * 0.5, y - 160, x + ex, y + ey + 40); ctx.stroke();
      }
      const cols = witch ? ['#4a6a52', '#3c5a44', '#5d7d5e'] : ['#3f8a44', '#4d9a4e', '#65b45e'];
      for (const [ox, oy, r] of [[0, -196, 78], [-74, -156, 52], [74, -158, 54], [-34, -228, 50], [40, -232, 48]]) {
        ctx.fillStyle = cols[Math.abs(ox) % 3];
        ctx.beginPath(); ctx.arc(x + ox, y + oy, r, 0, 6.283); ctx.fill();
      }
      ctx.fillStyle = witch ? '#9fe8d8' : '#ffd98a';
      for (let i = 0; i < 14; i++) {
        const fx = x + Math.sin(t * 0.8 + i * 2.4) * (60 + (i % 4) * 22);
        const fy = y - 150 - (i % 5) * 22 + Math.cos(t * 1.1 + i) * 9;
        ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.6 + i * 1.7));
        ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      break; }
    case 'gate': {
      ctx.fillStyle = '#4a3c38';
      ctx.fillRect(x - 86, y - 176, 40, 182); ctx.fillRect(x + 46, y - 176, 40, 182);
      ctx.fillRect(x - 96, y - 216, 192, 46);
      ctx.fillStyle = '#5c4c45';
      for (let i = 0; i < 5; i++) ctx.fillRect(x - 96 + i * 40, y - 238, 24, 24);
      const g = ctx.createRadialGradient(x, y - 80, 8, x, y - 80, 110);
      g.addColorStop(0, `rgba(255,140,60,${0.75 + Math.sin(t * 2.6) * 0.15})`);
      g.addColorStop(0.6, 'rgba(200,70,30,0.55)'); g.addColorStop(1, 'rgba(120,30,20,0.25)');
      ctx.fillStyle = g; ctx.fillRect(x - 46, y - 170, 92, 176);
      ctx.strokeStyle = 'rgba(255,210,140,0.8)'; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) { ctx.beginPath();
        ctx.moveTo(x - 40 + i * 26, y); ctx.quadraticCurveTo(x - 30 + i * 26, y - 90, x - 38 + i * 26 + Math.sin(t * 3 + i) * 7, y - 168);
        ctx.stroke(); }
      for (const sx of [-66, 66]) {
        ctx.fillStyle = '#2c2422'; ctx.fillRect(x + sx - 4, y - 128, 8, 26);
        ctx.fillStyle = '#ffb04a'; ctx.beginPath();
        ctx.ellipse(x + sx, y - 138 - Math.sin(t * 6 + sx) * 3, 9, 15, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.ellipse(x + sx, y - 134, 4.5, 8, 0, 0, 6.283); ctx.fill();
      }
      break; }
    case 'shrine': {
      ctx.fillStyle = '#cbbcd8'; ctx.beginPath(); ctx.ellipse(x, y + 4, 96, 34, 0, 0, 6.283); ctx.fill();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.283;
        const sx = x + Math.cos(a) * 74, sy = y + Math.sin(a) * 26;
        const hgt = 66 + (i % 3) * 26;
        ctx.fillStyle = i % 2 ? '#a89ab8' : '#bcb0cc';
        ctx.beginPath(); ctx.moveTo(sx - 13, sy); ctx.lineTo(sx - 8, sy - hgt);
        ctx.lineTo(sx + 9, sy - hgt - 8); ctx.lineTo(sx + 13, sy); ctx.fill();
      }
      const bob = Math.sin(t * 1.4) * 7;
      const g = ctx.createRadialGradient(x, y - 74 + bob, 3, x, y - 74 + bob, 76);
      g.addColorStop(0, 'rgba(220,190,255,0.75)'); g.addColorStop(1, 'rgba(190,140,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 74 + bob, 76, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#e6d4ff';
      ctx.save(); ctx.translate(x, y - 74 + bob); ctx.rotate(t * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, r = i % 2 ? 9 : 24;
        i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.restore();
      break; }
    case 'arch': {
      for (const side of [-1, 1]) {
        for (const [ox, h, c] of [[0, 150, '#b48ce0'], [22, 104, '#9a6ad0'], [-20, 82, '#c9a6f0']]) {
          ctx.fillStyle = c; ctx.beginPath();
          ctx.moveTo(x + side * 72 + ox - 15, y + 4);
          ctx.lineTo(x + side * 72 + ox + side * -16, y - h);
          ctx.lineTo(x + side * 72 + ox + 15, y + 4); ctx.fill();
        }
      }
      ctx.strokeStyle = 'rgba(210,180,255,0.85)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(x - 88, y - 142);
      ctx.quadraticCurveTo(x, y - 216, x + 88, y - 142); ctx.stroke();
      ctx.fillStyle = '#e6d4ff';
      for (let i = 0; i < 7; i++) { const tt = i / 6;
        const qx = lerp(lerp(x - 88, x, tt), lerp(x, x + 88, tt), tt);
        const qy = lerp(lerp(y - 142, y - 216, tt), lerp(y - 216, y - 142, tt), tt);
        ctx.beginPath(); ctx.arc(qx, qy, 5 + Math.sin(t * 2 + i) * 1.6, 0, 6.283); ctx.fill(); }
      break; }
    case 'lodge': {
      ctx.fillStyle = '#8a6a4a'; ctx.fillRect(x - 76, y - 78, 152, 84);
      ctx.fillStyle = 'rgba(90,64,40,0.5)';
      for (let i = 0; i < 5; i++) ctx.fillRect(x - 76, y - 78 + i * 18, 152, 3);
      ctx.fillStyle = '#6e4a34';
      ctx.beginPath(); ctx.moveTo(x - 94, y - 72); ctx.lineTo(x, y - 148); ctx.lineTo(x + 94, y - 72); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.moveTo(x - 94, y - 72); ctx.lineTo(x, y - 148); ctx.lineTo(x + 94, y - 72);
      ctx.lineTo(x + 70, y - 72); ctx.lineTo(x, y - 126); ctx.lineTo(x - 70, y - 72); ctx.fill();
      ctx.fillStyle = night > 0.3 ? '#ffd98a' : '#b8d4e4';
      for (const wx of [-46, 0, 46]) ctx.fillRect(x + wx - 11, y - 52, 22, 26);
      ctx.fillStyle = '#5a4230'; ctx.fillRect(x - 12, y - 34, 24, 40);
      break; }
    case 'bell': {
      ctx.fillStyle = '#5a6a72'; ctx.fillRect(x - 8, y - 66, 16, 70);
      ctx.fillStyle = '#c9a63c';
      ctx.beginPath(); ctx.moveTo(x - 30, y - 6);
      ctx.quadraticCurveTo(x - 28, y - 52, x, y - 58);
      ctx.quadraticCurveTo(x + 28, y - 52, x + 30, y - 6);
      ctx.lineTo(x + 36, y + 4); ctx.lineTo(x - 36, y + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.ellipse(x - 12, y - 34, 7, 16, 0.3, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { ctx.beginPath();
        ctx.ellipse(x, y + 8, 46 + i * 22 + Math.sin(t * 1.8 + i) * 4, 13 + i * 6, 0, 0, 6.283); ctx.stroke(); }
      break; }
    default: break;
  }
  // name plaque
  ctx.font = '600 14px Georgia, serif'; ctx.textAlign = 'center';
  const tw = ctx.measureText(lm.name).width + 20;
  ctx.fillStyle = 'rgba(24,20,36,0.72)';
  ctx.beginPath(); ctx.roundRect(x - tw / 2, y + 18, tw, 22, 8); ctx.fill();
  ctx.fillStyle = '#f4e8cc'; ctx.fillText(lm.name, x, y + 33);
}

export function drawPerson(ctx, x, y, o) {
  // o: {color, hair, dir (angle), walk (phase), scale, sword, hurt}
  const s = o.scale || 1;
  const bob = o.walk ? Math.abs(Math.sin(o.walk)) * 3.4 : Math.sin(o.idle || 0) * 1.2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 4, 17 * s, 7 * s, 0, 0, 6.283); ctx.fill();
  const fx = Math.cos(o.dir || 0), fy = Math.sin(o.dir || 0);
  // legs
  ctx.strokeStyle = '#3c3a44'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
  const step = o.walk ? Math.sin(o.walk) * 9 : 0;
  ctx.beginPath(); ctx.moveTo(x - 5 * s, y - 16 * s + bob * 0.3);
  ctx.lineTo(x - 6 * s + step * 0.7, y - 1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 5 * s, y - 16 * s + bob * 0.3);
  ctx.lineTo(x + 6 * s - step * 0.7, y - 1); ctx.stroke();
  // cloak / body
  ctx.fillStyle = o.hurt ? '#e8e8e8' : o.color;
  ctx.beginPath();
  ctx.moveTo(x - 15 * s, y - 6 * s - bob * 0.4);
  ctx.quadraticCurveTo(x - 16 * s, y - 38 * s - bob, x, y - 42 * s - bob);
  ctx.quadraticCurveTo(x + 16 * s, y - 38 * s - bob, x + 15 * s, y - 6 * s - bob * 0.4);
  ctx.quadraticCurveTo(x, y + 1, x - 15 * s, y - 6 * s - bob * 0.4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath(); ctx.ellipse(x - 6 * s, y - 30 * s - bob, 6 * s, 11 * s, 0.25, 0, 6.283); ctx.fill();
  // belt + satchel
  ctx.fillStyle = '#5a4230'; ctx.fillRect(x - 13 * s, y - 18 * s - bob * 0.5, 26 * s, 5 * s);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(x - 3 * s, y - 18 * s - bob * 0.5, 6 * s, 5 * s);
  // arms
  ctx.strokeStyle = o.hurt ? '#ddd' : o.color; ctx.lineWidth = 7.5 * s;
  const swing = o.walk ? Math.sin(o.walk) * 7 : 0;
  ctx.beginPath(); ctx.moveTo(x - 12 * s, y - 34 * s - bob);
  ctx.lineTo(x - 18 * s - swing * 0.5, y - 18 * s - bob * 0.5); ctx.stroke();
  const handX = x + 18 * s + swing * 0.5, handY = y - 18 * s - bob * 0.5;
  ctx.beginPath(); ctx.moveTo(x + 12 * s, y - 34 * s - bob); ctx.lineTo(handX, handY); ctx.stroke();
  // head
  const hy = y - 54 * s - bob;
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(x, hy, 12.5 * s, 0, 6.283); ctx.fill();
  // hair cap + fringe
  ctx.fillStyle = o.hair;
  ctx.beginPath(); ctx.arc(x, hy - 2.5 * s, 13 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, hy - 8 * s, 13 * s, 7.5 * s, 0, Math.PI, 0); ctx.fill();
  if (o.longHair) { ctx.fillRect(x - 14 * s, hy - 6 * s, 6 * s, 26 * s); ctx.fillRect(x + 8 * s, hy - 6 * s, 6 * s, 26 * s); }
  if (o.hat) {
    ctx.fillStyle = o.hat;
    ctx.beginPath(); ctx.ellipse(x, hy - 9 * s, 19 * s, 6 * s, 0, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 11 * s, hy - 9 * s); ctx.lineTo(x, hy - 30 * s); ctx.lineTo(x + 11 * s, hy - 9 * s); ctx.fill();
  }
  // face (toward facing dir, mostly front)
  ctx.fillStyle = '#2c2422';
  const ex = fx * 4 * s;
  ctx.beginPath(); ctx.arc(x - 4.4 * s + ex, hy + 1 * s, 1.7 * s, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 4.4 * s + ex, hy + 1 * s, 1.7 * s, 0, 6.283); ctx.fill();
  ctx.strokeStyle = '#a86a4a'; ctx.lineWidth = 1.6 * s;
  ctx.beginPath(); ctx.arc(x + ex, hy + 4.5 * s, 3.6 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.fillStyle = 'rgba(240,140,140,0.55)';
  ctx.beginPath(); ctx.arc(x - 8 * s + ex, hy + 4 * s, 3 * s, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 8 * s + ex, hy + 4 * s, 3 * s, 0, 6.283); ctx.fill();
  // sword in right hand
  if (o.sword) {
    const a = o.swordAngle !== undefined ? o.swordAngle : 0.7;
    const sx2 = handX + Math.cos(a) * 34 * s, sy2 = handY + Math.sin(a) * 34 * s;
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 4.4 * s;
    ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(sx2, sy2); ctx.stroke();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3.4 * s;
    ctx.beginPath();
    ctx.moveTo(handX + Math.cos(a + 1.57) * 7 * s, handY + Math.sin(a + 1.57) * 7 * s);
    ctx.lineTo(handX + Math.cos(a - 1.57) * 7 * s, handY + Math.sin(a - 1.57) * 7 * s);
    ctx.stroke();
  }
  if (o.shield) {
    ctx.fillStyle = '#7a8a9e';
    ctx.beginPath(); ctx.ellipse(x - 19 * s, y - 24 * s - bob * 0.5, 9 * s, 13 * s, 0.15, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(x - 19 * s, y - 24 * s - bob * 0.5, 3.4 * s, 0, 6.283); ctx.fill();
  }
}
