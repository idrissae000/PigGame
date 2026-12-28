# Undead Siege — Build Brief

A small browser-based first-person wave-shooter with a linear story, in-engine cutscenes, named characters, and a dark-comedy premise played completely straight. Built for a small friend group. Solo-playable now; shared co-op is a planned later phase.

---

## 1. Premise

King Yoshi, leader of a pig-hybrid faction, created a serum ("Pignosis") that turns humans into pig-hybrids ("Humanoids"). He frames this as justice for generations of human cruelty toward pigs (factory farming, slaughter). The player and friends are the human resistance trying to stop him, cure the infected, and reach the gas dispenser that spreads his serum city-wide.

**Tone**: Played dead serious despite the absurd premise (a group joke where the friends call each other "pigs" made literal) — the irony is the point. Yoshi is built up as a terrifying unseen threat through propaganda, then revealed as a small, pathetic figure hiding behind a screen.

## 2. Playable Characters & Abilities

Playable: **Obi, Abdul, Hamzah**. Also playable instead of the default three if the player chooses: **Saad, Abdullah, Burger** (see Story — these three are otherwise NPCs who get infected and must be saved/sacrificed).

All characters share identical base combat stats — differences are in ability and personality/dialogue only.

| Character | Ability Name | Effect |
|---|---|---|
| Obi | Nate's Jacket | Puts on a jacket, creates a 30m cold radius around him — enemies move and attack 75% slower |
| Abdul | Lucky Bastard | Coin flip: heads = airstrike on every Pig within 50m (not bosses); tails = Abdul takes 25% of current HP as damage |
| Hamzah | You're a Joke Dawg | Transforms into "the Joker," gains an LMG with unlimited ammo for 60 seconds |
| Saad | The Predator | Equips "The Ginger Hose" — fires 20 rounds at 1000 dmg each; kills cause a 3m explosion dealing 50% of the hit's damage to nearby enemies |
| Abdullah | The Wolf's Breath | Supersonic burp — stuns all enemies in a 50m radius |
| Burger | Ralph | Summons a horse (30s) — can trample enemies and attack with a polo club while mounted |

All abilities are limited by a **cooldown timer** (not a resource cost). Exact cooldown lengths TBD during implementation/balancing — treat each as a meaningful "use it well" cooldown (minutes, not seconds), tune in playtesting.

## 3. Story — Full Arc (3 Chapters)

### Chapter 1 — Outbreak / Introduction
1. Player drops into an already-overrun area; basic combat training happens in-fiction as you fight through it.
2. Player gets overpowered and knocked out.
3. **Trevor** saves the player, drags them to his bunker.
4. Player wakes up first-person (blinking), Trevor is slapping them awake.
5. Trevor explains: King Yoshi, the serum, and that his friends **Michael and Franklin** were captured.
6. While explaining, Trevor brews a cure on-screen — this is the player's tutorial introduction to curing. He hands it over; it cures the player's own mid-stage Pignosis.
7. A pig named **Fahad** addresses the bunker from outside: come out or be met with force.
8. **Player choice**: go outside, or don't. Either way — outside: knocked out on exit; refuse: base gets blown up, knocked out anyway. Both lead to blackout → Chapter 2.

### Chapter 2 — Escape, HQ, and the First Missions
1. **Cutscene, interactive dialogue**: Fahad interrogates the player — "who do you work for?" Three options:
   - Spit in his face → Fahad slaps the player
   - "I work for Joker" → Fahad visibly scared, calls it a bluff
   - "Fuck you" → Fahad gets angry, threatens the player
   - In all three: a pig assistant interrupts — King Yoshi needs Fahad — he reluctantly leaves.
