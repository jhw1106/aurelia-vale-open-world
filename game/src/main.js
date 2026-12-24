// Aurelia Vale — an original open-world adventure in one Canvas 2D game.
// Explore 8 regions on foot, horseback, sailboat and steam cart; follow a
// 4-chapter main story plus 8 side quests; fight 6 kinds of monster; gather
// 48 Star Shards; trade, craft, level up and earn 12 achievements.
import {
  WORLD, REGIONS, LANDMARKS, NPCS, ENEMY_KINDS, QUESTS, ACHIEVEMENTS,
  ITEMS, SHOP, RECIPES, VEHICLE_KINDS, VEHICLES, BUILDINGS, ROADS,
} from './data.js';
import {
  hash, rng, clamp, dist, lerp, roadDist, waterAt, regionAt, biomeAt,
  PROPS, SHARDS, PICKUPS, drawTerrain, drawProp, drawBuilding, drawLandmark, drawPerson,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let VW = 1280, VH = 720;
function resize() {
  VW = window.innerWidth; VH = window.innerHeight;
  canvas.width = VW; canvas.height = VH;
}
window.addEventListener('resize', resize); resize();

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SAVE_KEY = 'aurelia-vale-save-v1';

// ---------------------------------------------------------------- state
const S = {
  mode: 'title',           // title | play
  panel: null,             // map | journal | bag | shop | craft | dialogue | help
  t: 0, hour: 9.6, weather: 'clear', weatherT: 50,
  cam: { x: 1760, y: 1620 },
  keys: {}, mouse: { x: VW / 2, y: VH / 2, down: false },
  buttons: [], toasts: [], particles: [], floaters: [], banner: null,
  dialogue: null, shopNpc: null, muted: false, shake: 0,
  regionId: 'emberfall', visited: new Set(['emberfall']),
  stats: { kills: 0, crafted: 0, questsDone: 0, shards: 0, mounts: new Set() },
  achievements: new Set(), achQueue: [],
  quests: {}, tracked: 'm1',
  player: null, enemies: [], vehicles: [], npcs: [],
  swingT: 0, swingCd: 0, hurtT: 0, dodgeT: 0, saveT: 20, startedAt: Date.now(),
};
for (const q of QUESTS) S.quests[q.id] = { state: 'available', stage: 0, count: 0 };

function newPlayer() {
  return {
    x: 2400, y: 2080, dir: -Math.PI / 2, walk: 0, moving: false,
    hp: 100, maxhp: 100, stamina: 100, level: 1, xp: 0, gold: 40,
    inv: { potion: 2, elixir: 0, moonherb: 0, glowcap: 0, iron: 0, shard: 0 },
    gear: { sword: 0, armor: 0 }, vehicle: null, speedBoost: 0,
  };
}
S.player = newPlayer();

const npcById = (id) => NPCS.find((n) => n.id === id);
const questById = (id) => QUESTS.find((q) => q.id === id);
S.npcs = NPCS.map((n) => ({ ...n, homeX: n.x, homeY: n.y, walk: 0, dir: Math.PI / 2, wanderT: hash(n.x, n.y) * 6 }));
S.vehicles = VEHICLES.map((v) => ({ ...v, dir: -0.4, rider: false }));

function spawnEnemies() {
  const r = rng(4242);
  S.enemies = [];
  for (const kind of ENEMY_KINDS) {
    const region = REGIONS.find((x) => x.id === kind.region);
    for (let i = 0; i < 12; i++) {
      let x = region.x, y = region.y, guard = 0;
      do {
        const a = r() * Math.PI * 2, d = 190 + r() * (region.r - 210);
        x = clamp(region.x + Math.cos(a) * d, 70, WORLD.w - 70);
        y = clamp(region.y + Math.sin(a) * d, 70, WORLD.h - 70);
      } while ((waterAt(x, y) || dist(x, y, 2400, 1980) < 420) && guard++ < 40);
      S.enemies.push(makeEnemy(kind, x, y));
    }
  }
  // The Cinder Warden guards the Ashen Gate (final main-story boss).
  const warden = { id: 'warden', name: 'Cinder Warden', hp: 420, dmg: 24, speed: 118, xp: 220, gold: [150, 220], color: '#e04a1e', dark: '#5c1e10', r: 40 };
  S.enemies.push(makeEnemy(warden, 3820, 1960, true));
}
function makeEnemy(kind, x, y, boss = false) {
  return {
    kind: kind.id, name: kind.name, x, y, homeX: x, homeY: y,
    hp: kind.hp, maxhp: kind.hp, dmg: kind.dmg, speed: kind.speed,
    xp: kind.xp, gold: kind.gold, color: kind.color, dark: kind.dark, r: kind.r,
    dir: hash(x, y) * 6.283, walk: 0, atkCd: 0, hurtT: 0, dead: false, respawnT: 0,
    wanderT: hash(y, x) * 5, boss, kx: 0, ky: 0,
  };
}
spawnEnemies();

// ---------------------------------------------------------------- audio
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur = 0.14, type = 'sine', vol = 0.12, slide = 0) {
  if (S.muted || !audio()) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), AC.currentTime + dur);
  g.gain.setValueAtTime(vol, AC.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
  o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
}
const sfx = {
  swing: () => tone(620, 0.09, 'triangle', 0.05, -380),
  hit: () => tone(180, 0.12, 'square', 0.07, -90),
  hurt: () => tone(140, 0.18, 'sawtooth', 0.08, -60),
  pickup: () => { tone(880, 0.1, 'sine', 0.09); setTimeout(() => tone(1320, 0.14, 'sine', 0.09), 70); },
  coin: () => tone(1560, 0.09, 'triangle', 0.07),
  quest: () => [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.1), i * 110)),
  level: () => [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.26, 'triangle', 0.11), i * 95)),
  ach: () => [784, 988, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sine', 0.1), i * 90)),
  mount: () => tone(330, 0.16, 'triangle', 0.09, 160),
  splash: () => tone(300, 0.2, 'sine', 0.05, -170),
};

