// Aurelia Vale — world data. Every count shown on the title screen is read from
// the lengths of these tables, so the advertised numbers are the real ones.

export const WORLD = { w: 4800, h: 3600 };

export const REGIONS = [
  { id: 'emberfall', name: 'Emberfall Town', biome: 'town', x: 2400, y: 1980, r: 620,
    ground: '#7fae56', ground2: '#6f9c4a', accent: '#c98f4e', desc: 'Lantern-lit market town at the crossroads of the Vale.' },
  { id: 'weald', name: 'Verdant Weald', biome: 'forest', x: 1080, y: 1180, r: 780,
    ground: '#4d8a4a', ground2: '#3f7a3e', accent: '#2e5d33', desc: 'Ancient pines and fireflies; thorn sprites nest in the deep green.' },
  { id: 'dunes', name: 'Sunspire Dunes', biome: 'desert', x: 3920, y: 1080, r: 760,
    ground: '#e3c07c', ground2: '#d8b26a', accent: '#b98a44', desc: 'Golden dunes around a buried obelisk and a trader oasis.' },
  { id: 'frostmere', name: 'Frostmere Peaks', biome: 'snow', x: 1280, y: 470, r: 720,
    ground: '#e8f0f4', ground2: '#d7e5ec', accent: '#9fc3d4', desc: 'Aurora skies over a frozen lake and a warm lodge.' },
  { id: 'mirefen', name: 'Mirefen Hollow', biome: 'swamp', x: 920, y: 2840, r: 740,
    ground: '#5d7a52', ground2: '#4e6a46', accent: '#38513c', desc: 'Mist, glowcaps and Mother Vess, who knows every root.' },
  { id: 'coralstrand', name: 'Coralstrand Port', biome: 'coast', x: 3620, y: 2980, r: 700,
    ground: '#a8c686', ground2: '#97b978', accent: '#e8d8a8', desc: 'Sails, gulls and the great lighthouse over the harbour.' },
  { id: 'ashen', name: 'Ashen Wastes', biome: 'volcanic', x: 4080, y: 2080, r: 680,
    ground: '#6b5a52', ground2: '#5c4c45', accent: '#e06a2c', desc: 'Cinder fields and lava cracks east of the old gate.' },
  { id: 'starfall', name: 'Starfall Highlands', biome: 'highland', x: 2420, y: 680, r: 700,
    ground: '#8aa86b', ground2: '#7a985c', accent: '#b48ce0', desc: 'Crystal arches where a star fell a hundred years ago.' },
];

export const LANDMARKS = [
  { id: 'clocktower', name: 'Emberfall Clocktower', kind: 'tower', x: 2400, y: 1820 },
  { id: 'hearttree', name: 'Weald Heart Tree', kind: 'hearttree', x: 1080, y: 1080 },
  { id: 'obelisk', name: 'Sunspire Obelisk', kind: 'obelisk', x: 3980, y: 980 },
  { id: 'lodge', name: 'Aurora Lodge', kind: 'lodge', x: 1320, y: 560 },
  { id: 'witchtree', name: 'Mirefen Witch Tree', kind: 'witchtree', x: 920, y: 2760 },
  { id: 'lighthouse', name: 'Coralstrand Lighthouse', kind: 'lighthouse', x: 4240, y: 3220 },
  { id: 'ashengate', name: 'The Ashen Gate', kind: 'gate', x: 3820, y: 2080 },
  { id: 'shrine', name: 'Starfall Shrine', kind: 'shrine', x: 2420, y: 620 },
  { id: 'crystalarch', name: 'Crystal Arch', kind: 'arch', x: 2680, y: 820 },
  { id: 'drownedbell', name: 'The Drowned Bell', kind: 'bell', x: 1980, y: 2620 },
];