2. **John Pork** (a good pig) frees the player, gives escape directions (hallway, left, first right), is clearly scared/hurried. Player can ask about Trevor — John Pork only says "I'm so sorry" (Trevor's fate stays **ambiguous** for the rest of the game).
3. **Stealth escape sequence**: still within the guarded base radius. Crouch, throw objects to lure sound-reactive enemies, backstab takedowns from behind if undetected, loot weapons off bodies. Objective: reach the marked waypoint/exit.
4. **HQ hub**: high-tech area with vendors (The Joker, Trevor.exe, John Armor — full stock in Section 5). Currency is **bacon**, dropped by enemies. Gear is gated by player level and/or story-save unlocks.
5. **John Human** briefs the mission: reach Yoshi, kill him, and deliver a cure into his gas dispenser (the same device he uses to spread the serum). This master cure is one-of-a-kind, can cure any infection stage, cannot be made yet — the player must gather its components. **It can only be used in the finale.**
6. Player also learns (via dialogue) that **Saad, Abdullah, and Burger are missing** (whichever of these three the player isn't currently playing as). John Human wants them found too — **optional, time-limited**: find them before too long, or they become boss fights later. **They cannot actually be located until after John Human activates their last-known ping (see step 8)** — before that, the open map doesn't contain them. Finding and saving **2 of the 3** (you must sacrifice one regardless) earns a hidden achievement.
7. **Open-world segment**: post-apocalyptic metropolis — grey, raining, fires, destroyed buildings, bodies. Fight Pigs, explore, collect bacon/loot.
   - **Mission A**: Retrieve the cure base potion from a lightly-guarded Pig base (watchtowers, snipers, ground troops). Sneak or brute-force in; picking up the potion triggers a motion sensor/alarm — fight your way out.
   - **Mission B**: Retrieve the Water of Life from a heavily-guarded "Piggie Bank." John Human supplies C4 to blow the vault.
8. John Human says the last ingredient is a **humanoid head**. He activates the last-known ping for the 2 (or fewer) missing friends not currently played. Player **chooses which one to sacrifice** (the other(s), if saved in time, are spared). Short fight at their location, then an emotional beheading scene. Deliver the head to John Human — the team begins creating the serum.

### Chapter 3 — The Finale
1. Cure is ready. Prep phase: free roam, farm kills/potions/levels/gear.
2. Player tells John Human to begin the final push. En route: **John Pork's head on a stake** (player: "ah fuck, poor guy").
3. Assault on Fahad's original base — now on extremely high alert, heavily guarded. Fight through multiple enemies to reach the building.
4. **If Saad/Abdullah/Burger were not saved**: encountered here as mini-bosses (see Section 6). **If saved**: they fight alongside the player here instead.
5. **Fahad boss fight** (2 phases, see Section 6) — the friends you saved (or didn't sacrifice) are holding the line outside during this fight, not helping directly.
6. Post-fight: player asks where Trevor is. If the player spat in Fahad's face back in Ch.2, Fahad spits in the player's face here; otherwise he just laughs. Player then chooses: stab him, or blow his head off.
7. Player proceeds to a dark control room full of monitors/computers — a "supervillain lair." A small pig is sitting there. Player demands he turn around.
8. **Reveal**: King Yoshi is small, pathetic, crying, and begging for his life. Player, shocked: "YOU are Yoshi?" Yoshi reveals the dispenser's location.
9. **Player choice**: spare him ("No — death is far too easy for you") or kill him ("This is for John Pork and Trevor").
10. Player reaches the gas dispenser, deploys the cure. It disperses city-wide — cuts to the friends fighting outside as every Pig collapses and begins reverting to human. Player steps outside, sees it worked.
11. **Epilogue**: 3 months later, city rebuilt. Player visits **John Pork's grave** and delivers a reflective monologue (full text and branching logic in Section 8). Fade to black: "Thank You For Playing. Play again with other characters to explore different outcomes and easter eggs."

## 4. Core Gameplay Systems

### Controls
| Input | Action |
|---|---|
| WASD | Move |
| Mouse | Look |
| Left Click | Shoot |
| Right Click (hold) | Aim down sights |
| R | Reload |
| Shift (hold) | Sprint |
| Ctrl / C | Crouch (toggle) |
| E | Interact (cure, loot, vendor, pickup) |
| G | Throw (stealth lure object) |
| F (hold / timed press) | Block (held) / Parry (timed press negates damage entirely) |
| Scroll wheel | Cycle weapons |
| 1 / 2 / 3 | Direct select primary / secondary / melee |
| Q | Character ability (on cooldown) |
| Tab | Potion/cure quick-select wheel |

All bindings must be remappable in a Settings menu.

### Curing
Walk up to an early or mid-stage Humanoid, press Interact — automatically consumes a held Cure item from inventory (no manual equip step required; must be holding at least one).

### Parry
Hold F to block (reduces damage), time the press precisely against a telegraphed attack to fully parry (negate damage). Required for specific boss attacks (see Fahad's Belly Slam, Section 6).

### Stealth (Chapter 2 escape sequence)
Crouch to reduce detection. Throw objects to lure sound-reactive enemies away from a path. Backstab (melee from behind, undetected) for a stealth takedown. Looted weapons can be picked up from downed enemies.

### Economy
Currency: **Bacon**. Dropped by enemies (50-100 per kill, scaled by enemy type/level — Pig enemies also drop randomized ammo). Spent at HQ vendors (Section 5). Gear is gated by player level (1-3, XP-based) and/or story-save unlocks (noted per-item).

### XP / Leveling
3 total levels. Kills grant XP (suggested: 10 XP per Humanoid, 25 per Pig Guard, 50 per Brute/Sniper — tune during playtesting). Flat XP thresholds for L2/L3. Progress is account-wide, persists across chapters, no decay or reset.

### Potions
Held items, max 3 of any one potion type at a time. Can be bought pre-made (Trevor.exe) or crafted via potion-mixing (mixing system TBD in implementation — treat as an alternate, cheaper/harder path to the same Cure/buff items). Full list in Section 5.

### Death / Respawn
No permadeath. Dying respawns the player at the last checkpoint, keeping all bacon, XP/level, and unlocks — death costs time, not progress.

### Checkpoints
Auto-save at: chapter start, after each major mission beat (e.g. "retrieved cure base potion," "retrieved Water of Life"), and immediately before boss fights.

### Difficulty
Normal / Hard toggle. Hard = enemy damage increased ~25-30% over base stats below. (Single difficulty is also acceptable for an MVP — this is a nice-to-have.)

### HUD
Health/armor bar, ammo counter, bacon count, potion/cure quick-slot indicator (Tab wheel), ability cooldown icon, objective/wave tracker, crosshair that changes state when aiming down sights.

## 5. Vendors (HQ Hub)

All prices in Bacon. All potions cap at 3 held per type (standing rule across all potion types).

### The Joker — Weapons & Ammo

**Primary**
| Weapon | Unlock | Cost | Damage | Ammo | Fire Mode |
|---|---|---|---|---|---|
| BD-49 | Base, Level 1 | 1,000 | 250/shot | 30/mag, 300 reserve | Fully auto |
| Burger Blaster | Cure Burger (or default if playing as Burger) | 2,500 | 3,000/explosion | 6 total | Semi-auto, explosive |
| Laser Eyes | Level 3 (max) | 5,000 | 250/sec + 250/sec heat burn | Battery: 30s uptime, 60s recharge, no ammo | Fully auto |

**Secondary**
| Weapon | Unlock | Cost | Damage | Ammo | Fire Mode |
|---|---|---|---|---|---|
| Uzi | Base, Level 1 | 1,000 | 200/shot | 30/mag, 300 reserve | Fully auto |
| Abdullah Chips | Level 2 | 2,000 | 250/hit (instakill via mouth-shot choke, non-boss only) | 400 total | Fully auto (throw) |
| Red-Tipped Finger Blaster | Save/pick Saad | 2,500 | 250/sec + 50% slow (slime effect) | Battery: 30s uptime, 60s recharge | Fully auto |

**Melee**
| Weapon | Unlock | Cost | Damage | Range | Notes |
|---|---|---|---|---|---|
| Tismallah's Might | Save/pick Abdullah | 2,500 | 500/swing (unlimited swings), 2,000 lightning throw | 5m explosion on throw | Throwable every 15s |
| Hand of Doom | Level 2 | 2,000 | 350/hit | 1.5m | 15-kill charge → 10s of 1,000 dmg laser blasts |
| The Blade of Zelda | Save 2 of 3 friends | 3,000 | 500/swing | 3m | 20-kill charge → 20s of 3x damage, 2x swing speed |

### Trevor.exe — Potions

| Potion | Unlock | Cost | Effect | Duration |
|---|---|---|---|---|
| Level 1 Cure | Base | 500 | Cures early-stage Humanoid | Instant/consumable |
| Level 2 Cure | Level 2 | 1,500 | Cures mid-stage Humanoid (mixing is a cheaper/harder alt path) | Instant/consumable |
| Speed Potion 1 | Level 1 | 1,000 | +50% move/reload/attack speed | 15s |
| Speed Potion 2 | Level 2 | 1,500 | +75% move/reload/attack speed | 15s |
| Speed Potion 3 | Level 3 | 2,000 | +100% move/reload/attack speed | 15s |
| Damage Potion 1 | Level 1 | 1,000 | +50% damage | 15s |
| Damage Potion 2 | Level 2 | 1,500 | +75% damage | 15s |
| Damage Potion 3 | Level 3 | 2,000 | +100% damage | 15s |
| Health Potion 1 | Level 1 | 1,000 | Full heal + 25 temp overshield | 30s |
| Health Potion 2 | Level 2 | 1,500 | Full heal + 50 temp overshield | 30s |
| Health Potion 3 | Level 3 | 2,000 | Full heal + 100 temp overshield | 30s |

### John Armor — Body Armor (depletable — breaks and must be rebought)

| Armor | Unlock | Cost | Absorbs |
|---|---|---|---|
| Light | Level 1 | 1,000 | 25 dmg |
| Normal | Level 2 | 1,500 | 50 dmg |
| Heavy | Level 3 | 2,000 | 100 dmg |

## 6. Enemies & Combat Stats

### Player Base Stats
200 HP, 1.0x movement speed (multiplied by Speed Potion effects).

### Humanoids (infected civilians — can be saved at early/mid stage)
| Stage | Appearance | Behavior | HP | Damage | Attack Type |
|---|---|---|---|---|---|
| Early | Mostly human, visible spores, coughing/collapsed | Passive, non-hostile | N/A (rescue only) | N/A | None — cure with Interact |
| Mid | Pig snout, ears, round eyes; human body | Aggressive, easy fight | 500 | 25 | Melee only |
| Late | Adds pig hooves, very fat/bulky | Must be put down (not savable); slower but tankier | 1,000 | 50 | Melee only |

### Pigs (Yoshi's soldiers — separate from Humanoids; bipedal, not on all fours)
| Type | HP | Damage | Notes |
|---|---|---|---|
| Guard | 1,000 | 50 | Standard ground enemy, ranged weapon |
| Brute | 3,000 | 100 | Tougher subtype |
| Sniper | 500 | 150 (ranged) / 25 (melee fallback) | Fragile but high burst threat; stationed on watchtowers |

All Pig enemies drop 50-100 bacon (scaled by type/level) plus randomized ammo.

### Boss: Fahad (2 phases, Chapter 3)
**Phase 1** — 10,000 HP, 50 dmg base.
- Basic melee swing
- Lunge/grab (closes distance)
- Thrown weapon (ranged harassment)
- **Belly Slam** — arena-wide AOE, must be parried (F) or it hits
- **Vomit Attack** — 3-second telegraphed red zone, 100 dmg if standing in it when it resolves

**Phase 2** (triggers after Phase 1 defeat — Fahad injects himself with pig testosterone) — 20,000 HP (2x), 100 dmg base (2x). Arena stays the same. Retains all Phase 1 attacks, plus:
- Ground Slam series — 5m radius, 25 dmg each
- Thrown Food — 50 dmg direct, 25 dmg if parried/blocked

### Mini-Bosses: Saad / Abdullah / Burger (only if not saved in Ch.2)
All three share: 5,000 HP, 75 dmg base melee. Each also uses their own signature ability as a boss attack:
- Saad → The Predator (Ginger Hose: 1,000 dmg/hit, 20 rounds, 3m explosion on kill)
- Abdullah → The Wolf's Breath (50m stun burp)
- Burger → Ralph (mounted horse charge + polo club)

### King Yoshi
No combat encounter — pure cutscene confrontation (see Story, Ch.3 step 8-9). This is intentional: the entire game builds him up as a threat, and the lack of a fight is the punchline.

## 7. Achievements

1. **Mercy** — Spare King Yoshi
2. **No Mercy** — Kill King Yoshi
3. **Savior** (hidden) — Save 2 of the 3 possible friends
4. **The Hard Choice** — Complete the sacrifice/beheading scene
5. **Rebuilt** — Finish the game
6. **Chip Shot** — Land 10 mouth-shot instakills with Abdullah Chips
7. **Supercharged** — Trigger The Blade of Zelda's charge state 10 times
8. **Coin Flip** — Use Abdul's Lucky Bastard ability 25 times
9. **Flawless Fahad** — Beat Fahad without dying
10. **What Happened to Trevor?** (hidden) — Find the hidden clue about Trevor's fate (Easter egg #1)
11. **Lore Hunter** — Find all propaganda posters/broadcasts in one playthrough
12. **Max Level** — Reach Level 3
13. **Big Spender** — Spend a set total amount of bacon (TBD exact threshold)

## 8. Endings (Consequence-Tracked Epilogue)

Delivered as a single branching monologue, spoken by the player character while visiting **John Pork's grave** in the epilogue cutscene ("3 months later").

**Branch variables**: (A) number of friends saved — 0, 1, or 2. (B) Yoshi spared or killed.

**Base monologue** (branch points marked):

> "Three months. That's how long it took the city to stop smelling like smoke. Feels longer. Feels like no time at all.
>
> **[Branch A — 0 saved]**: "I keep thinking about the ones I didn't save. Not the ones I couldn't — the ones I didn't. There's a difference, and some nights I can't tell which one I was."
> **[Branch A — 1 saved]**: "I got one of them back. I tell myself that counts for something. Most days, it does."
> **[Branch A — 2 saved]**: "Both of them made it. I don't know if that makes me good at this, or just lucky. I'll take it either way."
>
> I used to think Yoshi was the monster in this story. Turns out the monster was just a guy with a microphone and a good enough reason to believe himself.
>
> **[Branch B — spared]**: "I let him live. Not because he deserved it — because dying would've been easy for him, and easy was never on the table for anyone else in this. Some nights I wonder if that was mercy or just a different kind of cruelty."
> **[Branch B — killed]**: "I didn't let him walk away from it. I don't regret that. I don't know if that's supposed to worry me."
>
> The city's rebuilding. People are people again, mostly. I still check the sky some mornings, half-expecting the sirens. They don't come.
>
> I guess that's what winning looks like. Quiet. Unfinished. Mine."

If the game is replayed as a different character (Saad/Abdullah/Burger instead of the default three), the "saved" variable adjusts accordingly (that character is no longer one of the missing/sacrificeable ones).

## 9. Propaganda System

Two layers:

### Scripted broadcasts (tied to story beats, escalating tone across chapters)
**Chapter 1 tier** (measured, framing injustice as policy) — e.g. "For generations, you called us filth... Pignosis is not a disease. It is a correction, long overdue, and long deserved."

**Chapter 2 tier** (defensive, paranoid, resistance acknowledged as a real threat) — e.g. "There is a group of humans moving through my territory claiming to carry salvation in a bottle. Do not believe them."

**Chapter 3 tier** (unraveling, direct, personal) — e.g. "I see you. I have seen you since the moment you walked out of that bunker... I am tired of you."

(Full speech-length scripts for all three tiers were drafted during planning — pull from conversation history/notes when implementing, expand as needed.)

### Ambient background loop (separate system — plays constantly during gameplay)
A rotating pool of shorter ambient PA lines (6 per chapter-tier drafted, expandable), played on a timer (~60-120s) through environmental speakers, random pick with no-repeat-until-pool-exhausted. Distinct from the scripted cutscene broadcasts above — this is atmospheric, always-on background noise.

## 10. Easter Eggs

1. Trevor's fate clue — garbled radio transmission in bunker ruins, never resolves the ambiguity
2. King Yoshi backstory fragment — torn journal/terminal entry humanizing him pre-reveal
3. John Pork shrine — early discovery of his body/grave (before the official Ch.3 cutscene) triggers a unique optional dialogue line
4. "The Pigs" wall — hidden graffiti room referencing the friend group's real inside jokes, framed as in-world resistance graffiti
5. GTA nod — a hidden room with 3 chairs and nothing else, referencing Trevor/Michael/Franklin ("the old crew")
6. Full broadcast collector bonus — find every propaganda line/poster in one playthrough → bonus cosmetic or short extra cutscene
7. Pacifist run acknowledgment — save both possible friends + spare Yoshi → unique extra line over the credits
8. Fahad's burner phone — found on his body, text thread with Yoshi shows Fahad was scared of him, not loyal — recontextualizes Fahad as another victim
9. The Bunker's hidden second cure — a well-hidden extra Level 1 Cure in Trevor's original bunker, as if left on purpose
10. Saad/Abdullah/Burger pre-infection voice logs — found before they're officially locatable, foreshadowing without letting you reach them early
11. "It's Called a Hustle" terminal — Joker-themed secret referencing him profiting off bacon-currency arms dealing during the apocalypse
12. Developer cameo room — joke room crediting the real-life friend group by name
13. King Yoshi's unsent broadcast — a more honest/vulnerable draft propaganda line found in his lair, contrasting his real, colder broadcasts

## 11. Suggested Project Structure

```
undead-siege/
  src/
    engine/        # renderer setup, loop, input, pointer lock, settings/keybinds
    player/        # controller, weapon, health, armor, abilities, parry/block
    economy/        # bacon, vendors, inventory, potions, leveling/XP
    enemies/        # Humanoid stages, Pig types, AI, spawner
    bosses/         # Fahad (2-phase), mini-bosses (Saad/Abdullah/Burger)
    cutscenes/      # sequencer, timeline data per chapter, dialogue choice system
    story/          # chapter definitions, dialogue data, consequence tracker, ending logic
    propaganda/     # scripted broadcast triggers + ambient background loop system
    ui/             # HUD, menus, subtitle renderer, potion/ability wheels
    assets/         # models (.glb), textures, audio
  chapters/
    chapter-01.json
    chapter-02.json
    chapter-03.json
  index.html
  package.json
```

Keep all story/dialogue/stat data **data-driven** (JSON/TS data files, not hardcoded in engine logic) — makes balancing weapons/enemies and editing dialogue fast without touching engine code.

## 12. Build Order Recommendation

1. Core shooter loop (movement, shooting, one enemy type, basic HUD) — confirm it's fun before anything else
2. Economy + leveling system (vendors, bacon, potions, armor) — these are mostly data-driven, quick to wire up once the loop exists
3. Full enemy roster (Humanoid stages, Pig types) with real stats from Section 6
4. Cutscene sequencer + Chapter 1 fully wired end-to-end (intro → bunker → Fahad standoff → blackout)
5. Chapter 2 (stealth mechanic, HQ hub, open-world missions, the sacrifice choice)
6. Chapter 3 (Fahad boss fight, Yoshi reveal/choice, ending branches, epilogue)
7. Achievements + easter eggs (can be layered in throughout, but polish pass makes sense near the end)
8. Multiplayer (separate phase — pick PartyKit/Supabase/Firebase/custom WebSocket once solo is fully playable and fun)

---

### Note on voice acting
Plan discussed: using AI voice cloning (e.g. ElevenLabs) on short clean voice samples from each friend to generate dialogue lines in their own voice, with their consent. Revisit once dialogue scripts are finalized — can be layered in after the core game and cutscene system work with placeholder/text-only dialogue first.