// ---------------------------------------------------------------- helpers
function toast(text, icon = '✦') {
  S.toasts.push({ text, icon, t: 0 });
  if (S.toasts.length > 4) S.toasts.shift();
  statusEl.textContent = text;
}
function floater(x, y, text, color = '#fff') {
  S.floaters.push({ x, y, text, color, t: 0 });
}
function burst(x, y, n, color, speed = 130, life = 0.6, size = 3.4, grav = 0) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.9);
    S.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      t: 0, life: life * (0.6 + Math.random() * 0.8), color, size: size * (0.6 + Math.random() * 0.9), grav,
    });
  }
}
function nightFactor() {
  const h = S.hour;
  if (h >= 7.5 && h <= 17.5) return 0;
  if (h > 17.5 && h < 20) return (h - 17.5) / 2.5;
  if (h >= 20 || h <= 5) return 1;
  return 1 - (h - 5) / 2.5;
}
function clockText() {
  const h = Math.floor(S.hour), m = Math.floor((S.hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
const WEATHER_NAMES = { clear: 'Clear skies', rain: 'Rain', snow: 'Snowfall', sand: 'Sandstorm', fog: 'Thick fog', embers: 'Drifting embers' };

function unlock(id) {
  if (S.achievements.has(id)) return;
  S.achievements.add(id);
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  S.achQueue.push(a); sfx.ach();
}
function checkAchievements() {
  const p = S.player;
  if (S.visited.size >= 2) unlock('first-steps');
  if (S.visited.size >= REGIONS.length) unlock('explorer');
  if (S.stats.shards >= 10) unlock('shard-10');
  if (S.stats.shards >= 30) unlock('shard-30');
  if (S.stats.shards >= SHARDS.length) unlock('shard-48');
  if (S.stats.kills >= 25) unlock('slayer-25');
  if (S.stats.kills >= 75) unlock('slayer-75');
  if (p.gold >= 500) unlock('wealthy');
  if (S.stats.mounts.size >= VEHICLE_KINDS.length) unlock('rider');
  if (S.stats.questsDone >= 6) unlock('quest-6');
  if (S.stats.crafted >= 5) unlock('crafter');
  if (S.quests.m4.state === 'done') unlock('dawnbringer');
}

// ---------------------------------------------------------------- quests
function mainUnlocked(q) {
  if (!q.main) return true;
  const idx = QUESTS.filter((x) => x.main).findIndex((x) => x.id === q.id);
  if (idx === 0) return true;
  const prev = QUESTS.filter((x) => x.main)[idx - 1];
  return S.quests[prev.id].state === 'done';
}
function stageOf(q) { return q.stages[S.quests[q.id].stage]; }
function objectivePos() {
  const q = questById(S.tracked);
  if (!q || S.quests[q.id].state !== 'active') return null;
  const st = stageOf(q);
  if (st.type === 'talk') { const n = npcById(st.npc); return { x: n.x, y: n.y, label: st.text }; }
  if (st.type === 'reach') return { x: st.x, y: st.y, label: st.text };
  if (st.type === 'kill') {
    let best = null, bd = 1e18;
    for (const e of S.enemies) if (!e.dead && e.kind === st.kind) {
      const d = dist(e.x, e.y, S.player.x, S.player.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best ? { x: best.x, y: best.y, label: st.text } : null;
  }
  if (st.type === 'collect') {
    const pool = st.item === 'shard' ? SHARDS : PICKUPS.filter((p) => p.item === st.item);
    let best = null, bd = 1e18;
    for (const p of pool) if (!p.taken) {
      const d = dist(p.x, p.y, S.player.x, S.player.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best ? { x: best.x, y: best.y, label: st.text } : null;
  }
  return null;
}
function acceptQuest(q) {
  const st = S.quests[q.id];
  st.state = 'active'; st.stage = 0; st.count = 0;
  S.tracked = q.id;
  toast(`Quest accepted: ${q.title}`, '📜'); sfx.quest();
  beginStage(q);
}
function beginStage(q) {
  const st = S.quests[q.id], stage = stageOf(q);
  st.count = 0;
  if (stage.type === 'collect') {
    const have = stage.item === 'shard' ? S.stats.shards : S.player.inv[stage.item];
    st.count = Math.min(have, stage.n);
    if (st.count >= stage.n) advanceStage(q);
  }
}
function advanceStage(q) {
  const st = S.quests[q.id];
  st.stage++; st.count = 0;
  if (st.stage >= q.stages.length) completeQuest(q);
  else { toast(`Objective updated: ${stageOf(q).text}`, '🧭'); beginStage(q); }
}
function completeQuest(q) {
  const st = S.quests[q.id];
  st.state = 'done'; S.stats.questsDone++;
  S.player.gold += q.reward.gold;
  gainXp(q.reward.xp);
  toast(`Quest complete: ${q.title}  (+${q.reward.gold} gold, +${q.reward.xp} XP)`, '🏆');
  sfx.quest();
  const nextMain = QUESTS.find((x) => x.main && S.quests[x.id].state === 'available' && mainUnlocked(x));
  const anyActive = QUESTS.find((x) => S.quests[x.id].state === 'active');
  S.tracked = anyActive ? anyActive.id : (nextMain ? nextMain.id : q.id);
  checkAchievements(); saveGame(true);
}
function questEvent(type, key) {
  for (const q of QUESTS) {
    const st = S.quests[q.id];
    if (st.state !== 'active') continue;
    const stage = stageOf(q);
    if (stage.type === type && (stage.kind === key || stage.item === key)) {
      st.count++;
      if (st.count >= stage.n) advanceStage(q);
      else toast(`${stage.text}: ${st.count}/${stage.n}`, '🧭');
    }
  }
}
function gainXp(n) {
  const p = S.player;
  p.xp += n;
  let need = 80 + (p.level - 1) * 60;
  while (p.xp >= need) {
    p.xp -= need; p.level++; p.maxhp += 14; p.hp = p.maxhp;
    toast(`Level up! You are now level ${p.level}`, '⬆️'); sfx.level();
    burst(p.x, p.y - 30, 42, '#ffe9a8', 170, 1.1, 4, -60);
    need = 80 + (p.level - 1) * 60;
  }
}

// ---------------------------------------------------------------- save
function saveGame(quiet = false) {
  try {
    const data = {
      player: { ...S.player, vehicle: null },
      quests: S.quests, tracked: S.tracked, hour: S.hour,
      visited: [...S.visited], achievements: [...S.achievements],
      stats: { ...S.stats, mounts: [...S.stats.mounts] },
      shards: SHARDS.map((s) => s.taken ? 1 : 0),
      pickups: PICKUPS.map((s) => s.taken ? 1 : 0),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    if (!quiet) toast('Game saved', '💾');
  } catch { /* storage unavailable: play on without saving */ }
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    S.player = { ...newPlayer(), ...d.player, vehicle: null };
    S.quests = d.quests; S.tracked = d.tracked; S.hour = d.hour ?? 9.6;
    S.visited = new Set(d.visited); S.achievements = new Set(d.achievements);
    S.stats = { ...d.stats, mounts: new Set(d.stats.mounts) };
    SHARDS.forEach((s, i) => { s.taken = !!d.shards[i]; });
    PICKUPS.forEach((s, i) => { s.taken = !!d.pickups[i]; });
    return true;
  } catch { return false; }
}
const hasSave = () => { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } };

// ---------------------------------------------------------------- interaction
function nearestNpc(maxD = 96) {
  let best = null, bd = maxD;
  for (const n of S.npcs) { const d = dist(n.x, n.y, S.player.x, S.player.y); if (d < bd) { bd = d; best = n; } }
  return best;
}
function nearestVehicle(maxD = 96) {
  let best = null, bd = maxD;
  for (const v of S.vehicles) { const d = dist(v.x, v.y, S.player.x, S.player.y); if (d < bd) { bd = d; best = v; } }
  return best;
}
function talkTo(npc) {
  const p = S.player;
  // quest hand-ins / accepts first
  for (const q of QUESTS) {
    const st = S.quests[q.id];
    if (st.state === 'active' && stageOf(q).type === 'talk' && stageOf(q).npc === npc.id) {
      S.dialogue = { npc, text: questTalkLine(q, npc), options: [{ label: 'Continue', fn: () => { advanceStage(q); closePanel(); } }] };
      S.panel = 'dialogue'; return;
    }
  }
  const offer = QUESTS.find((q) => q.giver === npc.id && S.quests[q.id].state === 'available' && mainUnlocked(q));
  const line = npc.lines[Math.floor(hash(npc.x, S.t) * npc.lines.length) % npc.lines.length];
  const options = [];
  if (offer) options.push({
    label: `📜 Accept quest: ${offer.title}`,
    fn: () => { acceptQuest(offer); talkTo(npc); },
  });
  if (npc.shop) options.push({ label: '🛒 Browse the shop', fn: () => { S.shopNpc = npc; S.panel = 'shop'; } });
  if (npc.craft) options.push({ label: '🔨 Use the forge (crafting)', fn: () => { S.shopNpc = npc; S.panel = 'craft'; } });
  options.push({ label: 'Farewell', fn: closePanel });
  S.dialogue = { npc, text: offer ? `${line}\n\nI could use your help: “${offer.title}”.` : line, options };
  S.panel = 'dialogue';
  p.dir = Math.atan2(npc.y - p.y, npc.x - p.x);
}
function questTalkLine(q, npc) {
  const lines = {
    m1: 'The shrine stones are singing again, and the Ashen Gate smokes. The Vale needs a dawn-bringer. Start with the shards, dear.',
    m2: 'Six shards, resonating in harmony — look at the arch light up! The gate will not hold much longer. Go east, and be careful.',
    m4: 'The bells are ringing from Coralstrand to Frostmere. You did it. Aurelia Vale owes you its dawn.',
  };
  return lines[q.id] || `Thank you — “${q.title}” is done, and the Vale is kinder for it.`;
}
function closePanel() { S.panel = null; S.dialogue = null; }

function toggleMount() {
  const p = S.player;
  if (p.vehicle) {
    const v = p.vehicle;
    v.x = p.x + 34; v.y = p.y + 10; v.rider = false;
    p.vehicle = null;
    toast(`Dismounted ${v.name}`, '🐎'); sfx.mount();
    return;
  }
  const v = nearestVehicle();
  if (!v) return;
  p.vehicle = v; v.rider = true;
  S.stats.mounts.add(v.kind);
  const kind = VEHICLE_KINDS.find((k) => k.id === v.kind);
  toast(`Riding ${v.name} the ${kind.name} — ${kind.desc}. E to dismount`, '🐎');
  sfx.mount(); checkAchievements();
}

function usePotion(big = false) {
  const p = S.player;
  const item = big ? 'elixir' : 'potion';
  if (p.inv[item] <= 0) { toast(`No ${ITEMS[item].name} left — buy or craft more`, '🧪'); return; }
  if (p.hp >= p.maxhp && !big) { toast('Health is already full', '❤️'); return; }
  p.inv[item]--;
  p.hp = big ? p.maxhp : Math.min(p.maxhp, p.hp + 60);
  if (big) p.stamina = 100;
  burst(p.x, p.y - 30, 22, '#8fe8a8', 90, 0.9, 3.6, -70);
  floater(p.x, p.y - 84, big ? 'Full restore!' : '+60 HP', '#8fe8a8');
  sfx.pickup();
}

// ---------------------------------------------------------------- combat
function attack() {
  const p = S.player;
  if (S.swingCd > 0 || S.panel) return;
  S.swingCd = 0.36; S.swingT = 0.22;
  sfx.swing();
  const aim = Math.atan2(S.mouse.y + S.cam.y - p.y, S.mouse.x + S.cam.x - p.x);
  p.dir = aim;
  let hitAny = false;
  for (const e of S.enemies) {
    if (e.dead) continue;
    const d = dist(e.x, e.y, p.x, p.y);
    if (d > 104 + e.r) continue;
    const ang = Math.atan2(e.y - p.y, e.x - p.x);
    let diff = Math.abs(ang - aim); if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.25 && d > 46) continue;
    hitAny = true;
    const dmg = Math.round(16 + p.gear.sword * 8 + p.level * 1.6 + Math.random() * 7);
    e.hp -= dmg; e.hurtT = 0.22;
    e.kx += Math.cos(ang) * 260; e.ky += Math.sin(ang) * 260;
    floater(e.x, e.y - e.r - 26, `-${dmg}`, '#ffe9a8');
    burst(e.x, e.y - 18, 12, e.color, 150, 0.5, 3.6, 160);
    if (e.hp <= 0) killEnemy(e);
  }
  if (hitAny) { sfx.hit(); S.shake = Math.max(S.shake, 3); }
}
function killEnemy(e) {
  e.dead = true; e.respawnT = e.boss ? 99999 : 45;
  S.stats.kills++;
  const gold = Math.round(lerp(e.gold[0], e.gold[1], Math.random()));
  S.player.gold += gold;
  gainXp(e.xp);
  floater(e.x, e.y - 60, `+${gold} gold · +${e.xp} XP`, '#f2c14e');
  burst(e.x, e.y - 20, e.boss ? 90 : 34, e.color, 210, 1, 4.4, 120);
  burst(e.x, e.y - 20, 18, '#ffffff', 130, 0.7, 3, 60);
  if (e.boss) { toast('The Cinder Warden falls! Return to Mayor Mira.', '🏆'); S.shake = 9; }
  questEvent('kill', e.kind);
  checkAchievements();
}
function hurtPlayer(dmg, fromX, fromY) {
  const p = S.player;
  if (S.hurtT > 0 || S.dodgeT > 0) return;
  const reduced = Math.max(1, Math.round(dmg - p.gear.armor * 2.2));
  p.hp -= reduced; S.hurtT = 0.65; S.shake = Math.max(S.shake, 5);
  floater(p.x, p.y - 88, `-${reduced}`, '#ff8a8a');
  burst(p.x, p.y - 30, 14, '#e05a5a', 140, 0.5, 3.6, 140);
  sfx.hurt();
  if (p.hp <= 0) {
    const lost = Math.floor(p.gold * 0.1);
    p.gold -= lost; p.hp = p.maxhp; p.x = 2400; p.y = 2080;
    if (p.vehicle) { p.vehicle.rider = false; p.vehicle = null; }
    toast(`You wake at the Emberfall fountain. (-${lost} gold)`, '🌅');
    saveGame(true);
  }
}

// ---------------------------------------------------------------- update
function update(dt) {
  S.t += dt;
  for (const t of S.toasts) t.t += dt;
  S.toasts = S.toasts.filter((t) => t.t < 4.6);
  if (S.banner) { S.banner.t += dt; if (S.banner.t > 3.4) S.banner = null; }
  for (const pt of S.particles) {
    pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += (pt.grav || 0) * dt;
  }
  S.particles = S.particles.filter((pt) => pt.t < pt.life);
  for (const f of S.floaters) { f.t += dt; f.y -= 42 * dt; }
  S.floaters = S.floaters.filter((f) => f.t < 1.5);
  S.shake = Math.max(0, S.shake - dt * 26);
  if (S.mode !== 'play') return;

  if (!SHOT) {
    S.hour = (S.hour + dt * (24 / 480)) % 24; // a full day in 8 minutes
    S.weatherT -= dt;
    if (S.weatherT <= 0) { S.weatherT = 55 + Math.random() * 50; rollWeather(); }
    S.saveT -= dt;
    if (S.saveT <= 0) { S.saveT = 25; saveGame(true); }
  }
  if (S.panel) return; // world pauses behind panels

  const p = S.player;
  S.swingCd = Math.max(0, S.swingCd - dt);
  S.swingT = Math.max(0, S.swingT - dt);
  S.hurtT = Math.max(0, S.hurtT - dt);
  S.dodgeT = Math.max(0, S.dodgeT - dt);

  // movement
  let mx = (S.keys.d || S.keys.arrowright ? 1 : 0) - (S.keys.a || S.keys.arrowleft ? 1 : 0);
  let my = (S.keys.s || S.keys.arrowdown ? 1 : 0) - (S.keys.w || S.keys.arrowup ? 1 : 0);
  const moving = mx !== 0 || my !== 0;
  p.moving = moving;
  if (moving) {
    const len = Math.hypot(mx, my); mx /= len; my /= len;
    p.dir = Math.atan2(my, mx);
    const inWater = !!waterAt(p.x, p.y);
    let speed = 238;
    if (p.vehicle) {
      const kind = VEHICLE_KINDS.find((k) => k.id === p.vehicle.kind);
      speed = kind.speed;
      if (p.vehicle.kind === 'cart') speed = roadDist(p.x, p.y) < 60 ? 545 : 330;
      if (p.vehicle.kind === 'horse' && inWater) speed = 190;
    } else if (inWater) speed = 128; // swimming
    const sprint = (S.keys.shift && p.stamina > 1 && !p.vehicle);
    if (sprint) { speed *= 1.45; p.stamina = Math.max(0, p.stamina - 26 * dt); }
    if (S.dodgeT > 0) speed *= 2.1;
    let nx = p.x + mx * speed * dt, ny = p.y + my * speed * dt;
    // vehicle terrain rules
    if (p.vehicle && p.vehicle.kind === 'boat' && !waterAt(nx, ny)) { nx = p.x; ny = p.y; }
    if (p.vehicle && p.vehicle.kind !== 'boat' && waterAt(nx, ny) === 'sea') { nx = p.x; ny = p.y; }
    p.x = clamp(nx, 46, WORLD.w - 46);
    p.y = clamp(ny, 46, WORLD.h - 46);
    p.walk += dt * (p.vehicle ? 7 : 11);
    if (p.vehicle) { p.vehicle.x = p.x; p.vehicle.y = p.y; p.vehicle.dir = p.dir; }
    if (Math.random() < dt * (inWater ? 9 : 3)) {
      burst(p.x, p.y + 2, 2, inWater ? '#bfe6f4' : 'rgba(210,195,160,0.8)', 42, 0.55, 2.8, inWater ? 130 : -24);
    }
  } else {
    p.stamina = Math.min(100, p.stamina + 17 * dt);
  }
  if (!S.keys.shift) p.stamina = Math.min(100, p.stamina + 9 * dt);
  p.hp = Math.min(p.maxhp, p.hp + dt * 0.55); // gentle out-of-combat recovery

  // region discovery
  const region = regionAt(p.x, p.y);
  if (region.id !== S.regionId) {
    S.regionId = region.id;
    const fresh = !S.visited.has(region.id);
    S.visited.add(region.id);
    S.banner = { title: region.name, sub: region.desc, t: 0 };
    if (fresh) { gainXp(15); toast(`Discovered ${region.name} (+15 XP)`, '🗺️'); }
    checkAchievements();
  }

  // pickups & shards
  for (const sh of SHARDS) {
    if (!sh.taken && dist(sh.x, sh.y, p.x, p.y) < 44) {
      sh.taken = true; S.stats.shards++; p.inv.shard++;
      toast(`Star Shard ${S.stats.shards}/${SHARDS.length}`, '⭐');
      burst(sh.x, sh.y - 16, 26, '#ffe9a8', 150, 0.9, 3.8, -50);
      sfx.pickup(); questEvent('collect', 'shard'); checkAchievements();
    }
  }
  for (const pk of PICKUPS) {
    if (!pk.taken && dist(pk.x, pk.y, p.x, p.y) < 42) {
      pk.taken = true; p.inv[pk.item]++;
      toast(`Picked up ${ITEMS[pk.item].name} (×${p.inv[pk.item]})`, ITEMS[pk.item].icon);
      burst(pk.x, pk.y - 12, 14, '#b8e8a8', 100, 0.7, 3.2, -40);
      sfx.pickup(); questEvent('collect', pk.item);
    }
  }
  // reach objectives
  for (const q of QUESTS) {
    const st = S.quests[q.id];
    if (st.state === 'active' && stageOf(q).type === 'reach') {
      const stage = stageOf(q);
      if (dist(p.x, p.y, stage.x, stage.y) < 150) advanceStage(q);
    }
  }

  // NPCs wander near home (frozen in staged screenshot scenes)
  for (const n of SHOT ? [] : S.npcs) {
    n.wanderT -= dt;
    if (n.wanderT <= 0) { n.wanderT = 2.5 + Math.random() * 4; n.dir = Math.random() * Math.PI * 2; }
    const dHome = dist(n.x, n.y, n.homeX, n.homeY);
    if (dHome > 90) n.dir = Math.atan2(n.homeY - n.y, n.homeX - n.x);
    if (dist(n.x, n.y, p.x, p.y) > 70) {
      n.x += Math.cos(n.dir) * 34 * dt; n.y += Math.sin(n.dir) * 34 * dt;
      n.walk += dt * 7;
    }
  }

  // enemies (frozen in staged screenshot scenes)
  for (const e of SHOT ? [] : S.enemies) {
    if (e.dead) {
      e.respawnT -= dt;
      if (e.respawnT <= 0 && !e.boss) {
        e.dead = false; e.hp = e.maxhp; e.x = e.homeX; e.y = e.homeY;
      }
      continue;
    }
    e.hurtT = Math.max(0, e.hurtT - dt);
    e.atkCd = Math.max(0, e.atkCd - dt);
    e.x += e.kx * dt; e.y += e.ky * dt;
    e.kx *= Math.pow(0.0018, dt); e.ky *= Math.pow(0.0018, dt);
    const dP = dist(e.x, e.y, p.x, p.y);
    let vx = 0, vy = 0;
    if (dP < (e.boss ? 430 : 300)) {
      e.dir = Math.atan2(p.y - e.y, p.x - e.x);
      if (dP > e.r + 30) { vx = Math.cos(e.dir) * e.speed; vy = Math.sin(e.dir) * e.speed; }
      else if (e.atkCd <= 0) {
        e.atkCd = 1.05;
        hurtPlayer(e.dmg + Math.random() * 5, e.x, e.y);
        burst(p.x, p.y - 26, 8, e.color, 120, 0.4, 3.2, 100);
      }
    } else {
      e.wanderT -= dt;
      if (e.wanderT <= 0) { e.wanderT = 2 + Math.random() * 4; e.dir = Math.random() * Math.PI * 2; }
      if (dist(e.x, e.y, e.homeX, e.homeY) > 240) e.dir = Math.atan2(e.homeY - e.y, e.homeX - e.x);
      vx = Math.cos(e.dir) * e.speed * 0.32; vy = Math.sin(e.dir) * e.speed * 0.32;
    }
    e.x = clamp(e.x + vx * dt, 50, WORLD.w - 50);
    e.y = clamp(e.y + vy * dt, 50, WORLD.h - 50);
    if (vx || vy) e.walk += dt * 9;
  }

  // camera (fixed framing in staged screenshot scenes)
  if (SHOT) return;
  const tx = clamp(p.x - VW / 2, 0, Math.max(0, WORLD.w - VW));
  const ty = clamp(p.y - VH / 2, 0, Math.max(0, WORLD.h - VH));
  S.cam.x = lerp(S.cam.x, tx, 1 - Math.pow(0.001, dt));
  S.cam.y = lerp(S.cam.y, ty, 1 - Math.pow(0.001, dt));
}
function rollWeather() {
  const b = biomeAt(S.player.x, S.player.y);
  const table = {
    snow: ['snow', 'snow', 'clear', 'fog'], desert: ['clear', 'clear', 'sand'],
    swamp: ['fog', 'rain', 'clear'], volcanic: ['embers', 'clear', 'embers'],
    coast: ['clear', 'rain', 'clear'], forest: ['rain', 'clear', 'fog', 'clear'],
  }[b] || ['clear', 'clear', 'rain'];
  const next = table[Math.floor(Math.random() * table.length)];
  if (next !== S.weather) {
    S.weather = next;
    toast(`Weather: ${WEATHER_NAMES[next]}`, next === 'rain' ? '🌧️' : next === 'snow' ? '❄️' : next === 'sand' ? '🏜️' : next === 'fog' ? '🌫️' : next === 'embers' ? '🔥' : '☀️');
  }
}

// ---------------------------------------------------------------- drawing
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function panel(x, y, w, h, fill = 'rgba(22,24,40,0.92)') {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(x + 4, y + 6, w, h, 16); ctx.fill();
  ctx.fillStyle = fill; rr(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.55)'; ctx.lineWidth = 2; rr(x, y, w, h, 16); ctx.stroke();
}
function button(x, y, w, h, label, fn, opts = {}) {
  const hover = S.mouse.x >= x && S.mouse.x <= x + w && S.mouse.y >= y && S.mouse.y <= y + h;
  ctx.fillStyle = opts.primary ? (hover ? '#e8a83c' : '#d8942c') : (hover ? 'rgba(90,96,140,0.95)' : 'rgba(52,56,88,0.92)');
  rr(x, y, w, h, 11); ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffe9a8' : 'rgba(242,193,78,0.6)'; ctx.lineWidth = 1.6;
  rr(x, y, w, h, 11); ctx.stroke();
  ctx.fillStyle = opts.primary ? '#2c1e08' : '#f4ecd8';
  ctx.font = `${opts.bold ? '700 ' : '600 '}${opts.size || 16}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  S.buttons.push({ x, y, w, h, fn });
}
function bar(x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(10,12,24,0.72)'; rr(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) { rr(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4, (h - 4) / 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; rr(x, y, w, h, h / 2); ctx.stroke();
  if (label) {
    ctx.fillStyle = '#fff'; ctx.font = '700 11.5px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 4);
  }
}

function drawEnemy(e, cam) {
  const x = e.x - cam.x, y = e.y - cam.y;
  const bob = Math.abs(Math.sin(e.walk)) * 4;
  const hurt = e.hurtT > 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 4, e.r * 0.95, e.r * 0.36, 0, 0, 6.283); ctx.fill();
  const body = hurt ? '#f4f4f4' : e.color, dark = hurt ? '#ccc' : e.dark;
  const fx = Math.cos(e.dir), fy = Math.sin(e.dir);
  ctx.save(); ctx.translate(x, y - bob);
  if (e.kind === 'wolf') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, -18, 30, 17, fx * 0.14, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(fx * 26, -30, 14, 0, 6.283); ctx.fill();
    ctx.fillStyle = dark;
    for (const s of [-1, 1]) { ctx.beginPath();
      ctx.moveTo(fx * 26 + s * 9 - 5, -40); ctx.lineTo(fx * 26 + s * 11, -54); ctx.lineTo(fx * 26 + s * 9 + 6, -40); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(fx * 40, -25, 10, 6.5, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#20303c';
    ctx.beginPath(); ctx.arc(fx * 48, -26, 3.4, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#e04a4a';
    ctx.beginPath(); ctx.arc(fx * 28 - 5, -33, 2.6, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(fx * 28 + 6, -33, 2.6, 0, 6.283); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (const [lx, ph] of [[-18, 0], [16, 3.1]]) {
      ctx.beginPath(); ctx.moveTo(lx, -10); ctx.lineTo(lx + Math.sin(e.walk + ph) * 8, 2); ctx.stroke();
    }
    ctx.strokeStyle = body; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-fx * 28, -24);
    ctx.quadraticCurveTo(-fx * 44, -34, -fx * 40, -14 + Math.sin(S.t * 5) * 5); ctx.stroke();
  } else if (e.kind === 'scorpion') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, -14, 27, 16, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = dark;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * 13, -16, 4, 13, 0, 0, 6.283); ctx.fill(); }
    ctx.strokeStyle = body; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-fx * 20, -20);
    ctx.quadraticCurveTo(-fx * 42, -46, -fx * 26, -62); ctx.stroke();
    ctx.fillStyle = '#c44a2c';
    ctx.beginPath(); ctx.arc(-fx * 24, -64, 7, 0, 6.283); ctx.fill();
    for (const s of [-1, 1]) {
      ctx.strokeStyle = body; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(fx * 20, -16); ctx.lineTo(fx * 38, -22 + s * 12); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(fx * 42, -22 + s * 14, 9, 0, 6.283); ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(fx * 47, -22 + s * 14, 5.5, 0, 6.283); ctx.fill();
    }
    ctx.strokeStyle = dark; ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(-12 + i * 12, -6);
      ctx.lineTo(-20 + i * 14 + Math.sin(e.walk + i) * 4, 4 + s * 2); ctx.stroke();
    }
    ctx.fillStyle = '#2c1c08';
    ctx.beginPath(); ctx.arc(fx * 22 - 5, -24, 2.8, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(fx * 22 + 6, -24, 2.8, 0, 6.283); ctx.fill();
  } else if (e.kind === 'crab') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, -18, 32, 21, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(0, -26, 24, 13, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-18 + i * 9, -30 - (i % 2) * 5, 3, 0, 6.283); ctx.fill(); }
    for (const s of [-1, 1]) {
      ctx.strokeStyle = body; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s * 26, -18); ctx.lineTo(s * 44, -30); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(s * 50, -34, 13, 0, 6.283); ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(s * 55, -38, 8, 0, 6.283); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 5;
      for (let i = 0; i < 3; i++) { ctx.beginPath();
        ctx.moveTo(s * (16 + i * 7), -6); ctx.lineTo(s * (30 + i * 9), 3); ctx.stroke(); }
      // eye stalks
      ctx.strokeStyle = dark; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(s * 8, -34); ctx.lineTo(s * 11, -48); ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(s * 11, -50, 4.4, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#241a30';
      ctx.beginPath(); ctx.arc(s * 11 + fx * 2, -50, 2, 0, 6.283); ctx.fill();
    }
  } else if (e.kind === 'lurker') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, -20, 26, 24, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = dark;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 20, -20 + Math.sin(a) * 17, 7, 0, 6.283); ctx.fill(); }
    ctx.fillStyle = '#b8e8a8';
    for (let i = 0; i < 7; i++) { ctx.beginPath();
      ctx.arc((hash(e.x, i) - 0.5) * 38, -34 + hash(i, e.y) * 26, 3.4, 0, 6.283); ctx.fill(); }
    ctx.fillStyle = '#e8f4c8';
    ctx.beginPath(); ctx.arc(-8 + fx * 4, -30, 5.5, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(8 + fx * 4, -30, 5.5, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#1c2c1c';
    ctx.beginPath(); ctx.arc(-8 + fx * 6, -30, 2.6, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(8 + fx * 6, -30, 2.6, 0, 6.283); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(fx * 4, -16, 9, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.fillStyle = '#fff';
    for (const tx of [-6, 0, 6]) { ctx.beginPath();
      ctx.moveTo(tx + fx * 4 - 2.4, -13); ctx.lineTo(tx + fx * 4 + 2.4, -13); ctx.lineTo(tx + fx * 4, -6); ctx.fill(); }
    ctx.strokeStyle = body; ctx.lineWidth = 8; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 22, -18);
      ctx.lineTo(s * 34, -4 + Math.sin(e.walk + s) * 5); ctx.stroke(); }
  } else {
    // sprite / imp / warden: floating elemental spirits with wings & horns
    const warden = e.kind === 'warden';
    const fl = Math.sin(S.t * 3.2 + e.x) * 5;
    ctx.translate(0, fl - (warden ? 8 : 16));
    const R = warden ? 34 : 21;
    // wings
    ctx.fillStyle = dark;
    for (const s of [-1, 1]) {
      const flap = Math.sin(S.t * 11 + e.y) * 0.35;
      ctx.save(); ctx.translate(s * R * 0.7, -R * 0.5); ctx.rotate(s * (0.5 + flap));
      ctx.beginPath(); ctx.ellipse(s * R * 0.75, 0, R * 0.85, R * 0.34, s * -0.5, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    const g = ctx.createRadialGradient(-R * 0.3, -R * 0.9, 3, 0, -R * 0.5, R * 1.5);
    g.addColorStop(0, hurt ? '#fff' : '#ffe0b8'); g.addColorStop(0.45, body); g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, -R * 0.55, R, 0, 6.283); ctx.fill();
    // flame / leaf crest
    ctx.fillStyle = e.kind === 'sprite' ? '#2e7a3e' : '#ffb04a';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * R * 0.42 - R * 0.2, -R * 1.32);
      ctx.quadraticCurveTo(i * R * 0.42 + Math.sin(S.t * 6 + i * 2) * 4, -R * 1.95, i * R * 0.42 + R * 0.2, -R * 1.32);
      ctx.fill();
    }
    if (warden) { // horns + crown of cinders
      ctx.strokeStyle = '#2c1410'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 24, -52);
        ctx.quadraticCurveTo(s * 48, -72, s * 42, -96); ctx.stroke(); }
    }
    // eyes & grin
    ctx.fillStyle = '#fff8e0';
    ctx.beginPath(); ctx.arc(-R * 0.34 + fx * 4, -R * 0.68, R * 0.17, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(R * 0.34 + fx * 4, -R * 0.68, R * 0.17, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#2c1410';
    ctx.beginPath(); ctx.arc(-R * 0.34 + fx * 6, -R * 0.68, R * 0.085, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(R * 0.34 + fx * 6, -R * 0.68, R * 0.085, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#5c1e10'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(fx * 4, -R * 0.42, R * 0.34, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    ctx.fillStyle = '#fff';
    for (const tx of [-0.18, 0.18]) { ctx.beginPath();
      ctx.moveTo(tx * R - 3 + fx * 4, -R * 0.34); ctx.lineTo(tx * R + 3 + fx * 4, -R * 0.34);
      ctx.lineTo(tx * R + fx * 4, -R * 0.16); ctx.fill(); }
    if (warden) {
      ctx.fillStyle = 'rgba(255,140,60,0.5)';
      ctx.beginPath(); ctx.arc(0, -R * 0.55, R * 1.35 + Math.sin(S.t * 4) * 5, 0, 6.283); ctx.fill();
    }
  }
  ctx.restore();
  // name + hp when damaged or boss
  if (e.hp < e.maxhp || e.boss) {
    ctx.font = `700 ${e.boss ? 15 : 12}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,12,24,0.66)';
    const label = e.boss ? `🔥 ${e.name}` : e.name;
    const tw = ctx.measureText(label).width + 14;
    rr(x - tw / 2, y - e.r - 58, tw, 19, 7); ctx.fill();
    ctx.fillStyle = e.boss ? '#ffb04a' : '#f4ecd8';
    ctx.fillText(label, x, y - e.r - 44);
    bar(x - 34, y - e.r - 36, 68, 8, e.hp / e.maxhp, e.boss ? '#e04a1e' : '#e05a5a');
  }
}

function drawVehicle(v, cam, withRider) {
  const x = v.x - cam.x, y = v.y - cam.y;
  const fx = Math.cos(v.dir), fy = Math.sin(v.dir);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 6, 42, 13, 0, 0, 6.283); ctx.fill();
  if (v.kind === 'horse') {
    const gallop = withRider && S.player.moving ? Math.sin(S.player.walk * 1.6) : 0;
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (const [lx, ph] of [[-24, 0], [-14, 3.1], [18, 3.1], [28, 0]]) {
      ctx.beginPath(); ctx.moveTo(x + lx, y - 20);
      ctx.lineTo(x + lx + Math.sin(S.player.walk * 1.6 + ph) * (withRider ? 11 : 0), y + 2); ctx.stroke();
    }
    ctx.fillStyle = '#96683c';
    ctx.beginPath(); ctx.ellipse(x, y - 32, 40, 21, fx * 0.1, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#a87644';
    ctx.beginPath(); ctx.ellipse(x - 6, y - 40, 26, 13, -0.15, 0, 6.283); ctx.fill();
    // neck & head
    ctx.strokeStyle = '#96683c'; ctx.lineWidth = 17;
    ctx.beginPath(); ctx.moveTo(x + fx * 30, y - 42); ctx.lineTo(x + fx * 52, y - 66); ctx.stroke();
    ctx.fillStyle = '#a87644';
    ctx.beginPath(); ctx.ellipse(x + fx * 62, y - 66, 17, 10.5, fx * 0.45, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#5c3c20';
    for (const s of [-1, 1]) { ctx.beginPath();
      ctx.moveTo(x + fx * 48 + s * 6, y - 76); ctx.lineTo(x + fx * 46 + s * 8, y - 90);
      ctx.lineTo(x + fx * 56 + s * 6, y - 78); ctx.fill(); }
    ctx.fillStyle = '#2c1c10';
    ctx.beginPath(); ctx.arc(x + fx * 58, y - 70, 2.8, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(x + fx * 74, y - 60, 2.4, 0, 6.283); ctx.fill();
    // mane & tail
    ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(x + fx * 44, y - 78);
    ctx.quadraticCurveTo(x + fx * 26, y - 62, x + fx * 22, y - 38); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - fx * 38, y - 40);
    ctx.quadraticCurveTo(x - fx * 54, y - 22 + gallop * 4, x - fx * 48, y - 2); ctx.stroke();
    // saddle
    ctx.fillStyle = '#b84a3c'; rr(x - 17, y - 56, 34, 15, 6); ctx.fill();
    ctx.fillStyle = '#f2c14e'; rr(x - 17, y - 44, 34, 4, 2); ctx.fill();
  } else if (v.kind === 'boat') {
    const bobY = Math.sin(S.t * 1.7 + v.x) * 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) { ctx.beginPath();
      ctx.ellipse(x, y + 12, 52 + i * 17 + Math.sin(S.t * 2 + i) * 4, 13 + i * 5, 0, 0, 6.283); ctx.stroke(); }
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath();
    ctx.moveTo(x - 58, y - 8 + bobY); ctx.quadraticCurveTo(x, y + 26 + bobY, x + 58, y - 8 + bobY);
    ctx.lineTo(x + 44, y - 20 + bobY); ctx.lineTo(x - 44, y - 20 + bobY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a87644'; ctx.fillRect(x - 46, y - 24 + bobY, 92, 8);
    ctx.strokeStyle = 'rgba(70,44,24,0.6)'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) { ctx.beginPath();
      ctx.moveTo(x - 40 + i * 20, y - 14 + bobY); ctx.lineTo(x - 34 + i * 19, y + 8 + bobY); ctx.stroke(); }
    // mast & sail
    ctx.strokeStyle = '#6a4a2c'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y - 20 + bobY); ctx.lineTo(x, y - 118 + bobY); ctx.stroke();
    const billow = Math.sin(S.t * 1.9) * 7;
    ctx.fillStyle = '#f8f2dc';
    ctx.beginPath(); ctx.moveTo(x + 3, y - 114 + bobY);
    ctx.quadraticCurveTo(x + 52 + billow, y - 78 + bobY, x + 3, y - 34 + bobY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c44a4a';
    ctx.beginPath(); ctx.moveTo(x + 3, y - 114 + bobY);
    ctx.quadraticCurveTo(x + 30 + billow * 0.6, y - 96 + bobY, x + 3, y - 76 + bobY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath(); ctx.moveTo(x - 3, y - 104 + bobY);
    ctx.quadraticCurveTo(x - 38 - billow, y - 74 + bobY, x - 3, y - 38 + bobY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.moveTo(x, y - 118 + bobY); ctx.lineTo(x + 22, y - 111 + bobY);
    ctx.lineTo(x, y - 104 + bobY); ctx.fill();
    // lantern
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(x - 48, y - 34 + bobY, 5, 0, 6.283); ctx.fill();
  } else {
    // steam cart
    const chug = withRider && S.player.moving ? Math.sin(S.t * 17) * 1.6 : 0;
    ctx.fillStyle = '#5c6672';
    ctx.beginPath(); ctx.ellipse(x - 4, y - 34 + chug, 44, 24, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#78828e';
    ctx.beginPath(); ctx.ellipse(x - 14, y - 44 + chug, 28, 14, -0.2, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#c44a3c'; rr(x - 52, y - 30 + chug, 20, 30, 6); ctx.fill();
    ctx.fillStyle = '#3c4148'; ctx.fillRect(x + 22, y - 78 + chug, 13, 34);
    ctx.fillStyle = '#2c3038'; ctx.fillRect(x + 18, y - 84 + chug, 21, 9);
    if (withRider && S.player.moving && Math.random() < 0.5) {
      S.particles.push({ x: v.x + 28, y: v.y - 88, vx: -30 - Math.random() * 30, vy: -66 - Math.random() * 30,
        t: 0, life: 1.15, color: 'rgba(240,240,245,0.75)', size: 7 + Math.random() * 6, grav: -46 });
    }
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(x + 40, y - 36 + chug, 8, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#8a6a3c'; ctx.beginPath(); ctx.arc(x + 40, y - 36 + chug, 4.4, 0, 6.283); ctx.fill();
    // cab + wheels
    ctx.fillStyle = '#7a4a2c'; rr(x - 30, y - 66 + chug, 34, 34, 6); ctx.fill();
    ctx.fillStyle = '#b8d4e4'; rr(x - 24, y - 60 + chug, 22, 18, 4); ctx.fill();
    ctx.fillStyle = '#a84a3c';
    ctx.beginPath(); ctx.moveTo(x - 38, y - 64 + chug); ctx.lineTo(x - 13, y - 84 + chug);
    ctx.lineTo(x + 12, y - 64 + chug); ctx.fill();
    for (const [wx, wr] of [[-30, 17], [30, 13]]) {
      ctx.fillStyle = '#2c2422';
      ctx.beginPath(); ctx.arc(x + wx, y - 6, wr, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#c9a63c'; ctx.lineWidth = 3.4;
      const rot = withRider ? S.player.walk * 1.4 : 0.6;
      for (let i = 0; i < 3; i++) { const a = rot + (i / 3) * Math.PI;
        ctx.beginPath(); ctx.moveTo(x + wx - Math.cos(a) * (wr - 3), y - 6 - Math.sin(a) * (wr - 3));
        ctx.lineTo(x + wx + Math.cos(a) * (wr - 3), y - 6 + Math.sin(a) * (wr - 3)); ctx.stroke(); }
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath(); ctx.arc(x + wx, y - 6, 4, 0, 6.283); ctx.fill();
    }
  }
  if (!withRider) {
    ctx.font = '600 12.5px Georgia, serif'; ctx.textAlign = 'center';
    const label = `${v.name} · E to ride`;
    const tw = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(24,20,36,0.7)'; rr(x - tw / 2, y + 16, tw, 20, 7); ctx.fill();
    ctx.fillStyle = '#f4e8cc'; ctx.fillText(label, x, y + 30);
  }
}

function drawWorld() {
  const cam = { x: S.cam.x + (S.shake ? (Math.random() - 0.5) * S.shake : 0),
                y: S.cam.y + (S.shake ? (Math.random() - 0.5) * S.shake : 0) };
  const night = nightFactor();
  drawTerrain(ctx, cam, VW, VH, S.t);

  // objective marker beam + route dots
  const obj = S.mode === 'play' ? objectivePos() : null;
  if (obj && !S.panel) {
    const p = S.player;
    ctx.strokeStyle = 'rgba(255,217,138,0.75)'; ctx.lineWidth = 3.4;
    ctx.setLineDash([4, 15]); ctx.lineDashOffset = -S.t * 46;
    ctx.beginPath(); ctx.moveTo(p.x - cam.x, p.y - cam.y - 6);
    ctx.lineTo(obj.x - cam.x, obj.y - cam.y - 6); ctx.stroke();
    ctx.setLineDash([]);
    const ox = obj.x - cam.x, oy = obj.y - cam.y;
    if (ox > -80 && ox < VW + 80 && oy > -80 && oy < VH + 80) {
      const g = ctx.createLinearGradient(ox, oy - 210, ox, oy);
      g.addColorStop(0, 'rgba(255,217,138,0)'); g.addColorStop(1, 'rgba(255,217,138,0.55)');
      ctx.fillStyle = g; ctx.fillRect(ox - 13, oy - 210, 26, 210);
      ctx.fillStyle = '#ffd98a';
      ctx.save(); ctx.translate(ox, oy - 66 + Math.sin(S.t * 2.6) * 7); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-10, -10, 20, 20); ctx.restore();
      ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#2c1e08'; ctx.fillText('!', ox, oy - 59 + Math.sin(S.t * 2.6) * 7);
    } else {
      // edge arrow toward objective
      const a = Math.atan2(obj.y - p.y, obj.x - p.x);
      const ex = clamp(VW / 2 + Math.cos(a) * (VW / 2 - 66), 52, VW - 52);
      const ey = clamp(VH / 2 + Math.sin(a) * (VH / 2 - 66), 92, VH - 120);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
      ctx.fillStyle = 'rgba(24,20,36,0.78)';
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-7, -9); ctx.lineTo(-3, 0); ctx.lineTo(-7, 9); ctx.fill();
      ctx.restore();
      ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(`${Math.round(dist(p.x, p.y, obj.x, obj.y) / 10)}m`, ex, ey + 40);
    }
  }

  // collectibles
  for (const sh of SHARDS) {
    if (sh.taken) continue;
    const x = sh.x - cam.x, y = sh.y - cam.y;
    if (x < -70 || x > VW + 70 || y < -70 || y > VH + 70) continue;
    const bobY = Math.sin(S.t * 2.2 + sh.x) * 5;
    const g = ctx.createRadialGradient(x, y - 20 + bobY, 2, x, y - 20 + bobY, 46);
    g.addColorStop(0, 'rgba(255,233,168,0.8)'); g.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 20 + bobY, 46, 0, 6.283); ctx.fill();
    ctx.save(); ctx.translate(x, y - 20 + bobY); ctx.rotate(S.t * 1.3 + sh.x);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, r = i % 2 ? 7 : 16;
      i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2a83c'; ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  for (const pk of PICKUPS) {
    if (pk.taken) continue;
    const x = pk.x - cam.x, y = pk.y - cam.y;
    if (x < -60 || x > VW + 60 || y < -60 || y > VH + 60) continue;
    const bobY = Math.sin(S.t * 2 + pk.x * 0.1) * 3;
    if (pk.item === 'iron') {
      ctx.fillStyle = '#7a828c';
      ctx.beginPath(); ctx.moveTo(x - 17, y + 3); ctx.lineTo(x - 8, y - 17); ctx.lineTo(x + 9, y - 21);
      ctx.lineTo(x + 18, y - 5); ctx.lineTo(x + 13, y + 3); ctx.fill();
      ctx.fillStyle = '#d8b26a';
      for (const [ox, oy] of [[-6, -10], [5, -14], [9, -5]]) {
        ctx.beginPath(); ctx.arc(x + ox, y + oy, 3.4, 0, 6.283); ctx.fill(); }
    } else if (pk.item === 'glowcap') {
      ctx.fillStyle = '#e8e2d0'; ctx.fillRect(x - 3.4, y - 13 + bobY * 0.4, 7, 14);
      ctx.fillStyle = '#5cc4b8';
      ctx.beginPath(); ctx.arc(x, y - 13 + bobY * 0.4, 14, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + (i - 1) * 7.4, y - 19 + bobY * 0.4, 2.4, 0, 6.283); ctx.fill(); }
      if (night > 0.15) { const g = ctx.createRadialGradient(x, y - 16, 2, x, y - 16, 40);
        g.addColorStop(0, `rgba(90,220,200,${0.45 * night})`); g.addColorStop(1, 'rgba(90,220,200,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 16, 40, 0, 6.283); ctx.fill(); }
    } else {
      ctx.strokeStyle = '#4d9a5e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x, y + 3);
        ctx.quadraticCurveTo(x + i * 6, y - 14, x + i * 9, y - 24 + Math.abs(i) * 3 + bobY * 0.4); ctx.stroke(); }
      ctx.fillStyle = '#c9e8ff';
      for (let i = -2; i <= 2; i++) { ctx.beginPath();
        ctx.arc(x + i * 9, y - 26 + Math.abs(i) * 3 + bobY * 0.4, 3.6, 0, 6.283); ctx.fill(); }
      if (night > 0.15) { const g = ctx.createRadialGradient(x, y - 18, 2, x, y - 18, 38);
        g.addColorStop(0, `rgba(170,215,255,${0.45 * night})`); g.addColorStop(1, 'rgba(170,215,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 18, 38, 0, 6.283); ctx.fill(); }
    }
  }

  // y-sorted entities
  const drawList = [];
  for (const p of PROPS) {
    if (p.x > cam.x - 90 && p.x < cam.x + VW + 90 && p.y > cam.y - 90 && p.y < cam.y + VH + 130)
      drawList.push({ y: p.y, fn: () => drawProp(ctx, p, cam, S.t, night) });
  }
  for (const b of BUILDINGS) {
    if (b[0] > cam.x - 220 && b[0] < cam.x + VW + 220 && b[1] > cam.y - 220 && b[1] < cam.y + VH + 220)
      drawList.push({ y: b[1] + b[3] / 2, fn: () => drawBuilding(ctx, b, cam, night) });
  }
  for (const lm of LANDMARKS) {
    if (lm.x > cam.x - 560 && lm.x < cam.x + VW + 560 && lm.y > cam.y - 560 && lm.y < cam.y + VH + 300)
      drawList.push({ y: lm.y + 10, fn: () => drawLandmark(ctx, lm, cam, S.t, night) });
  }
  for (const v of S.vehicles) {
    if (!v.rider) drawList.push({ y: v.y + 6, fn: () => drawVehicle(v, cam, false) });
  }
  for (const n of S.npcs) {
    drawList.push({ y: n.y, fn: () => {
      drawPerson(ctx, n.x - cam.x, n.y - cam.y, {
        color: n.color, hair: n.hair, dir: n.dir, walk: n.walk, idle: S.t * 2 + n.x,
        longHair: ['mira', 'wren', 'ysolde', 'zara', 'sella', 'luma'].includes(n.id),
        hat: n.id === 'fenwick' ? '#3c6a44' : n.id === 'vess' ? '#4a5c3c' : null,
      });
      // name + quest marker
      const x = n.x - cam.x, y = n.y - cam.y;
      ctx.font = '600 13px Georgia, serif'; ctx.textAlign = 'center';
      const label = `${n.name}`;
      const tw = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(24,20,36,0.66)'; rr(x - tw / 2, y + 8, tw, 19, 7); ctx.fill();
      ctx.fillStyle = '#f4e8cc'; ctx.fillText(label, x, y + 22);
      const offer = QUESTS.find((q) => q.giver === n.id && S.quests[q.id].state === 'available' && mainUnlocked(q));
      const handin = QUESTS.find((q) => S.quests[q.id].state === 'active' && stageOf(q).type === 'talk' && stageOf(q).npc === n.id);
      if (offer || handin) {
        const bobY = Math.sin(S.t * 3) * 4;
        ctx.fillStyle = handin ? '#8fe8a8' : '#ffd98a';
        ctx.beginPath(); ctx.arc(x, y - 92 + bobY, 13, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(60,42,10,0.8)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#2c1e08'; ctx.font = '800 17px Georgia, serif';
        ctx.fillText(handin ? '✓' : '!', x, y - 86 + bobY);
      }
    } });
  }
  for (const e of S.enemies) {
    if (!e.dead && e.x > cam.x - 140 && e.x < cam.x + VW + 140 && e.y > cam.y - 160 && e.y < cam.y + VH + 160)
      drawList.push({ y: e.y, fn: () => drawEnemy(e, cam) });
  }
  const p = S.player;
  drawList.push({ y: p.y + 2, fn: () => {
    const x = p.x - cam.x, y = p.y - cam.y;
    if (p.vehicle) {
      drawVehicle(p.vehicle, cam, true);
      const seatY = p.vehicle.kind === 'horse' ? -58 : p.vehicle.kind === 'boat' ? -34 : -52;
      const seatX = p.vehicle.kind === 'cart' ? -14 : 0;
      drawPerson(ctx, x + seatX, y + seatY + 30, {
        color: '#2c7a8a', hair: '#3a2418', dir: p.dir, walk: 0, idle: S.t * 2.4,
        longHair: true, sword: true, shield: true,
        swordAngle: S.swingT > 0 ? p.dir - 1.4 + (0.22 - S.swingT) / 0.22 * 2.8 : 0.7,
        hurt: S.hurtT > 0.4,
      });
    } else {
      const inWater = waterAt(p.x, p.y);
      if (inWater) {
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2.4;
        for (let i = 0; i < 2; i++) { ctx.beginPath();
          ctx.ellipse(x, y + 2, 26 + i * 13 + Math.sin(S.t * 3 + i) * 3, 9 + i * 4, 0, 0, 6.283); ctx.stroke(); }
      }
      if (S.swingT > 0) { // sword arc swoosh
        const prog = (0.22 - S.swingT) / 0.22;
        ctx.strokeStyle = `rgba(220,240,255,${0.75 * (1 - prog)})`;
        ctx.lineWidth = 15; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(x, y - 30, 82, p.dir - 1.35 + prog * 1.1, p.dir - 0.25 + prog * 1.7);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - prog)})`; ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(x, y - 30, 88, p.dir - 1.2 + prog * 1.1, p.dir - 0.1 + prog * 1.7);
        ctx.stroke();
      }
      if (S.dodgeT > 0) {
        ctx.fillStyle = 'rgba(160,220,255,0.35)';
        ctx.beginPath(); ctx.ellipse(x - Math.cos(p.dir) * 26, y - 26, 17, 27, 0, 0, 6.283); ctx.fill();
      }
      drawPerson(ctx, x, y, {
        color: '#2c7a8a', hair: '#3a2418', dir: p.dir,
        walk: p.moving ? p.walk : 0, idle: S.t * 2.4, longHair: true,
        sword: true, shield: true,
        swordAngle: S.swingT > 0 ? p.dir - 1.4 + (0.22 - S.swingT) / 0.22 * 2.8 : 0.7,
        hurt: S.hurtT > 0.4,
      });
      // hero nameplate
      ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'center';
      const label = `✦ You · Lv ${p.level}`;
      const tw = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(18,40,52,0.72)'; rr(x - tw / 2, y + 10, tw, 19, 7); ctx.fill();
      ctx.fillStyle = '#bfeef8'; ctx.fillText(label, x, y + 24);
    }
  } });
  drawList.sort((a, b) => a.y - b.y);
  for (const d of drawList) d.fn();

  // particles & floaters
  for (const pt of S.particles) {
    ctx.globalAlpha = clamp(1 - pt.t / pt.life, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const f of S.floaters) {
    ctx.globalAlpha = clamp(1.4 - f.t, 0, 1);
    ctx.fillStyle = 'rgba(10,12,24,0.75)';
    ctx.fillText(f.text, f.x - cam.x + 1.5, f.y - cam.y + 1.5);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;

  drawAtmosphere(night);
}

function drawAtmosphere(night) {
  // golden-hour / night tint
  const h = S.hour;
  let tint = null;
  if (h > 16.8 && h < 20.2) tint = `rgba(255,140,60,${0.16 * Math.sin((h - 16.8) / 3.4 * Math.PI)})`;
  else if (h > 5.2 && h < 8.4) tint = `rgba(255,170,110,${0.13 * Math.sin((h - 5.2) / 3.2 * Math.PI)})`;
  if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, VW, VH); }
  if (night > 0.02) {
    ctx.fillStyle = `rgba(14,18,52,${0.44 * night})`;
    ctx.fillRect(0, 0, VW, VH);
    // stars
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 130; i++) {
      const sx = hash(i, 7) * VW, sy = hash(3, i) * VH * 0.75;
      ctx.globalAlpha = night * (0.35 + 0.65 * Math.abs(Math.sin(S.t * 1.4 + i * 2.1)));
      ctx.beginPath(); ctx.arc(sx, sy, hash(i, 11) * 1.7 + 0.6, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // moon
    const mx = VW - 150, my = 96;
    const g = ctx.createRadialGradient(mx, my, 8, mx, my, 90);
    g.addColorStop(0, `rgba(240,244,255,${0.5 * night})`); g.addColorStop(1, 'rgba(240,244,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 90, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(244,247,255,${night})`;
    ctx.beginPath(); ctx.arc(mx, my, 27, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(200,210,232,${night})`;
    for (const [ox, oy, r] of [[-8, -6, 6], [9, 8, 4.6], [4, -13, 3.6]]) {
      ctx.beginPath(); ctx.arc(mx + ox, my + oy, r, 0, 6.283); ctx.fill();
    }
    // aurora over Frostmere
    if (S.regionId === 'frostmere' && night > 0.4) {
      for (let band = 0; band < 3; band++) {
        ctx.strokeStyle = `rgba(${90 + band * 40},255,${190 - band * 30},${0.20 * night})`;
        ctx.lineWidth = 26 - band * 6;
        ctx.beginPath();
        for (let x = -40; x <= VW + 40; x += 40) {
          const y = 74 + band * 34 + Math.sin(x * 0.006 + S.t * 0.5 + band * 1.7) * 30;
          x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    // fireflies
    if (S.regionId === 'weald' || S.regionId === 'mirefen' || S.regionId === 'emberfall') {
      ctx.fillStyle = '#ffe9a8';
      for (let i = 0; i < 36; i++) {
        const fx = (hash(i, 21) * VW + Math.sin(S.t * 0.6 + i * 2.7) * 46 + VW) % VW;
        const fy = (hash(23, i) * VH + Math.cos(S.t * 0.8 + i * 1.9) * 34 + VH) % VH;
        ctx.globalAlpha = night * Math.max(0, Math.sin(S.t * 2 + i * 2.4)) * 0.9;
        ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  // weather
  const w = S.weather;
  if (w === 'rain') {
    ctx.fillStyle = 'rgba(60,80,120,0.16)'; ctx.fillRect(0, 0, VW, VH);
    ctx.strokeStyle = 'rgba(190,220,255,0.55)'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const x = (hash(i, 31) * (VW + 200) + S.t * 190) % (VW + 200) - 100;
      const y = (hash(37, i) * VH + S.t * 720) % VH;
      ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 19);
    }
    ctx.stroke();
  } else if (w === 'snow') {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 170; i++) {
      const x = (hash(i, 41) * VW + Math.sin(S.t * 1.2 + i) * 30 + S.t * 26) % VW;
      const y = (hash(43, i) * VH + S.t * (52 + hash(i, 2) * 60)) % VH;
      ctx.globalAlpha = 0.55 + hash(i, 5) * 0.45;
      ctx.beginPath(); ctx.arc(x, y, 1.6 + hash(i, 6) * 2.6, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (w === 'sand') {
    ctx.fillStyle = 'rgba(216,178,106,0.20)'; ctx.fillRect(0, 0, VW, VH);
    ctx.strokeStyle = 'rgba(232,200,140,0.5)'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = (hash(i, 51) * (VW + 300) + S.t * 560) % (VW + 300) - 150;
      const y = (hash(53, i) * VH + Math.sin(S.t * 3 + i) * 14 + VH) % VH;
      ctx.moveTo(x, y); ctx.lineTo(x + 44, y + 5);
    }
    ctx.stroke();
  } else if (w === 'fog') {
    for (let i = 0; i < 7; i++) {
      const fx = ((hash(i, 61) * (VW + 700) + S.t * 34) % (VW + 700)) - 350;
      const fy = hash(67, i) * VH;
      const g = ctx.createRadialGradient(fx, fy, 20, fx, fy, 330);
      g.addColorStop(0, 'rgba(225,235,230,0.30)'); g.addColorStop(1, 'rgba(225,235,230,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, 330, 0, 6.283); ctx.fill();
    }
  } else if (w === 'embers') {
    for (let i = 0; i < 80; i++) {
      const x = (hash(i, 71) * VW + Math.sin(S.t * 1.6 + i * 2.2) * 38 + VW) % VW;
      const y = VH - ((hash(73, i) * VH + S.t * (36 + hash(i, 3) * 54)) % VH);
      ctx.fillStyle = `rgba(255,${130 + Math.floor(hash(i, 9) * 80)},50,${0.5 + hash(i, 4) * 0.5})`;
      ctx.beginPath(); ctx.arc(x, y, 1.8 + hash(i, 8) * 2.2, 0, 6.283); ctx.fill();
    }
  }
  // soft vignette
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.46, VW / 2, VH / 2, Math.max(VW, VH) * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,8,20,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  if (S.hurtT > 0.25) {
    ctx.fillStyle = `rgba(200,40,40,${(S.hurtT - 0.25) * 0.34})`;
    ctx.fillRect(0, 0, VW, VH);
  }
}

// ---------------------------------------------------------------- HUD
function drawMinimap() {
  const R = 92, cx = VW - R - 20, cy = VH - R - 20;
  const p = S.player, scale = R / 1550;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
  ctx.fillStyle = '#24304a'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  // region blobs
  for (const r of REGIONS) {
    ctx.fillStyle = r.ground;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(cx + (r.x - p.x) * scale, cy + (r.y - p.y) * scale, r.r * scale, 0, 6.283);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // sea + lake
  ctx.fillStyle = '#2e7fa8';
  ctx.beginPath(); ctx.ellipse(cx + (4780 - p.x) * scale, cy + (3000 - p.y) * scale, 900 * scale, 1300 * scale, 0, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + (1980 - p.x) * scale, cy + (2620 - p.y) * scale, 330 * scale, 0, 6.283); ctx.fill();
  const dot = (x, y, color, r = 3.4) => {
    const dx = cx + (x - p.x) * scale, dy = cy + (y - p.y) * scale;
    if (dist(dx, dy, cx, cy) > R - 5) return;
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(dx, dy, r, 0, 6.283); ctx.fill();
  };
  for (const lm of LANDMARKS) dot(lm.x, lm.y, '#ffffff', 3.8);
  for (const n of S.npcs) dot(n.x, n.y, '#ffd98a', 3.2);
  for (const e of S.enemies) if (!e.dead) dot(e.x, e.y, e.boss ? '#ff5a2c' : '#e05a5a', e.boss ? 5 : 2.8);
  for (const sh of SHARDS) if (!sh.taken) dot(sh.x, sh.y, '#ffe9a8', 2.4);
  const obj = objectivePos();
  if (obj) {
    const dx = cx + (obj.x - p.x) * scale, dy = cy + (obj.y - p.y) * scale;
    const d = dist(dx, dy, cx, cy);
    const cl = d > R - 13 ? (R - 13) / d : 1;
    const ox = cx + (dx - cx) * cl, oy = cy + (dy - cy) * cl;
    ctx.fillStyle = '#ffd98a';
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(Math.PI / 4); ctx.fillRect(-6, -6, 12, 12); ctx.restore();
    ctx.strokeStyle = '#2c1e08'; ctx.lineWidth = 1.6; ctx.strokeRect(ox - 6, oy - 6, 12, 12);
  }
  // player arrow
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(p.dir);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3.4, 0); ctx.lineTo(-7, 7); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(242,193,78,0.85)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();
  ctx.fillStyle = 'rgba(22,24,40,0.88)';
  rr(cx - 44, cy - R - 15, 88, 22, 8); ctx.fill();
  ctx.fillStyle = '#f4e8cc'; ctx.font = '700 12.5px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('N · M for map', cx, cy - R);
}

function drawHUD() {
  const p = S.player;
  // top-left character card
  panel(16, 14, 316, 104);
  // portrait
  ctx.save();
  ctx.beginPath(); ctx.arc(58, 66, 34, 0, 6.283); ctx.clip();
  const pg = ctx.createLinearGradient(24, 32, 92, 100);
  pg.addColorStop(0, '#7ac4d8'); pg.addColorStop(1, '#2c5a7a');
  ctx.fillStyle = pg; ctx.fillRect(24, 32, 68, 68);
  drawPerson(ctx, 58, 104, { color: '#2c7a8a', hair: '#3a2418', dir: Math.PI / 2, walk: 0, idle: S.t * 2.4, longHair: true, scale: 1.06 });
  ctx.restore();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(58, 66, 34, 0, 6.283); ctx.stroke();
  ctx.fillStyle = '#f2c14e'; rr(38, 92, 40, 19, 8); ctx.fill();
  ctx.fillStyle = '#2c1e08'; ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`Lv ${p.level}`, 58, 105.5);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8f2dc'; ctx.font = '700 18px Georgia, serif';
  ctx.fillText('Wren of the Vale', 104, 42);
  ctx.fillStyle = '#c9c2ae'; ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText(p.vehicle ? `Riding ${p.vehicle.name}` : regionAt(p.x, p.y).name, 104, 60);
  bar(104, 68, 210, 17, p.hp / p.maxhp, '#e05a5a', `${Math.ceil(p.hp)} / ${p.maxhp} HP`);
  bar(104, 89, 210, 11, p.stamina / 100, '#7ac47a');
  const need = 80 + (p.level - 1) * 60;
  bar(104, 103, 210, 9, p.xp / need, '#b48ce0');

  // currencies under card
  panel(16, 126, 316, 40);
  ctx.font = '700 15.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = '#f2c14e'; ctx.fillText(`🪙 ${p.gold}`, 32, 152);
  ctx.fillStyle = '#ffe9a8'; ctx.fillText(`⭐ ${S.stats.shards}/${SHARDS.length}`, 122, 152);
  ctx.fillStyle = '#bfeef8'; ctx.fillText(`🧪 ${p.inv.potion}  (Q)`, 226, 152);

  // top-center clock / weather / region
  const region = regionAt(p.x, p.y);
  panel(VW / 2 - 196, 14, 392, 52);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8f2dc'; ctx.font = '700 19px Georgia, serif';
  const phase = S.hour >= 6 && S.hour < 12 ? '🌅 Morning' : S.hour >= 12 && S.hour < 17.5 ? '☀️ Afternoon'
    : S.hour >= 17.5 && S.hour < 20.5 ? '🌇 Dusk' : '🌙 Night';
  ctx.fillText(`${phase} · ${clockText()}`, VW / 2, 38);
  ctx.fillStyle = '#c9c2ae'; ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`${region.name} · ${WEATHER_NAMES[S.weather]}`, VW / 2, 58);

  // top-right menu buttons
  const menu = [
    ['🗺️ Map', () => { S.panel = S.panel === 'map' ? null : 'map'; }],
    ['📜 Quests', () => { S.panel = S.panel === 'journal' ? null : 'journal'; }],
    ['🎒 Bag', () => { S.panel = S.panel === 'bag' ? null : 'bag'; }],
    [S.muted ? '🔇 Sound' : '🔊 Sound', () => { S.muted = !S.muted; toast(S.muted ? 'Sound off' : 'Sound on', '🔊'); }],
    ['❓ Help', () => { S.panel = S.panel === 'help' ? null : 'help'; }],
  ];
  menu.forEach(([label, fn], i) => button(VW - 118, 14 + i * 46, 102, 38, label, fn, { size: 14.5 }));

  // quest tracker (right, below buttons)
  const q = questById(S.tracked);
  if (q) {
    const st = S.quests[q.id];
    const tx = VW - 332, ty = 252;
    panel(tx, ty, 316, st.state === 'active' ? 108 : 92);
    ctx.textAlign = 'left';
    ctx.fillStyle = q.main ? '#ffb04a' : '#8fe8a8';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText(q.main ? '◆ MAIN STORY' : '◇ SIDE QUEST', tx + 16, ty + 24);
    ctx.fillStyle = '#f8f2dc'; ctx.font = '700 18.5px Georgia, serif';
    ctx.fillText(q.title, tx + 16, ty + 48);
    ctx.fillStyle = '#e8e2d0'; ctx.font = '600 14px system-ui, sans-serif';
    if (st.state === 'active') {
      const stage = stageOf(q);
      const prog = stage.n ? `  (${Math.min(st.count, stage.n)}/${stage.n})` : '';
      wrapText(`▸ ${stage.text}${prog}`, tx + 16, ty + 72, 284, 19, 2);
      const obj = objectivePos();
      if (obj) {
        ctx.fillStyle = '#ffd98a'; ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`◆ ${Math.round(dist(p.x, p.y, obj.x, obj.y) / 10)}m away · follow the gold route`, tx + 16, ty + 98);
      }
    } else if (st.state === 'available') {
      const giver = npcById(q.giver);
      wrapText(`▸ Speak with ${giver.name} (${giver.role.split('·')[0].trim()})`, tx + 16, ty + 72, 284, 19, 2);
    } else {
      ctx.fillText('✓ Complete — the Vale thanks you', tx + 16, ty + 72);
    }
  }

  drawMinimap();

  // bottom-left controls
  panel(16, VH - 92, 348, 76);
  ctx.fillStyle = '#e8e2d0'; ctx.font = '600 13.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('WASD move · Shift sprint · Space dodge · Click/J attack', 30, VH - 62);
  ctx.fillText('F talk · E ride · Q potion · M map · L quests · I bag', 30, VH - 40);
  ctx.fillStyle = '#9a9482'; ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('Autosaves · P save now · H help · N mute', 30, VH - 22);

  // hotbar bottom-center
  const slots = [
    ['🧪', `Potion ×${p.inv.potion}`, 'Q', () => usePotion(false)],
    ['✨', `Elixir ×${p.inv.elixir}`, 'R', () => usePotion(true)],
    ['💨', 'Dodge', 'Space', () => doDodge()],
    ['🐎', p.vehicle ? 'Dismount' : 'Ride', 'E', () => toggleMount()],
    ['🗡️', `Sword +${p.gear.sword}`, '', () => { S.panel = 'bag'; }],
    ['🛡️', `Armor +${p.gear.armor}`, '', () => { S.panel = 'bag'; }],
  ];
  const hw = slots.length * 86 - 8, hx = VW / 2 - hw / 2, hy = VH - 96;
  slots.forEach(([icon, label, key, fn], i) => {
    const x = hx + i * 86;
    panel(x, hy, 78, 80, 'rgba(22,24,40,0.88)');
    ctx.font = '30px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(icon, x + 39, hy + 40);
    ctx.fillStyle = '#f4ecd8'; ctx.font = '700 11.5px system-ui, sans-serif';
    ctx.fillText(label, x + 39, hy + 60);
    if (key) { ctx.fillStyle = '#9a9482'; ctx.font = '700 10.5px system-ui, sans-serif'; ctx.fillText(key, x + 39, hy + 74); }
    S.buttons.push({ x, y: hy, w: 78, h: 80, fn });
  });

  // interact prompt
  if (!S.panel) {
    const npc = nearestNpc(), veh = p.vehicle ? null : nearestVehicle();
    let prompt = null;
    if (npc) prompt = `[F] Talk to ${npc.name} — ${npc.role}`;
    else if (veh) prompt = `[E] Ride ${veh.name} the ${VEHICLE_KINDS.find((k) => k.id === veh.kind).name}`;
    else if (p.vehicle) prompt = `[E] Dismount ${p.vehicle.name}`;
    if (prompt) {
      ctx.font = '700 16px Georgia, serif';
      const tw = ctx.measureText(prompt).width + 36;
      panel(VW / 2 - tw / 2, VH - 152, tw, 40, 'rgba(34,30,18,0.92)');
      ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
      ctx.fillText(prompt, VW / 2, VH - 126);
    }
  }

  // toasts
  S.toasts.forEach((t, i) => {
    const alpha = clamp(Math.min(t.t * 4, (4.6 - t.t) * 1.6), 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = '700 15.5px system-ui, sans-serif';
    const label = `${t.icon}  ${t.text}`;
    const tw = ctx.measureText(label).width + 38;
    panel(VW / 2 - tw / 2, 80 + i * 46, tw, 38, 'rgba(26,28,48,0.94)');
    ctx.fillStyle = '#f8f2dc'; ctx.textAlign = 'center';
    ctx.fillText(label, VW / 2, 104 + i * 46);
    ctx.globalAlpha = 1;
  });

  // region banner
  if (S.banner) {
    const a = clamp(Math.min(S.banner.t * 2.4, (3.4 - S.banner.t) * 1.8), 0, 1);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,12,24,0.55)';
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText(S.banner.title, VW / 2 + 2, 178 + 2);
    ctx.fillStyle = '#f8f2dc';
    ctx.fillText(S.banner.title, VW / 2, 178);
    ctx.strokeStyle = 'rgba(242,193,78,0.9)'; ctx.lineWidth = 2.4;
    const tw = ctx.measureText(S.banner.title).width;
    ctx.beginPath(); ctx.moveTo(VW / 2 - tw / 2, 192); ctx.lineTo(VW / 2 + tw / 2, 192); ctx.stroke();
    ctx.fillStyle = '#e8e2d0'; ctx.font = 'italic 600 16.5px Georgia, serif';
    ctx.fillText(S.banner.sub, VW / 2, 218);
    ctx.globalAlpha = 1;
  }

  // achievement popup
  if (S.achQueue.length) {
    const a = S.achQueue[0];
    panel(VW / 2 - 230, VH - 238, 460, 66, 'rgba(52,40,14,0.95)');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2c14e'; ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText('🏆 ACHIEVEMENT UNLOCKED', VW / 2, VH - 214);
    ctx.fillStyle = '#f8f2dc'; ctx.font = '700 19px Georgia, serif';
    ctx.fillText(`${a.name} — ${a.desc}`, VW / 2, VH - 190);
    if (!S.achT) S.achT = S.t;
    if (S.t - S.achT > 3.6) { S.achQueue.shift(); S.achT = null; }
  }
}
function wrapText(text, x, y, maxW, lineH, maxLines = 3) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH); lines++; line = w;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineH);
}
function doDodge() {
  const p = S.player;
  if (S.dodgeT > 0 || p.stamina < 18 || S.panel) return;
  S.dodgeT = 0.34; p.stamina -= 18;
  burst(p.x, p.y - 14, 12, 'rgba(190,230,255,0.9)', 90, 0.45, 3.2, -20);
  tone(480, 0.12, 'sine', 0.06, 260);
}

// ---------------------------------------------------------------- panels
function dimBackground() {
  ctx.fillStyle = 'rgba(8,10,22,0.55)';
  ctx.fillRect(0, 0, VW, VH);
}
function drawMap() {
  dimBackground();
  const w = Math.min(VW - 90, 1060), h = Math.min(VH - 70, 660);
  const x = VW / 2 - w / 2, y = VH / 2 - h / 2;
  panel(x, y, w, h, 'rgba(20,26,44,0.97)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8f2dc'; ctx.font = '700 26px Georgia, serif';
  ctx.fillText('🗺️ Map of Aurelia Vale', x + 26, y + 40);
  ctx.fillStyle = '#c9c2ae'; ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillText(`${S.visited.size}/${REGIONS.length} regions discovered · ⭐ ${S.stats.shards}/${SHARDS.length} shards · gold ◆ = tracked objective`, x + 26, y + 62);
  button(x + w - 118, y + 18, 92, 38, '✕ Close', closePanel, { size: 14.5 });
  const mx = x + 26, my = y + 78, mw = w - 52, mh = h - 128;
  const sx = mw / WORLD.w, sy = mh / WORLD.h;
  ctx.save(); rr(mx, my, mw, mh, 12); ctx.clip();
  ctx.fillStyle = '#6f9c5a'; ctx.fillRect(mx, my, mw, mh); // the Vale landmass
  for (const r of REGIONS) {
    ctx.fillStyle = r.ground;
    ctx.beginPath(); ctx.ellipse(mx + r.x * sx, my + r.y * sy, r.r * sx, r.r * sy, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = r.ground2;
    ctx.beginPath(); ctx.ellipse(mx + r.x * sx, my + r.y * sy, r.r * sx * 0.62, r.r * sy * 0.62, 0, 0, 6.283); ctx.fill();
  }
  ctx.fillStyle = '#2e7fa8';
  ctx.beginPath(); ctx.ellipse(mx + 4780 * sx, my + 3000 * sy, 900 * sx, 1300 * sy, 0, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 1980 * sx, my + 2620 * sy, 330 * sx, 0, 6.283); ctx.fill();
  // roads
  ctx.strokeStyle = 'rgba(230,205,155,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => i ? ctx.lineTo(mx + rx * sx, my + ry * sy) : ctx.moveTo(mx + rx * sx, my + ry * sy));
    ctx.stroke();
  }
  // route to objective
  const p = S.player, obj = objectivePos();
  if (obj) {
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3.4;
    ctx.setLineDash([8, 8]); ctx.lineDashOffset = -S.t * 30;
    ctx.beginPath(); ctx.moveTo(mx + p.x * sx, my + p.y * sy);
    ctx.lineTo(mx + obj.x * sx, my + obj.y * sy); ctx.stroke(); ctx.setLineDash([]);
  }
  // region names
  ctx.textAlign = 'center';
  for (const r of REGIONS) {
    ctx.font = '700 15px Georgia, serif';
    ctx.fillStyle = 'rgba(20,24,36,0.72)';
    const tw = ctx.measureText(r.name).width + 16;
    rr(mx + r.x * sx - tw / 2, my + r.y * sy - 42, tw, 22, 8); ctx.fill();
    ctx.fillStyle = S.visited.has(r.id) ? '#f8f2dc' : '#9a9482';
    ctx.fillText(S.visited.has(r.id) ? r.name : `${r.name} (?)`, mx + r.x * sx, my + r.y * sy - 27);
  }
  // landmarks & npcs & shards
  ctx.font = '12px system-ui, sans-serif';
  for (const lm of LANDMARKS) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(mx + lm.x * sx, my + lm.y * sy, 4.4, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(20,24,36,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = 'rgba(20,24,36,0.78)';
    ctx.fillText(lm.name, mx + lm.x * sx + 1, my + lm.y * sy + 19);
    ctx.fillStyle = 'rgba(248,242,220,0.97)';
    ctx.fillText(lm.name, mx + lm.x * sx, my + lm.y * sy + 18);
  }
  for (const n of S.npcs) {
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(mx + n.x * sx, my + n.y * sy, 3.6, 0, 6.283); ctx.fill();
  }
  for (const sh of SHARDS) if (!sh.taken) {
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(mx + sh.x * sx, my + sh.y * sy, 2.6, 0, 6.283); ctx.fill();
  }
  if (obj) {
    ctx.fillStyle = '#ffd98a';
    ctx.save(); ctx.translate(mx + obj.x * sx, my + obj.y * sy); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-8, -8, 16, 16); ctx.restore();
    ctx.strokeStyle = '#2c1e08'; ctx.lineWidth = 2;
    ctx.strokeRect(mx + obj.x * sx - 8, my + obj.y * sy - 8, 16, 16);
  }
  // player
  ctx.save(); ctx.translate(mx + p.x * sx, my + p.y * sy); ctx.rotate(p.dir);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2c7a8a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(242,193,78,0.7)'; ctx.lineWidth = 2; rr(mx, my, mw, mh, 12); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#c9c2ae'; ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('○ landmark   ● townsfolk   · star shard   ◆ objective   ▸ you   —   M / Esc to close', x + 26, y + h - 20);
}

function drawJournal() {
  dimBackground();
  const w = Math.min(VW - 90, 980), h = Math.min(VH - 70, 640);
  const x = VW / 2 - w / 2, y = VH / 2 - h / 2;
  panel(x, y, w, h, 'rgba(20,26,44,0.97)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8f2dc'; ctx.font = '700 26px Georgia, serif';
  ctx.fillText('📜 Quest Journal', x + 26, y + 40);
  ctx.fillStyle = '#c9c2ae'; ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillText(`${S.stats.questsDone}/${QUESTS.length} quests complete · click a quest to track it`, x + 26, y + 62);
  button(x + w - 118, y + 18, 92, 38, '✕ Close', closePanel, { size: 14.5 });
  const colW = (w - 78) / 2;
  QUESTS.forEach((q, i) => {
    const col = i < 6 ? 0 : 1, row = i % 6;
    const qx = x + 26 + col * (colW + 26), qy = y + 80 + row * 62;
    const st = S.quests[q.id];
    const tracked = S.tracked === q.id;
    ctx.fillStyle = tracked ? 'rgba(120,92,30,0.55)' : 'rgba(44,48,76,0.85)';
    rr(qx, qy, colW, 54, 10); ctx.fill();
    ctx.strokeStyle = tracked ? '#f2c14e' : 'rgba(255,255,255,0.16)'; ctx.lineWidth = tracked ? 2.2 : 1.2;
    rr(qx, qy, colW, 54, 10); ctx.stroke();
    ctx.fillStyle = q.main ? '#ffb04a' : '#8fe8a8'; ctx.font = '800 11px system-ui, sans-serif';
    ctx.fillText(q.main ? '◆ MAIN' : '◇ SIDE', qx + 12, qy + 17);
    ctx.fillStyle = st.state === 'done' ? '#9a9482' : '#f8f2dc';
    ctx.font = '700 15.5px Georgia, serif';
    ctx.fillText(`${st.state === 'done' ? '✓ ' : ''}${q.title}`, qx + 66, qy + 18);
    ctx.fillStyle = '#c9c2ae'; ctx.font = '600 12.5px system-ui, sans-serif';
    const desc = st.state === 'done' ? `Complete · reward ${q.reward.gold}g`
      : st.state === 'active' ? `${stageOf(q).text}${stageOf(q).n ? ` (${Math.min(st.count, stageOf(q).n)}/${stageOf(q).n})` : ''}`
      : mainUnlocked(q) ? `From ${npcById(q.giver).name} · reward ${q.reward.gold}g + ${q.reward.xp} XP`
      : 'Locked — finish the previous chapter';
    ctx.fillText(desc.length > 58 ? `${desc.slice(0, 57)}…` : desc, qx + 12, qy + 40);
    S.buttons.push({ x: qx, y: qy, w: colW, h: 54, fn: () => { S.tracked = q.id; toast(`Tracking: ${q.title}`, '🧭'); } });
  });
  // achievements strip
  const ay = y + h - 132;
  ctx.fillStyle = '#f8f2dc'; ctx.font = '700 18px Georgia, serif';
  ctx.fillText(`🏆 Achievements  ${S.achievements.size}/${ACHIEVEMENTS.length}`, x + 26, ay);
  ACHIEVEMENTS.forEach((a, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const ax = x + 26 + col * ((w - 52) / 4), ayy = ay + 12 + row * 34;
    const got = S.achievements.has(a.id);
    ctx.fillStyle = got ? 'rgba(120,92,30,0.6)' : 'rgba(44,48,76,0.7)';
    rr(ax, ayy, (w - 52) / 4 - 10, 28, 8); ctx.fill();
    ctx.fillStyle = got ? '#ffe9a8' : '#8a8474';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(`${got ? '🏆' : '🔒'} ${a.name}`, ax + 10, ayy + 18.5);
  });
}

function drawBag() {
  dimBackground();
  const w = Math.min(VW - 90, 760), h = Math.min(VH - 70, 560);
  const x = VW / 2 - w / 2, y = VH / 2 - h / 2, p = S.player;
  panel(x, y, w, h, 'rgba(20,26,44,0.97)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8f2dc'; ctx.font = '700 26px Georgia, serif';
  ctx.fillText('🎒 Satchel & Character', x + 26, y + 40);
  button(x + w - 118, y + 18, 92, 38, '✕ Close', closePanel, { size: 14.5 });
  ctx.fillStyle = '#c9c2ae'; ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(`Level ${p.level} · ${Math.ceil(p.hp)}/${p.maxhp} HP · 🪙 ${p.gold} gold · sword damage ${16 + p.gear.sword * 8}+ · armor +${p.gear.armor}`, x + 26, y + 66);
  const items = Object.keys(ITEMS);
  items.forEach((id, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const ix = x + 26 + col * ((w - 52) / 3), iy = y + 88 + row * 118;
    const iw = (w - 52) / 3 - 14;
    panel(ix, iy, iw, 104, 'rgba(44,48,76,0.9)');
    ctx.font = '36px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(ITEMS[id].icon, ix + iw / 2, iy + 48);
    ctx.fillStyle = '#f8f2dc'; ctx.font = '700 14.5px Georgia, serif';
    ctx.fillText(`${ITEMS[id].name} ×${id === 'shard' ? S.stats.shards : p.inv[id]}`, ix + iw / 2, iy + 72);
    ctx.fillStyle = '#c9c2ae'; ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.fillText(ITEMS[id].desc, ix + iw / 2, iy + 90);
    if (id === 'potion' || id === 'elixir') {
      S.buttons.push({ x: ix, y: iy, w: iw, h: 104, fn: () => usePotion(id === 'elixir') });
    }
  });
  const sy = y + 88 + 2 * 118 + 16;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8f2dc'; ctx.font = '700 17px Georgia, serif';
  ctx.fillText('Journey so far', x + 26, sy);
  ctx.fillStyle = '#c9c2ae'; ctx.font = '600 14px system-ui, sans-serif';
  const mins = Math.max(1, Math.round((Date.now() - S.startedAt) / 60000));
  ctx.fillText(`Regions ${S.visited.size}/${REGIONS.length} · Quests ${S.stats.questsDone}/${QUESTS.length} · Monsters defeated ${S.stats.kills} · Items crafted ${S.stats.crafted} · Vehicles ridden ${S.stats.mounts.size}/${VEHICLE_KINDS.length} · ~${mins} min in the Vale`, x + 26, sy + 26);
  ctx.fillText('Tip: Bram in Emberfall sells gear and runs the forge. Wren and Zara run shops too.', x + 26, sy + 50);
  button(x + 26, y + h - 62, 190, 42, '💾 Save game', () => saveGame(false), { size: 15 });
  button(x + 230, y + h - 62, 230, 42, '🗺️ Open map', () => { S.panel = 'map'; }, { size: 15 });
}

function drawShop(crafting) {
  dimBackground();
  const npc = S.shopNpc || npcById('bram');
  const w = Math.min(VW - 90, 700), h = Math.min(VH - 70, 580);
  const x = VW / 2 - w / 2, y = VH / 2 - h / 2, p = S.player;
  panel(x, y, w, h, 'rgba(24,26,44,0.97)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8f2dc'; ctx.font = '700 25px Georgia, serif';
  ctx.fillText(crafting ? `🔨 ${npc.name}'s Forge` : `🛒 ${npc.name} — ${npc.role}`, x + 26, y + 40);
  ctx.fillStyle = '#f2c14e'; ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(`🪙 ${p.gold} gold`, x + 26, y + 66);
  ctx.fillStyle = '#c9c2ae'; ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(crafting ? 'Crafting consumes materials from your satchel.' : 'Click a row to buy. Gear upgrades are permanent.', x + 150, y + 66);
  button(x + w - 118, y + 18, 92, 38, '✕ Close', closePanel, { size: 14.5 });
  if (!crafting) {
    SHOP.forEach((row, i) => {
      const ry = y + 86 + i * 62;
      const name = row.gear ? row.name : `${ITEMS[row.item].icon} ${ITEMS[row.item].name}`;
      const desc = row.gear ? (row.gear === 'sword' ? `Current: +${p.gear.sword}` : `Current: +${p.gear.armor}`) : ITEMS[row.item].desc;
      const afford = p.gold >= row.price;
      ctx.fillStyle = afford ? 'rgba(44,48,76,0.92)' : 'rgba(36,36,52,0.8)';
      rr(x + 26, ry, w - 52, 52, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.2; rr(x + 26, ry, w - 52, 52, 11); ctx.stroke();
      ctx.fillStyle = afford ? '#f8f2dc' : '#8a8474'; ctx.font = '700 16.5px Georgia, serif';
      ctx.fillText(name, x + 44, ry + 24);
      ctx.fillStyle = '#c9c2ae'; ctx.font = '600 12.5px system-ui, sans-serif';
      ctx.fillText(desc, x + 44, ry + 42);
      ctx.textAlign = 'right';
      ctx.fillStyle = afford ? '#f2c14e' : '#8a6a4a'; ctx.font = '800 17px system-ui, sans-serif';
      ctx.fillText(`🪙 ${row.price}`, x + w - 44, ry + 33);
      ctx.textAlign = 'left';
      S.buttons.push({ x: x + 26, y: ry, w: w - 52, h: 52, fn: () => {
        if (p.gold < row.price) { toast('Not enough gold', '🪙'); return; }
        p.gold -= row.price;
        if (row.gear === 'sword') { p.gear.sword++; toast(`Sword upgraded to +${p.gear.sword}`, '🗡️'); }
        else if (row.gear === 'armor') { p.gear.armor++; p.maxhp += 25; p.hp += 25; toast(`Armor upgraded to +${p.gear.armor}`, '🛡️'); }
        else { p.inv[row.item]++; toast(`Bought ${ITEMS[row.item].name} (×${p.inv[row.item]})`, ITEMS[row.item].icon); }
        sfx.coin(); checkAchievements();
      } });
    });
  } else {
    RECIPES.forEach((r, i) => {
      const ry = y + 86 + i * 92;
      const can = Object.entries(r.needs).every(([item, n]) => (item === 'shard' ? p.inv.shard : p.inv[item]) >= n);
      ctx.fillStyle = can ? 'rgba(44,48,76,0.92)' : 'rgba(36,36,52,0.8)';
      rr(x + 26, ry, w - 52, 80, 11); ctx.fill();
      ctx.strokeStyle = can ? 'rgba(242,193,78,0.5)' : 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.4;
      rr(x + 26, ry, w - 52, 80, 11); ctx.stroke();
      ctx.fillStyle = can ? '#f8f2dc' : '#9a9482'; ctx.font = '700 17.5px Georgia, serif';
      ctx.fillText(r.name, x + 44, ry + 30);
      ctx.fillStyle = '#c9c2ae'; ctx.font = '600 13.5px system-ui, sans-serif';
      const needs = Object.entries(r.needs)
        .map(([item, n]) => `${ITEMS[item].icon} ${ITEMS[item].name} ${item === 'shard' ? p.inv.shard : p.inv[item]}/${n}`).join('   ');
      ctx.fillText(`Needs: ${needs}`, x + 44, ry + 54);
      ctx.textAlign = 'right';
      ctx.fillStyle = can ? '#8fe8a8' : '#8a8474'; ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(can ? '🔨 Craft' : 'Missing materials', x + w - 44, ry + 44);
      ctx.textAlign = 'left';
      S.buttons.push({ x: x + 26, y: ry, w: w - 52, h: 80, fn: () => {
        if (!Object.entries(r.needs).every(([item, n]) => p.inv[item] >= n)) { toast('Missing materials', '🔨'); return; }
        for (const [item, n] of Object.entries(r.needs)) p.inv[item] -= n;
        S.stats.crafted++;
        if (r.gear === 'sword') { p.gear.sword++; toast(`Forged! Sword +${p.gear.sword}`, '🗡️'); }
        else if (r.gear === 'armor') { p.gear.armor++; p.maxhp += 25; p.hp += 25; toast(`Forged! Armor +${p.gear.armor}`, '🛡️'); }
        else { p.inv[r.gives]++; toast(`Crafted ${ITEMS[r.gives].name} (×${p.inv[r.gives]})`, ITEMS[r.gives].icon); }
        burst(p.x, p.y - 40, 30, '#ffb04a', 150, 0.9, 4, -60);
        sfx.quest(); checkAchievements();
      } });
    });
    ctx.fillStyle = '#c9c2ae'; ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('Moonherb grows in the Weald · Glowcaps in Mirefen · Iron in the Highlands & Frostmere', x + 26, y + h - 24);
  }
}

function drawDialogue() {
  const d = S.dialogue;
  if (!d) return;
  const w = Math.min(VW - 90, 780), h = 218;
  const x = VW / 2 - w / 2, y = VH - h - 118;
  panel(x, y, w, h, 'rgba(22,24,42,0.96)');
  // portrait
  ctx.save();
  ctx.beginPath(); ctx.arc(x + 66, y + 74, 46, 0, 6.283); ctx.clip();
  const pg = ctx.createLinearGradient(x + 20, y + 28, x + 112, y + 120);
  pg.addColorStop(0, '#8ab8d8'); pg.addColorStop(1, '#3c5a7a');
  ctx.fillStyle = pg; ctx.fillRect(x + 20, y + 28, 92, 92);
  drawPerson(ctx, x + 66, y + 128, {
    color: d.npc.color, hair: d.npc.hair, dir: Math.PI / 2, walk: 0, idle: S.t * 2.2,
    longHair: ['mira', 'wren', 'ysolde', 'zara', 'sella', 'luma'].includes(d.npc.id),
    hat: d.npc.id === 'fenwick' ? '#3c6a44' : d.npc.id === 'vess' ? '#4a5c3c' : null, scale: 1.25,
  });
  ctx.restore();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(x + 66, y + 74, 46, 0, 6.283); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8f2dc'; ctx.font = '700 21px Georgia, serif';
  ctx.fillText(d.npc.name, x + 132, y + 44);
  ctx.fillStyle = '#f2c14e'; ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(d.npc.role.toUpperCase(), x + 132, y + 64);
  ctx.fillStyle = '#e8e2d0'; ctx.font = '600 16.5px Georgia, serif';
  d.text.split('\n\n').forEach((para, i) => wrapText(para, x + 132, y + 94 + i * 48, w - 164, 23, 2));
  d.options.forEach((opt, i) => {
    button(x + 132 + i * ((w - 164) / d.options.length), y + h - 58,
      (w - 164) / d.options.length - 10, 42, opt.label, opt.fn, { size: 14.5, primary: i === 0 });
  });
}

function drawHelp() {
  dimBackground();
  const w = Math.min(VW - 90, 720), h = Math.min(VH - 70, 600);
  const x = VW / 2 - w / 2, y = VH / 2 - h / 2;
  panel(x, y, w, h, 'rgba(20,26,44,0.97)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8f2dc'; ctx.font = '700 26px Georgia, serif';
  ctx.fillText('❓ How to play Aurelia Vale', x + 26, y + 42);
  button(x + w - 118, y + 18, 92, 38, '✕ Close', closePanel, { size: 14.5 });
  const rows = [
    ['WASD / Arrows', 'Move (swim in water, slower)'],
    ['Shift / Space', 'Sprint / dodge roll (uses stamina, brief invulnerability)'],
    ['Mouse click / J', 'Swing your sword toward the cursor'],
    ['F', 'Talk to townsfolk — accept & hand in quests, open shops'],
    ['E', 'Mount / dismount: horse (land), sailboat (water), steam cart (fastest on roads)'],
    ['Q / R', 'Drink a Healing Potion / Star Elixir'],
    ['M · L · I', 'World map · quest journal & achievements · satchel'],
    ['P · N · H', 'Save now · mute · this help'],
    ['Goal', 'Follow the 4-chapter main story to the Ashen Gate, help the Vale with 8 side quests,'],
    ['', 'collect 48 Star Shards, visit 8 regions and earn 12 achievements.'],
    ['Day & night', 'A full day lasts 8 minutes. Weather changes with the region: rain, snow,'],
    ['', 'sandstorms, swamp fog and drifting embers. Lanterns light at dusk.'],
    ['Saving', 'Autosaves every 25 seconds to this browser. Continue from the title screen.'],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 84 + i * 37;
    if (k) {
      ctx.fillStyle = 'rgba(242,193,78,0.16)'; rr(x + 26, ry - 19, 168, 27, 7); ctx.fill();
      ctx.fillStyle = '#ffd98a'; ctx.font = '700 13.5px system-ui, sans-serif';
      ctx.fillText(k, x + 36, ry);
    }
    ctx.fillStyle = '#e8e2d0'; ctx.font = '600 14.5px system-ui, sans-serif';
    ctx.fillText(v, x + 212, ry);
  });
}

// ---------------------------------------------------------------- title
function drawTitle() {
  // slow pan over Emberfall at golden hour behind the title
  S.hour = 18.1; S.weather = 'clear'; S.regionId = 'emberfall';
  const pan = Math.sin(S.t * 0.07) * 260;
  S.cam.x = clamp(2400 + pan - VW / 2, 0, Math.max(0, WORLD.w - VW));
  S.cam.y = clamp(1980 - VH / 2 + Math.cos(S.t * 0.05) * 90, 0, Math.max(0, WORLD.h - VH));
  drawWorld();
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, 'rgba(16,14,40,0.62)');
  g.addColorStop(0.45, 'rgba(16,14,40,0.28)');
  g.addColorStop(1, 'rgba(16,14,40,0.72)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a'; ctx.font = '700 17px Georgia, serif';
  ctx.fillText('✦  A N   O P E N - W O R L D   A D V E N T U R E  ✦', VW / 2, 74);
  ctx.font = '800 86px Georgia, serif';
  ctx.fillStyle = 'rgba(20,14,40,0.75)';
  ctx.fillText('Aurelia Vale', VW / 2 + 3, 160 + 3);
  const tg = ctx.createLinearGradient(0, 92, 0, 168);
  tg.addColorStop(0, '#fff6d8'); tg.addColorStop(0.55, '#ffd98a'); tg.addColorStop(1, '#e89a3c');
  ctx.fillStyle = tg;
  ctx.fillText('Aurelia Vale', VW / 2, 160);
  ctx.fillStyle = '#f4ecd8'; ctx.font = 'italic 600 19px Georgia, serif';
  ctx.fillText('A fallen star. Eight regions. One gate that must not open.', VW / 2, 196);

  // content chips — every number read from the game data itself
  const chips = [
    `🗺️ ${REGIONS.length} regions`, `📜 ${QUESTS.length} quests`, `🧑 ${NPCS.length} townsfolk`,
    `⭐ ${SHARDS.length} star shards`, `👹 ${ENEMY_KINDS.length} monster kinds`, `🏛️ ${LANDMARKS.length} landmarks`,
    `🐎 ${VEHICLE_KINDS.length} vehicles`, `🏆 ${ACHIEVEMENTS.length} achievements`,
  ];
  ctx.font = '700 14.5px system-ui, sans-serif';
  const widths = chips.map((c) => ctx.measureText(c).width + 30);
  const totalW = widths.reduce((a, b) => a + b, 0) + (chips.length - 1) * 10;
  let cx = VW / 2 - totalW / 2;
  chips.forEach((c, i) => {
    ctx.fillStyle = 'rgba(22,24,44,0.82)'; rr(cx, 222, widths[i], 36, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.65)'; ctx.lineWidth = 1.5; rr(cx, 222, widths[i], 36, 18); ctx.stroke();
    ctx.fillStyle = '#f8f2dc'; ctx.fillText(c, cx + widths[i] / 2, 245);
    cx += widths[i] + 10;
  });

  // feature card
  const fw = Math.min(VW - 80, 880);
  panel(VW / 2 - fw / 2, VH - 252, fw, 118, 'rgba(20,22,42,0.88)');
  ctx.fillStyle = '#e8e2d0'; ctx.font = '600 15.5px system-ui, sans-serif';
  const feats = [
    'Explore on foot, horseback, sailboat and steam cart · day–night cycle with rain, snow, fog & sandstorms',
    'Fight thorn sprites, frost wolves, dune scorpions, mire lurkers, ember imps and gloom crabs',
    'Trade, craft starsteel gear, level up, and follow the gold route to your next objective',
  ];
  feats.forEach((f, i) => ctx.fillText(f, VW / 2, VH - 218 + i * 25));
  ctx.fillStyle = '#9a9482'; ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('WASD move · click attack · F talk · E ride · M map · autosaves in your browser', VW / 2, VH - 144);

  const bw = 264;
  if (hasSave()) {
    button(VW / 2 - bw - 12, VH - 118, bw, 56, '▶  Continue adventure', () => startGame(true), { primary: true, bold: true, size: 18 });
    button(VW / 2 + 12, VH - 118, bw, 56, '✦  New game', () => startGame(false), { bold: true, size: 18 });
  } else {
    button(VW / 2 - bw / 2, VH - 118, bw, 56, '▶  Begin adventure', () => startGame(false), { primary: true, bold: true, size: 19 });
  }
  ctx.fillStyle = 'rgba(244,236,216,0.75)'; ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText('An original game · keyboard & mouse · no downloads, plays offline', VW / 2, VH - 30);
}

function startGame(continued) {
  audio();
  if (continued && loadGame()) {
    toast('Welcome back to Aurelia Vale', '🌅');
  } else {
    S.player = newPlayer();
    for (const q of QUESTS) S.quests[q.id] = { state: 'available', stage: 0, count: 0 };
    S.tracked = 'm1'; S.hour = 9.6; S.weather = 'clear';
    S.visited = new Set(['emberfall']); S.regionId = 'emberfall';
    S.achievements = new Set();
    S.stats = { kills: 0, crafted: 0, questsDone: 0, shards: 0, mounts: new Set() };
    SHARDS.forEach((s) => { s.taken = false; });
    PICKUPS.forEach((s) => { s.taken = false; });
    spawnEnemies();
    S.banner = { title: 'Emberfall Town', sub: REGIONS[0].desc, t: 0 };
    toast('Speak with Mayor Mira (gold !) to begin the story', '📜');
  }
  S.mode = 'play'; S.panel = null;
  const p = S.player;
  S.cam.x = clamp(p.x - VW / 2, 0, Math.max(0, WORLD.w - VW));
  S.cam.y = clamp(p.y - VH / 2, 0, Math.max(0, WORLD.h - VH));
  statusEl.textContent = 'Aurelia Vale started. WASD to move, F to talk.';
}

// ---------------------------------------------------------------- input
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  S.keys[k] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  audio();
  if (S.mode === 'title') {
    if (k === 'enter') startGame(hasSave());
    return;
  }
  if (k === 'escape') { closePanel(); return; }
  if (S.panel === 'dialogue' && S.dialogue) {
    const idx = parseInt(k, 10) - 1;
    if (idx >= 0 && idx < S.dialogue.options.length) S.dialogue.options[idx].fn();
    if (k === 'f' || k === 'enter') S.dialogue.options[0].fn();
    return;
  }
  switch (k) {
    case 'm': S.panel = S.panel === 'map' ? null : 'map'; break;
    case 'l': S.panel = S.panel === 'journal' ? null : 'journal'; break;
    case 'i': case 'c': S.panel = S.panel === 'bag' ? null : 'bag'; break;
    case 'h': S.panel = S.panel === 'help' ? null : 'help'; break;
    case 'n': S.muted = !S.muted; toast(S.muted ? 'Sound off' : 'Sound on', '🔊'); break;
    case 'p': saveGame(false); break;
    case 'f': if (!S.panel) { const n = nearestNpc(); if (n) talkTo(n); } break;
    case 'e': if (!S.panel) toggleMount(); break;
    case 'q': usePotion(false); break;
    case 'r': usePotion(true); break;
    case 'j': attack(); break;
    case ' ': doDodge(); break;
    default: break;
  }
});
window.addEventListener('keyup', (e) => { S.keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousemove', (e) => { S.mouse.x = e.clientX; S.mouse.y = e.clientY; });
canvas.addEventListener('mousedown', (e) => {
  S.mouse.x = e.clientX; S.mouse.y = e.clientY; S.mouse.down = true;
  audio();
  for (let i = S.buttons.length - 1; i >= 0; i--) {
    const b = S.buttons[i];
    if (e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h) {
      b.fn(); return;
    }
  }
  if (S.mode === 'play' && !S.panel) attack();
});
window.addEventListener('mouseup', () => { S.mouse.down = false; });

// ---------------------------------------------------------------- shot staging
function stageShot() {
  if (!SHOT) return;
  startGame(false);
  S.toasts = []; S.banner = null;
  const p = S.player;
  // keep staged scenes clean: no surprise pickups or achievement popups
  const clearNear = () => {
    for (const sh of SHARDS) if (dist(sh.x, sh.y, p.x, p.y) < 120) sh.taken = true;
    for (const pk of PICKUPS) if (dist(pk.x, pk.y, p.x, p.y) < 90) pk.taken = true;
    for (const e of S.enemies) {
      if (!e.staged && dist(e.x, e.y, p.x, p.y) < 680) { e.x = clamp(e.x + 950, 70, WORLD.w - 70); e.y = clamp(e.y - 500, 70, WORLD.h - 70); }
    }
    S.achQueue = []; S.toasts = [];
  };
  S.clearNear = clearNear;
  if (SHOT === 'cover') {
    S.hour = 17.9; S.weather = 'clear';
    p.x = 2306; p.y = 2064; p.dir = -0.7; p.level = 6; p.gold = 342;
    p.hp = 128; p.maxhp = 156; p.xp = 190; p.inv.potion = 4;
    p.gear = { sword: 2, armor: 1 };
    S.stats.shards = 17; p.inv.shard = 17;
    acceptQuest(questById('m1')); advanceStage(questById('m1')); // stage: travel to shrine
    S.toasts = [];
    S.cam.x = clamp(p.x - VW / 2 + 60, 0, WORLD.w - VW);
    S.cam.y = clamp(p.y - VH / 2 - 214, 0, WORLD.h - VH);
  } else if (SHOT === 'weald') {
    S.hour = 11.2; S.weather = 'rain'; S.regionId = 'weald';
    p.x = 1150; p.y = 1330; p.dir = 0.5; p.level = 5; p.gold = 218;
    const fenwick = S.npcs.find((n) => n.id === 'fenwick');
    fenwick.x = 1266; fenwick.y = 1472;
    p.hp = 104; p.maxhp = 142; p.xp = 120; p.inv.potion = 3;
    S.stats.shards = 11; p.inv.shard = 11;
    acceptQuest(questById('s7')); S.quests.s7.count = 3; S.tracked = 's7';
    S.toasts = [];
    // stage three sprites around the hero, mid-fight
    const sprites = S.enemies.filter((e) => e.kind === 'sprite').slice(0, 3);
    const spots = [[1284, 1246], [958, 1372], [1304, 1446]];
    sprites.forEach((e, i) => { e.x = spots[i][0]; e.y = spots[i][1]; e.staged = true; e.hp = e.maxhp * (0.45 + i * 0.22); e.dir = Math.atan2(p.y - e.y, p.x - e.x); });
    S.swingT = 0.12;
    floater(1284, 1176, '-27', '#ffe9a8');
    floater(958, 1304, '-19', '#ffe9a8');
    burst(1284, 1226, 16, '#5da653', 150, 0.9, 3.8, 120);
    S.cam.x = clamp(p.x - VW / 2, 0, WORLD.w - VW);
    S.cam.y = clamp(p.y - VH / 2 - 178, 0, WORLD.h - VH);
  } else if (SHOT === 'map') {
    S.hour = 18.6; S.weather = 'clear';
    p.x = 2480; p.y = 760; p.dir = -1.2; p.level = 8; p.gold = 486;
    p.hp = 164; p.maxhp = 184; p.xp = 240; p.inv.potion = 5;
    S.stats.shards = 24; p.inv.shard = 24;
    S.visited = new Set(REGIONS.map((r) => r.id));
    acceptQuest(questById('m1')); advanceStage(questById('m1'));
    S.quests.m1.state = 'done'; S.stats.questsDone = 3;
    acceptQuest(questById('s4')); S.tracked = 's4'; // route across the map to the obelisk
    S.toasts = [];
    S.cam.x = clamp(p.x - VW / 2, 0, WORLD.w - VW);
    S.cam.y = clamp(p.y - VH / 2, 0, WORLD.h - VH);
    S.panel = 'map';
  } else if (SHOT === 'port') {
    S.hour = 21.4; S.weather = 'clear'; S.regionId = 'coralstrand';
    p.x = 3912; p.y = 3096; p.dir = -0.35; p.level = 7; p.gold = 395;
    p.hp = 142; p.maxhp = 170; p.xp = 160; p.inv.potion = 4;
    S.stats.shards = 21; p.inv.shard = 21;
    acceptQuest(questById('s8')); advanceStage(questById('s8')); S.tracked = 's8';
    S.toasts = [];
    const sella = S.npcs.find((n) => n.id === 'sella');
    sella.x = 3988; sella.y = 3058;
    const crabs = S.enemies.filter((e) => e.kind === 'crab').slice(0, 2);
    crabs[0].x = 3660; crabs[0].y = 3240; crabs[0].staged = true;
    crabs[1].x = 4160; crabs[1].y = 3300; crabs[1].staged = true;
    S.cam.x = clamp(p.x - VW / 2 + 150, 0, WORLD.w - VW);
    S.cam.y = clamp(p.y - VH / 2 - 64, 0, WORLD.h - VH);
    talkTo(sella);
    S.toasts = [];
  }
  S.clearNear();
}
stageShot();

// debug / play-test hooks (also handy for curious players in the console)
window.__AV = {
  S, startGame, attack, talkTo, toggleMount, usePotion, objectivePos,
  counts: {
    regions: REGIONS.length, quests: QUESTS.length, npcs: NPCS.length,
    shards: SHARDS.length, enemyKinds: ENEMY_KINDS.length,
    enemies: S.enemies.length, landmarks: LANDMARKS.length,
    achievements: ACHIEVEMENTS.length, vehicleKinds: VEHICLE_KINDS.length,
    vehicles: VEHICLES.length, pickups: PICKUPS.length, props: PROPS.length,
  },
};

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  S.buttons = [];
  update(dt);
  if (S.mode === 'title') {
    drawTitle();
  } else {
    drawWorld();
    drawHUD();
    if (S.panel === 'map') drawMap();
    else if (S.panel === 'journal') drawJournal();
    else if (S.panel === 'bag') drawBag();
    else if (S.panel === 'shop') drawShop(false);
    else if (S.panel === 'craft') drawShop(true);
    else if (S.panel === 'dialogue') drawDialogue();
    else if (S.panel === 'help') drawHelp();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