export const NPCS = [
  { id: 'mira', name: 'Mayor Mira', role: 'Mayor of Emberfall', x: 2320, y: 1900, color: '#b84a6e', hair: '#4a2c20',
    lines: ['Welcome to Emberfall, traveller. The lanterns stay lit because someone always tends them.',
            'A star fell on the Highlands a century ago. Its shards still hum at night.',
            'If the Ashen Gate ever opens, we will need every friend the Vale has.'] },
  { id: 'bram', name: 'Bram Ironhand', role: 'Blacksmith · Shop & Forge', x: 2540, y: 2060, color: '#7a4a2c', hair: '#2c2c2c', shop: true, craft: true,
    lines: ['Mind the sparks. Good steel, fair prices, no haggling before breakfast.',
            'Bring me iron ore from the hills and I will make it sing.'] },
  { id: 'wren', name: 'Wren', role: 'Herbalist · Shop', x: 2240, y: 2120, color: '#4a8a5c', hair: '#c46a2c', shop: true,
    lines: ['Moonherb only opens after dusk. The Vale keeps its own hours.',
            'A potion a day keeps the mire lurkers polite. Mostly.'] },
  { id: 'pip', name: 'Pip', role: 'Stablehand', x: 2620, y: 1880, color: '#c49a3c', hair: '#6a4a20',
    lines: ['Biscuit the horse likes apples and dislikes thunder. Fair enough.',
            'Press E by a horse, boat or cart and the Vale gets smaller.'] },
  { id: 'tobin', name: 'Tobin', role: 'Inn Bard', x: 2400, y: 2200, color: '#5c4a9e', hair: '#d8c8a8',
    lines: ['I know forty-one songs and three of them are true.',
            'The one about the lighthouse keeper? That one is true.'] },
  { id: 'fenwick', name: 'Fenwick', role: 'Weald Ranger', x: 1180, y: 1320, color: '#3c6a44', hair: '#3a3a3a',
    lines: ['Thorn sprites have been bold this season. Keep your blade loose.',
            'The Heart Tree was old when the town was a campfire.'] },
  { id: 'ysolde', name: 'Sister Ysolde', role: 'Keeper of the Shrine', x: 2360, y: 700, color: '#e8e2d4', hair: '#e8e8e8',
    lines: ['The shrine stones sing when the shards are near. Listen.',
            'Dawn is not a time here. It is a promise we keep.'] },
  { id: 'luma', name: 'Luma', role: 'Astronomer', x: 2560, y: 560, color: '#3c4a8a', hair: '#20242e',
    lines: ['I chart the falling stars so the Vale can dodge politely.',
            'Six shards should resonate. Bring them and watch the arch.'] },
  { id: 'zara', name: 'Zara', role: 'Dune Trader · Shop', x: 3780, y: 1240, color: '#c46a8a', hair: '#2c1c14', shop: true,
    lines: ['Water, silk, and maps that are only slightly lying. Browse!',
            'The obelisk shadow points at treasure. Or scorpions. Fifty-fifty.'] },
  { id: 'haldor', name: 'Haldor', role: 'Lodgekeeper', x: 1420, y: 640, color: '#8a3c2c', hair: '#d8d8d8',
    lines: ['Soup is on. Wolves have been circling the frozen lake again.',
            'Aurora tonight, if the sky keeps its word.'] },
  { id: 'vess', name: 'Mother Vess', role: 'Mire Witch', x: 980, y: 2920, color: '#4a5c3c', hair: '#b8c8b0',
    lines: ['Glowcaps, dear. Four of them, and mind the lurkers in the mist.',
            'The swamp remembers everyone who was kind to it.'] },
  { id: 'tam', name: 'Old Tam', role: 'Fisher', x: 3720, y: 3120, color: '#4a6a8a', hair: '#c8c8c8',
    lines: ['Gloom crabs pinch first and apologise never.',
            'Tell Sella her parcel is ready when you see her, eh?'] },
  { id: 'sella', name: 'Captain Sella', role: 'Harbour Captain', x: 3920, y: 3020, color: '#2c4a6e', hair: '#8a2c2c',
    lines: ['Boats are free for friends of the port. E to board, mind the shallows.',
            'The lighthouse has not gone dark in ninety years.'] },
  { id: 'kael', name: 'Kael', role: 'Cartwright', x: 3480, y: 2220, color: '#6e5a3c', hair: '#4a3420',
    lines: ['Steam cart runs the east road like a kettle with opinions.',
            'She is fast on roads, sulky off them. Like me.'] },
  { id: 'orin', name: 'Orin', role: 'Crystal Miner', x: 2760, y: 900, color: '#7a5cc4', hair: '#3a2c4a',
    lines: ['The crystal golems were statues last spring. Now they walk, and they object to mining.',
            'Hit them hard and they ring like bells. Beautiful, right up until they hit back.'] },
  { id: 'sable', name: 'Sable', role: 'Ember Scout', x: 3560, y: 1920, color: '#a84a2c', hair: '#1c1410',
    lines: ['I watch the Ashen Gate so the Vale can sleep. The imps test the road every dusk.',
            'Rest at my campfire whenever the cinders get in your eyes. G, if your hands remember.'] },
];

