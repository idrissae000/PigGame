
## Art Pipeline (added 2026-12-28 00:31)
- Meshy API key is in .env as MESHY_API_KEY (Premium plan active, 4000 credits/mo). Use it to generate 3D models/textures for characters, enemies, props via the Meshy API (text-to-3D / image-to-3D).
- Blender installed via Steam at: C:\Program Files (x86)\Steam\steamapps\common\Blender\blender.exe
  - Use Blender in background/headless mode (blender -b) for any mesh cleanup, retopology, export to glTF/GLB for the web game.
- Suggested flow: generate base model with Meshy API -> download result -> Blender headless script to clean up/decimate/export as .glb -> import into game assets folder.
- If Meshy API calls fail or credits run low, fall back to placeholder primitives (boxes/capsules) and keep building gameplay; don't block on art.

## Art/Voice Pipeline - HOLD (update 2026-12-28 00:38)
- Do NOT generate real 3D models via Meshy API yet, and do NOT integrate ElevenLabs for voices yet.
- Obi wants to give real creative direction first (specific character/enemy/prop ideas, voice casting) before we spend API credits.
- For now: keep using placeholder primitives/geometry for all characters, enemies, props, and keep using placeholder/no-op audio for voice lines (text/captions are fine, or silence/beep placeholders).
- Meshy API key (.env MESHY_API_KEY) and Blender install are ready and waiting - just don't use them for real generation until Obi says go.
- ElevenLabs integration for voiced lines (propaganda broadcasts, enemy barks, etc.) is planned for later, once Obi connects it - don't build real TTS calls yet, just leave hooks/stubs so it's easy to wire in later.
- Keep building everything else (gameplay, levels, systems) at full speed with placeholders.

## Build notes (solo game, Phases 1-7)

### Running it
- `npm install`, then `npm run dev`. `npm run build` writes `dist/`.
- `?debug` in the URL exposes `window.game` in the console (`game.loadStage('c3_fahad')`, `game.player.god = true`, ...).
- Progress is in localStorage: `undead-siege.save` and `undead-siege.settings`.

### Where things are
- Numbers and dialogue are data: `src/player/weapons.json`, `src/player/characters.json`, `src/enemies/*.json`, `src/economy/*.json`, `src/bosses/bosses.json`, `src/propaganda/*.json`, `chapters/chapter-0N.json`.
- Each stage is an object with `build(s)` (geometry) and an async `run(s)` (script) that returns the next stage id. The list is in `src/story/stages.js`.
- Cutscenes are JSON steps played by `src/cutscenes/sequencer.js`; the step types are listed at the top of that file.

### Swapping in real art and voices
- Characters are built by `Actor` in `src/enemies/models.js` from the `model` blocks in the JSON. Gameplay only touches `actor.pose`, `actor.speed`, `actor.root`, `actor.flash()` and a few named bones, so a GLB-backed class can replace it.
- First-person weapons: `src/player/viewmodels.js`. Surfaces: `src/engine/materials.js`.
- Voices are a stub. Lines show as captions and announcements add a PA chime. Every cutscene, bark and PA line calls `audio.speak(text, { who, kind })`; set `audio.voice = { speak, stop }` to connect a provider.
- Nothing has been generated with Meshy or ElevenLabs, per the HOLD above.

### Assumptions where the brief was silent
- Added a jump, a starter pistol, knife/shiv and carbine, 1.5x headshots and slow health regeneration.
- Level thresholds are 350 and 1,000 XP. An ammo refill costs 250 bacon. Ability cooldowns were my values, since halved.
- After the friends' ping there is a 10-minute rescue clock. Curing a friend costs one Level 2 Cure (one is given free). The last unsacrificed friend cannot be cured, because the story needs a sacrifice.
- Someone playing as Saad, Abdullah or Burger has only two friends to find, so they cannot earn Savior or buy The Blade of Zelda in that run.
- Lore Hunter counts the 12 posters and 3 story broadcasts, not the random PA lines.
- Fahad: 18,000 health, then 34,000. `tempo` in bosses.json (1.7, then 2.1) speeds up every windup, recovery, cooldown and animation; attack numbers are written at tempo 1. Lunges and throws lead a moving target (`lead`). Belly Slam does 180 damage, 280 in phase 2 (of 1000 health), and only a parry stops it. Boss windups and attack frequency are my values.
- Brutes are melee with a charge. Hard mode adds 28% enemy damage.
- Ctrl is crouch, so Ctrl+W can close the tab: the game asks before leaving, and C also crouches.

