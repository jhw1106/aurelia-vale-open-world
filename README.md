# Aurelia Vale — an open-world adventure

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/jhw1106/aurelia-vale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/jhw1106/aurelia-vale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**A fallen star. Eight regions. One gate that must not open.**

Aurelia Vale is an original open-world adventure that runs entirely in your
browser — no build step, no downloads, no network requests. Cross a
4800×3600 world on foot, horseback, sailboat and steam cart; follow a
4-chapter main story to the Ashen Gate; and help the Vale's townsfolk along
the way.

**New in v3 — polish, not bloat:** a first-30-seconds tutorial checklist with
a pulsing guide arrow to your objective, a compass strip with a gold ◆
objective marker, full touch controls (virtual joystick + action buttons),
a gentle synthesised ambient score under the sound effects, chapter cards
between story acts, a proper ending celebration when dawn returns, lantern
glow after dark, golden dust by day, low-health warnings and a saved
indicator.

![Aurelia Vale title screen](screenshots/1-title.jpg)

![Emberfall Town at dusk](screenshots/2-cover.jpg)

## What's in the Vale

Every number below is read from the game data itself — the title screen
counts the same tables the game runs on.

- 🗺️ **8 regions** — Emberfall Town, Verdant Weald, Sunspire Dunes, Frostmere
  Peaks, Mirefen Hollow, Coralstrand Port, Ashen Wastes, Starfall Highlands
- 📜 **15 quests** — a 4-chapter main story plus 11 side quests, with a quest
  journal, tracker, gold route line and objective markers from the first second
- 🧑 **16 townsfolk** with names, roles and dialogue; 3 run shops, 1 runs a forge
- ⭐ **48 Star Shards** to collect, plus Moonherb, Glowcaps and Iron Ore
- 👹 **7 monster kinds** (85 monsters in the world, including the Cinder
  Warden boss) — thorn sprites, frost wolves, dune scorpions, mire lurkers,
  ember imps, gloom crabs and crystal golems; chain **combos and crits**
  against telegraphed, dodgeable strikes
- 🏛️ **10 landmarks** — clocktower, lighthouse, obelisk, Heart Tree, Witch
  Tree, Ashen Gate, Starfall Shrine, Crystal Arch, Aurora Lodge, Drowned Bell
- 🐎 **3 vehicle kinds** (6 vehicles) — horses for land, sailboats for lake
  and sea, steam carts that fly along roads
- 🔥 **10 campfires** on the roads between regions — rest to heal, pass time
  and set your waking point
- 🏆 **14 achievements**, levelling, gear upgrades, crafting, a full
  day–night cycle (8 minutes a day) and regional weather: rain, snow,
  sandstorms, swamp fog and drifting embers, under drifting cloud shadows
- 💾 Autosaves to your browser; continue from the title screen
- 🔊 Synthesised WebAudio sound effects (mutable with N); a minimap, big map
  with route line, region discovery banners and a living quest tracker

![Crystal golems in the Starfall Highlands](screenshots/3-crystal-golem.jpg)
![The map of Aurelia Vale](screenshots/4-world-map.jpg)

## How to play

Serve the `game/` folder with any static server and open it in desktop Chrome:

```sh
npx serve game        # or: python3 -m http.server -d game
```

| Keys | Action |
| --- | --- |
| WASD / arrows | Move (you can swim, slower) |
| Shift / Space | Sprint / dodge roll |
| Mouse click / J | Swing your sword toward the cursor |
| F | Talk — accept and hand in quests, open shops |
| E | Mount / dismount a horse, sailboat or steam cart |
| Q / R | Healing Potion / Star Elixir |
| G | Rest at a campfire (heal, pass time, set waking point) |
| M · L · I | World map · quest journal & achievements · satchel |
| P · N · H | Save now · mute · help |
| Touch | Drag left half to move (push far to sprint) · tap right half / ⚔ to attack · 💬 talk/ride |

## Project layout

- `game/index.html` — the page shell (Canvas 2D, system fonts, no assets)
- `game/src/data.js` — regions, townsfolk, quests, monsters, items, recipes
- `game/src/world.js` — terrain, biomes, props, landmarks, character art
- `game/src/main.js` — game state, combat, quests, weather, HUD, panels, save
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — four real renders of the game (cover first)

Run the hand-in locally with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE). All names, art, dialogue and music cues are
original to this game; every visual is drawn in code and every sound is
synthesised with WebAudio.

<sub>Entered on [make.fun](https://make.fun/?ref=51x3fk71&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