export const ENEMY_KINDS = [
  { id: 'sprite', name: 'Thorn Sprite', region: 'weald', hp: 34, dmg: 7, speed: 118, xp: 16, gold: [4, 10], color: '#5da653', dark: '#2e5d33', r: 20 },
  { id: 'wolf', name: 'Frost Wolf', region: 'frostmere', hp: 52, dmg: 11, speed: 152, xp: 24, gold: [6, 14], color: '#cfe0ea', dark: '#7fa3b8', r: 24 },
  { id: 'scorpion', name: 'Dune Scorpion', region: 'dunes', hp: 46, dmg: 12, speed: 104, xp: 22, gold: [8, 18], color: '#d8a04a', dark: '#9a6a26', r: 23 },
  { id: 'lurker', name: 'Mire Lurker', region: 'mirefen', hp: 64, dmg: 13, speed: 92, xp: 28, gold: [8, 16], color: '#5c7a5e', dark: '#33473a', r: 26 },
  { id: 'imp', name: 'Ember Imp', region: 'ashen', hp: 58, dmg: 15, speed: 132, xp: 34, gold: [12, 24], color: '#e06a2c', dark: '#8a3418', r: 21 },
  { id: 'crab', name: 'Gloom Crab', region: 'coralstrand', hp: 70, dmg: 12, speed: 86, xp: 26, gold: [10, 20], color: '#7a5c8a', dark: '#4a3460', r: 27 },
  { id: 'golem', name: 'Crystal Golem', region: 'starfall', hp: 96, dmg: 16, speed: 74, xp: 42, gold: [16, 30], color: '#b48ce0', dark: '#6e4a9e', r: 30 },
];

export const QUESTS = [
  { id: 'm1', main: true, title: 'Embers of Arrival', giver: 'mira', reward: { gold: 60, xp: 40 },
    stages: [
      { type: 'talk', npc: 'mira', text: 'Speak with Mayor Mira in Emberfall' },
      { type: 'reach', x: 2420, y: 620, text: 'Travel to the Starfall Shrine' },
      { type: 'talk', npc: 'ysolde', text: 'Hear Sister Ysolde at the shrine' },
    ] },
  { id: 'm2', main: true, title: 'Shards of the Fallen Star', giver: 'luma', reward: { gold: 120, xp: 90 },
    stages: [
      { type: 'collect', item: 'shard', n: 6, text: 'Gather Star Shards for Luma' },
      { type: 'talk', npc: 'luma', text: 'Bring the shards to Luma' },
    ] },
  { id: 'm3', main: true, title: 'The Ashen Gate', giver: 'ysolde', reward: { gold: 180, xp: 140 },
    stages: [
      { type: 'kill', kind: 'imp', n: 5, text: 'Drive back the Ember Imps' },
      { type: 'reach', x: 3820, y: 2080, text: 'Stand before the Ashen Gate' },
    ] },
  { id: 'm4', main: true, title: 'Dawn over Aurelia', giver: 'mira', reward: { gold: 400, xp: 300 },
    stages: [
      { type: 'kill', kind: 'warden', n: 1, text: 'Defeat the Cinder Warden' },
      { type: 'talk', npc: 'mira', text: 'Return to Mayor Mira at dawn' },
    ] },
  { id: 's1', title: 'Moonherb for Wren', giver: 'wren', reward: { gold: 70, xp: 45 },
    stages: [
      { type: 'collect', item: 'moonherb', n: 5, text: 'Pick Moonherb in the Weald' },
      { type: 'talk', npc: 'wren', text: 'Deliver the Moonherb to Wren' },
    ] },
  { id: 's2', title: 'Iron for the Forge', giver: 'bram', reward: { gold: 90, xp: 55 },
    stages: [
      { type: 'collect', item: 'iron', n: 4, text: 'Mine Iron Ore in the Highlands' },
      { type: 'talk', npc: 'bram', text: 'Bring the ore to Bram' },
    ] },
  { id: 's3', title: 'Crabs on the Quay', giver: 'tam', reward: { gold: 80, xp: 50 },
    stages: [ { type: 'kill', kind: 'crab', n: 4, text: 'Clear Gloom Crabs from the port' },
              { type: 'talk', npc: 'tam', text: 'Tell Old Tam the quay is safe' } ] },
  { id: 's4', title: 'The Obelisk Shadow', giver: 'zara', reward: { gold: 110, xp: 60 },
    stages: [ { type: 'reach', x: 3980, y: 980, text: 'Reach the Sunspire Obelisk' },
              { type: 'talk', npc: 'zara', text: 'Report back to Zara' } ] },
  { id: 's5', title: 'Wolves at the Lake', giver: 'haldor', reward: { gold: 100, xp: 65 },
    stages: [ { type: 'kill', kind: 'wolf', n: 4, text: 'Drive off the Frost Wolves' },
              { type: 'talk', npc: 'haldor', text: 'Warm up at Haldor\u2019s lodge' } ] },
  { id: 's6', title: 'Glowcaps for Mother Vess', giver: 'vess', reward: { gold: 90, xp: 60 },
    stages: [ { type: 'collect', item: 'glowcap', n: 4, text: 'Gather Glowcaps in Mirefen' },
              { type: 'talk', npc: 'vess', text: 'Bring the Glowcaps to Mother Vess' } ] },
  { id: 's7', title: 'Thorns in the Weald', giver: 'fenwick', reward: { gold: 85, xp: 55 },
    stages: [ { type: 'kill', kind: 'sprite', n: 5, text: 'Thin the Thorn Sprites' },
              { type: 'talk', npc: 'fenwick', text: 'Report to Fenwick' } ] },
  { id: 's8', title: 'A Parcel for the Captain', giver: 'tam', reward: { gold: 65, xp: 40 },
    stages: [ { type: 'talk', npc: 'tam', text: 'Collect the parcel from Old Tam' },
              { type: 'talk', npc: 'sella', text: 'Deliver it to Captain Sella' } ] },
  { id: 's9', title: 'Crystal Fever', giver: 'orin', reward: { gold: 130, xp: 80 },
    stages: [ { type: 'kill', kind: 'golem', n: 3, text: 'Shatter the Crystal Golems' },
              { type: 'talk', npc: 'orin', text: 'Tell Orin the mine is quiet again' } ] },
  { id: 's10', title: 'Embers on the East Road', giver: 'sable', reward: { gold: 120, xp: 75 },
    stages: [ { type: 'kill', kind: 'imp', n: 4, text: 'Clear Ember Imps from the east road' },
              { type: 'talk', npc: 'sable', text: 'Report to Sable at her campfire' } ] },
  { id: 's11', title: 'Scorpions in the Silk', giver: 'zara', reward: { gold: 105, xp: 65 },
    stages: [ { type: 'kill', kind: 'scorpion', n: 4, text: 'Drive Dune Scorpions from the oasis' },
              { type: 'talk', npc: 'zara', text: 'Collect Zara\u2019s thanks (and her coin)' } ] },
];