### Balance and features pass (2026-12-28, overrides the brief)
- Player health is 1000. Armor, overshield potions and regeneration were scaled to match; old saves are migrated (save `v: 2`). Enemy damage is lower outright. Boss numbers went up, but take a smaller share of health than before.
- Living enemies are capped at 72 (`LIMITS.hostiles`). Only the nearest 24 get a full model; the rest are drawn in one instanced call by `src/enemies/crowd.js` but still think, move and take damage. Do not raise `enemiesDrawn` without checking GPU load.
- Kill-all objectives use `s.clearArea()`: fixed total, on-screen countdown, last five marked, stuck enemies moved within reach. Use it instead of a bare `cleared()`. The assault saves progress per fight (`flags.siege`). The chapter 1 plaza is still a scripted loss, now with a timer.
- Ability cooldowns halved. Nate's Jacket: 10 s invincible, 15 s ice weapons (1.5x damage, slow). Lucky Bastard hits every hostile except bosses, and refunds the flip if nobody is in range.
- Hand of Doom needs no kills: left click punches, hold right click for the blast.
- Parrying a melee hit stuns the attacker for 3 s (ranged 2 s, bosses 1.5 s), opens it to 1.5x damage and staggers enemies within 3.5 m (`onParried`).
- Finale: set in a new, larger base (`src/story/fortress.js`), four fights, about 170 enemies. Elite types used only there: razor, bulwark (front shield: flank, blast, or stun it), grenadier, gunner, champion.
- Finale allies: every playable character except the player, the one sacrificed and any who were lost. Obi, Abdul and Hamzah are never in danger, so they always come. Kits and `SHARE` / `BOSS_SHARE` (how much of their damage counts) are in `src/story/allies.js`.
- V switches first / third person (`src/player/body.js`, `Player.chaseCamera`). Shots go where the crosshair points.
- Respawning gives 3 s of invulnerability (`player.invulnT`).
- Cutscene camera: `orbit`, `fovTo`, `hold`, `stand`, and automatic cuts between angles on the speaker (`src/cutscenes/angles.js`).
- 16 more easter eggs are data in `src/story/eggs.json`.

### Not done
- Phase 8 (multiplayer) is not started. The brief makes it a separate phase.
- Difficulty and sound have not been judged by a person. Testing was automated, mostly with god mode on.

## World pass (terrain, side bases, side quests)
- **Terrain**: `src/engine/terrain.js`. A stage calls `level.terrain(heightFn, surfaceFn)` before placing anything. The same height grid is used for drawing, walking, shooting and navigation. `world.ground(x, z)` gives the height (0 on stages without terrain). Props find their own footing; wrap custom geometry in `level.at(x, z, fn)`.
- **City**: `src/story/outskirts.js` has the hills north and west of the city, dirt roads, craters, heaves, the park and the fallen tower. The map runs from -210 to 100 on both axes.
- **Side bases**: `src/story/raids.js`, seven of them, one entry each in `RAIDS` (garrison, stash, rewards) plus a builder in `BUILD`. Saved in `flags.raids`.
- **Side quests**: text and places in `src/story/sidequests.json`, behaviour per `kind` in `src/story/side.js`. Saved in `flags.sideDone`, `sideOn`, `sideGot`. Timed quests restart after a reload, the others carry on.
- **Supply drops**: `runEvents` in `side.js`, roughly every one to two minutes.

## Cutscene pass
- Actors turn and walk with easing in `Stage.updateActor` (`moving {x, z, speed, yaw?, through?}`, `turnTo`). Never set `root.rotation.y` or `root.position` of someone on camera; if a character has to be swapped, do it behind a fade, a closed door or an effect.
- Everyone in a scene looks at the speaker (`actor.lookAt`). Enemies and allies in the background keep breathing (`Game.breathe`).
- `src/cutscenes/gore.js`: `behead()` and `bloodPool()`. The sacrifice (`city.execution`) is shown in full. The body stays in the city, also after a reload; the head goes to John Human.
- New shot option `follow: 'actor'`: the camera moves with someone. Used by the squad's walk to the gate (`march` in `chapter3.js`).

## Finale squad
- John Human, Trevor.exe, the Joker and John Armor always join from the assault to Fahad (`SQUAD` in `src/story/allies.js`), next to every playable character still alive. Up to nine allies.
- `KITS` says who somebody is and how they shoot. `ABILITIES` is the pool of every ability; `use` in a kit picks one. The Joker has `use: 'random'`, so any new entry in `ABILITIES` becomes his too.
- John Human lifts (`telekinesis`) and throws (`carry`). While `enemy.lifted` is set, the enemy's own brain is off. Bosses and anything `heavy` cannot be lifted and get a slab of road thrown at them instead.
- Trevor.exe flies (`kit.fly`, limited by ceilings) and fires `beam`. John Armor has the minigun and takes about 40% less damage than the others.
- With more than six allies each one's damage is scaled down (`crowdMul`), so the squad does not win the fight alone.

## The war (assault)
- `src/enemies/vehicles.js`: `Tank` and `Heli` extend `Enemy`, with their own body (`Machine`, 2 or 3 meshes), hit box and behaviour. Stats are in `enemies.json`. `s.spawn('tank', x, z, { yaw, route })` works like any other enemy.
- Tank: armour takes 60% off small arms from the front and sides. Explosives do 1.5x, and hits from behind do full damage. A ring marks where the shell lands. It drives `route` without pathfinding, so check a new route for a clear 4 m wide lane.
- Gunship: circles the player about 15 m up. Guns with a red aiming line, or three marked rockets. Shot down, it falls and explodes.
- `src/story/war.js` adds guns on the skyline, tracers, and marked shells near the player during fights. Shells never land under a roof.
- Every elite type now appears in all four fights; tanks and gunships are placed in `FIGHTS` in `chapter3.js`.

## Fahad
- 54,000 health, then 102,000. Swing damage 180, then 320. Every other attack was doubled too.
- 14 attacks. New: `hook`, `bullrush`, `whirl`, `quake`, `summon`, and in phase 2 `carcasses` and `furnace`. Numbers in `bosses.json`, behaviour in `boss.js`.
- `"cycle": true` makes `pick()` favour whatever has gone unused longest and rules out the last two, so he goes through the whole kit.
- Attack times are divided by `tempo` (1.7, then 2.1). Check anything that chases or turns against the player's 5 m/s walk and 8 m/s sprint after that.
- A jump peaks at 0.98 m, so "jumped over it" checks must use a low height (0.3).