export const ACHIEVEMENTS = [
  { id: 'first-steps', name: 'First Steps', desc: 'Leave Emberfall and enter another region' },
  { id: 'explorer', name: 'Vale Explorer', desc: 'Visit all 8 regions' },
  { id: 'shard-10', name: 'Shard Hunter', desc: 'Collect 10 Star Shards' },
  { id: 'shard-30', name: 'Shard Keeper', desc: 'Collect 30 Star Shards' },
  { id: 'shard-48', name: 'Constellation Complete', desc: 'Collect all 48 Star Shards' },
  { id: 'slayer-25', name: 'Monster Slayer', desc: 'Defeat 25 monsters' },
  { id: 'slayer-75', name: 'Vale Legend', desc: 'Defeat 75 monsters' },
  { id: 'wealthy', name: 'Well Travelled, Well Paid', desc: 'Hold 500 gold at once' },
  { id: 'rider', name: 'Horse, Sail & Steam', desc: 'Ride all 3 kinds of vehicle' },
  { id: 'quest-6', name: 'Friend of the Vale', desc: 'Complete 6 quests' },
  { id: 'crafter', name: 'Master of the Forge', desc: 'Craft 5 items' },
  { id: 'dawnbringer', name: 'Dawnbringer', desc: 'Complete the main story' },
  { id: 'blade-dancer', name: 'Blade Dancer', desc: 'Land an 8-hit combo' },
  { id: 'hearth', name: 'Hearth & Home', desc: 'Rest at a campfire' },
];

export const ITEMS = {
  potion:   { name: 'Healing Potion', icon: '🧪', desc: 'Restore 60 HP (Q)', price: 25 },
  elixir:   { name: 'Star Elixir', icon: '✨', desc: 'Restore full HP & stamina', price: 70 },
  moonherb: { name: 'Moonherb', icon: '🌿', desc: 'Glows faintly after dusk', price: 8 },
  glowcap:  { name: 'Glowcap', icon: '🍄', desc: 'A mushroom with its own lantern', price: 10 },
  iron:     { name: 'Iron Ore', icon: '⛏️', desc: 'Heavy, honest, forge-ready', price: 14 },
  shard:    { name: 'Star Shard', icon: '⭐', desc: 'A piece of the fallen star', price: 0 },
};

export const SHOP = [
  { item: 'potion', price: 25 },
  { item: 'elixir', price: 70 },
  { item: 'moonherb', price: 12 },
  { item: 'glowcap', price: 15 },
  { item: 'iron', price: 20 },
  { gear: 'sword', price: 150, name: 'Upgrade Sword (+8 damage)' },
  { gear: 'armor', price: 150, name: 'Upgrade Armor (+25 max HP)' },
];

export const RECIPES = [
  { id: 'r-potion', name: 'Brew Healing Potion', needs: { moonherb: 2 }, gives: 'potion' },
  { id: 'r-elixir', name: 'Brew Star Elixir', needs: { moonherb: 1, glowcap: 1, shard: 1 }, gives: 'elixir' },
  { id: 'r-sword', name: 'Forge Starsteel Sword', needs: { iron: 3, shard: 2 }, gear: 'sword' },
  { id: 'r-armor', name: 'Forge Starsteel Armor', needs: { iron: 4, shard: 2 }, gear: 'armor' },
];

export const VEHICLE_KINDS = [
  { id: 'horse', name: 'Horse', speed: 430, desc: 'Fast on land, loves apples' },
  { id: 'boat', name: 'Sailboat', speed: 400, desc: 'Crosses lake and sea' },
  { id: 'cart', name: 'Steam Cart', speed: 520, desc: 'Fastest on roads' },
];

export const VEHICLES = [
  { kind: 'horse', name: 'Biscuit', x: 2680, y: 1920 },
  { kind: 'horse', name: 'Juniper', x: 1240, y: 1420 },
  { kind: 'boat', name: 'Merry Gull', x: 4080, y: 3160 },
  { kind: 'boat', name: 'Lake Lark', x: 2280, y: 2620 },
  { kind: 'cart', name: 'Kettle', x: 2860, y: 2020 },
  { kind: 'cart', name: 'Emberline', x: 3560, y: 2180 },
];

// Roads connect the settlements; the steam cart is fastest on them.
export const ROADS = [
  [[2400, 1980], [1900, 1700], [1400, 1400], [1180, 1320]],
  [[2400, 1980], [2420, 1500], [2420, 900], [2420, 680]],
  [[2420, 900], [1900, 700], [1420, 640]],
  [[2400, 1980], [3000, 1700], [3560, 1400], [3780, 1240]],
  [[2400, 1980], [3000, 2100], [3560, 2180], [3820, 2080]],
  [[2400, 1980], [2900, 2500], [3400, 2900], [3720, 3080]],
  [[2400, 1980], [1800, 2400], [1300, 2750], [980, 2920]],
  [[1180, 1320], [1200, 2100], [1300, 2750]],
];

// Buildings: x, y, w, h, roof colour, label (label optional).
export const BUILDINGS = [
  [2280, 1780, 120, 92, '#a84a3c', 'Inn'], [2480, 1760, 104, 84, '#8a5a34', ''],
  [2180, 1940, 96, 80, '#5c7a9e', 'Bakery'], [2560, 1960, 118, 90, '#7a4a2c', 'Forge'],
  [2260, 2100, 100, 82, '#4a8a5c', 'Herbalist'], [2460, 2140, 108, 86, '#b84a6e', ''],
  [2100, 1820, 88, 76, '#c49a3c', ''], [2660, 1820, 92, 78, '#6e5a9e', 'Stable'],
  [2140, 2240, 96, 80, '#8a6a4a', ''], [2620, 2240, 100, 82, '#4a6a8a', ''],
  [1040, 1240, 92, 78, '#3c6a44', 'Ranger Hut'], [1240, 1160, 84, 72, '#5d8a4a', ''],
  [3680, 1160, 96, 80, '#c46a8a', 'Oasis Stall'], [3860, 1300, 88, 74, '#d8a04a', ''],
  [1240, 540, 118, 90, '#8a3c2c', 'Aurora Lodge'], [1460, 480, 84, 72, '#6e7a8a', ''],
  [860, 2860, 90, 76, '#4a5c3c', 'Witch Hut'], [1060, 2980, 80, 68, '#5d7a52', ''],
  [3560, 2920, 104, 84, '#2c4a6e', 'Harbour Office'], [3760, 2860, 96, 80, '#c47a3c', 'Fish Market'],
  [3480, 3080, 92, 78, '#7a5c8a', ''], [3900, 3120, 88, 74, '#4a8a9e', 'Sail Loft'],
  [2320, 760, 88, 74, '#b48ce0', 'Observatory'], [3420, 2140, 92, 78, '#6e5a3c', 'Cart Shed'],
  [3640, 3220, 90, 76, '#4a7a8a', 'Chandlery'], [2280, 2360, 94, 78, '#7a5c8a', ''],
  [1340, 1560, 86, 72, '#5d8a4a', ''], [3980, 1420, 84, 70, '#c49a3c', ''],
];
