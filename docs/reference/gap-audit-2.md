# PERCH gap audit 2: the current build against the reference

Owner: Game Director (#2), 12/12/2026, for D-EP-054 ("as close as you can … in aesthetics, gameplay and
functionality"). Build audited: `integrate/w5` at f3ce867 (lanes rework, zipline start, 21 sculpted birds, new
structures). The boundary is D-EP-002: mechanics, systems, pacing, feel and production quality may follow the
reference; names, characters, art, music, sounds, UI art and the exact map layout never do. Nothing below names or
copies the reference's heroes, items, places or wording.

## Sources

- **V1–V5:** the five videos of `feel-reference.md`, frames in `out/reference/<video id>/` (main checkout, git-ignored).
  Re-read for this audit: `HP8-yBieQK8` board, `t0020`, `t0100`, `t0600`, `t1380`, `burst-start`, `burst-lane`,
  `burst-teamfight`; `2M_Yf6EXdTs` `t0180`, `burst-early`; `7zjBAwpUeBU` `t1050`, `t2280`, `burst-zip`;
  `IXU64ax4IAY` `t0030`; `N77LqE8zTfQ` `t1800`.
- **V6 (new):** the user's Twitch VOD 2923707869, frames in `out/reference/twitch-2923707869/` (git-ignored, never
  committed). Length 7:34:16. 0:00–1:13 is talking and a break, the reference game runs from about 1:15 to **4:27
  (16,020 s)**, then the stream goes to a desktop (4:28:30) and **switches to the other game by 4:35**; nothing after
  4:27 is used. Frames used: the sparse timeline `t00600`–`t27000` (every 20 min) and `t04500`–`t17100` (every 5 min);
  match 2 in detail (clock 0:00 at video 1:56:05, Victory at about 33:20): `t06950`, `t06975` (pre-match room),
  `t07000`, `t07060`, `t07140` (2:59), `t07260`, `t07620` (10:32), `t07950` (16:02), `t08100`, `t08460` (24:32),
  `t08820` (30:32, Patron fight), `t08960` (Victory); later matches `t10200`, `t10500`, `t10800` (shop), `t11400`,
  `t12300`, `t13200`, `t13800`, `t14400`, `t15300` (Shrine siege), `t15600`, `t15840` (practice room, last reference
  frame), `t16020`, `t16110`, `t16320`, `t16500` (switch); bursts at 1 frame/s: `burst-t06965-*` (match 1:26–1:45,
  jungle traversal and a level-up), `burst-t07270-*` (5:10–5:28, a skirmish then a lane shop), `burst-t08090-*`
  (18:50–19:08, a roof drop into a team fight, death, death screen). The streamer's camera covers x 0–24 %, y 29–53 %
  and chat covers part of the bottom right, so the left-side feed and buff ledger are often hidden.
- **PERCH:** captures in this worktree's `out/gap2/` (git-ignored), 1920 × 1080 at the default Medium quality:
  `start-*` (Play as Shrike from tick 0 in real time, 0:00–2:04), `shop`, `bigmap`, `match-300`, `match-900` (and
  `-top`), `view-*` (fixed cameras at player height in a running match at 2:31), `practice-*`, `menu-heroselect`,
  `menu-play-3s` (the real menu → Play path), `lineup`, `map-top`, `match-150-high`. Scripts: `out/gap2-capture.ts`,
  `out/gap2-menu.ts`, `out/twitch-capture.ts`.
- **Telemetry:** `npm run sim -- --seed 3 --minutes 60` on f3ce867 (`out/telemetry/seed-3.json`), and the W5b Bot AI
  and W8 release-match numbers in STATUS.
- **Method limits:** Twitch played in installed Edge driven by Playwright with the cookie banner answered "reject";
  there was no sign-in wall or ad, and no file was downloaded. The adaptive stream reached 1080p after a few seconds;
  bursts are 1 s apart. PERCH's `?scene=match` shows initials instead of portraits in the top bar (the bar is built
  before the renderer); the real menu → Play path shows the portraits (`menu-play-3s`), so that is a capture artefact,
  not a gap. Audio was not compared.

## 1. What the reference does that this audit measured

| Measure | Reference | PERCH f3ce867 |
|---|---|---|
| Match start | hero select with bans, a loading card, then about 30 s in the base, beside its shop ("game starting" count, V6 `t06950`, `t06975`; V1 `burst-start` 0:08–0:14), then every hero rides a zipline out | Play → bird card → tick 0 on the lane's Updraft (`menu-play-3s`). The shop is not reachable before the ride |
| Zipline start | the hero is on the line at 0:16–0:18 and on foot in its own half of the lane by 0:20, before any contact (V1 `burst-start`) | the ride runs past the enemy Hawk to the enemy Heron: Shrike dies at about 0:20 and gives Dusk first blood (`start-25`, flags show the respawn at the gate at 0:40) |
| First item | bought before about 1:00 (V6: 679 → 269 in the wallet by 1:35, `t07000`, `t07060`) | bots' first purchase at 2:13–8:13 (seed 3, `itemsBought`); the human cannot buy until it reaches a stall |
| Net worth per hero, start purse included | 1.7k at 3:00, 8.7k at 10:32, 15.0k at 16:02, 25.4k at 24:32, 33.8k at 30:32 (V6 top bar); V1 7.6k at 10:00, 43k at 40:00 | 0.97k at 3:00, 2.5k at 10:00, 4.0k at 17:00, 5.2k at 23:00, 8.3k at 30:00, 11.8k at 40:00 (seed 3; Play at 15:01 shows 2.9k + 0.6k) — **about a quarter** |
| Level | 3 at 2:59, 13 at 10:32, 19 at 16:02, 27 at 24:32, 32 at 30:32 (V6 badges); V1 15 at 10:00 | 14–19 at 60:00 (seed 3); about 5 at 10:00 from the 400 + 50n cost curve |
| Max HP growth | ×1.12 at 3:00, ×2.0 at 10:32, ×3.05 at 16:02, ×3.8 at 24:32, ×4.8 at 30:32 (V6, 830 base) | Shrike +34 per level (580 → 614 at level 2, `match-900`); unchanged since G24 |
| Last hits | the lane is a last-hit contest from 1:00 (V1 `burst-lane`) | 7–47 last hits per hero in 60 min, median 14 (seed 3) |
| Towers | a won fight at 10:00 turns straight into a tower push (V1 `burst-teamfight`); a lane tower still stands under its shield at 16:56 (V5 `t1050`); a second-tier tower falls at 14:48 (V3) | first Hawk at 4:16, then 9:14, 9:21, 12:45; Herons at 24:43 and 27:14; first Shrine 29:29 (seed 3) |
| Match length | 33 min (V6 match 2), 38–41 (V1, V3, V5) | 34.5–53.5, median 46 (W5b, 20 seeds); 35.5–58.4 (W8); seed 3 on f3ce867 is **undecided at 60:00** |
| Death | screen desaturates, a damage recap opens, "shop and upgrade" is offered, count 33 s at about 19:00 (V6 `burst-t08090-14..18`) | overhead death camera and a big count (`start-25`); no recap; the shop is refused while dead (`items/index.ts` `shopZone`) |
| Light | night or deep dusk: dark blue-green ambient, warm windows, lamps and neon; effects are the brightest thing (every V6 frame, V1 `t0020`, `t0600`) | late golden hour: bright warm sun, saturated red roofs, lavender sky (`start-06`, `view-*`) — the style guide's choice (§10.1, §10.6) |
| Lane frame | 4–8 storey fronts, heavy overpasses, kerbs, stairs, vehicles and kiosks every few metres (V1 `burst-lane`, V6 `t07140`) | 1–2 storey terraces and halls, a timber bridge per lane, open paving and lawns, long plain isolation walls (`view-hedge-causeway`, `view-hollow`, `match-300-top`) |

## 2. G01–G30: status on f3ce867

**Done** means the fix in `feel-reference.md` is in and visible; **partial** means part of it is in or it is in but
undone by something else; **open** means nothing has changed.

| Gap | Status | Evidence |
|---|---|---|
| G01 Scoreboard strip | **Done** | `menu-play-3s`: rendered portraits, Seeds under each, clock, team pills, lead %, "Egg 10:00–10:30"; `hud-model.test.ts` (lead %, next window). Net worth shown excludes the start purse, unlike the reference |
| G02 Contextual objective bars | **Partial** | bars appear only near a structure (`hud-model.test.ts` "within 40 m"); but a compact objective strip (both Patrons, every lane's towers) stays on under the clock all match (`start-*`, `match-900`) |
| G03 Health gauge | **Done** | slanted gauge with 40 px numerals beside the bird (`start-00`); damage chunk hold 0.5 s / drain 0.4 s tested |
| G04 Ability row | **Partial** | round, bottom centre, cooldown inside, keys under (`practice-4-zone`); icons are text labels, not pictograms |
| G05 Stat badges and item grid | **Open** | bottom left shows "Lv 1 Seeds 600" only (`start-00`) |
| G06 Minimap | **Partial** | round, bottom right, zone name under it (`start-00`); content is a lane diagram, see N07 |
| G07 Ammo under the crosshair | **Done** | "24 / 24 rounds" under the crosshair (`start-00`) |
| G08 Kill feed and badge | **Done** | left-side feed (`match-300`), kill badge and streak callouts tested (`hud-model.test.ts`) |
| G09 Melee hint | **Done** | shows for a player's first minutes ever (fresh browser profile in every capture) and near claimables (tested) |
| G10 Contextual feedback | **Partial** | Seeds pop, status word, banners in (`hud-model.test.ts`); buff ledger, offscreen ally markers and edge hit pulse are not |
| G11 Shop flow | **Open** | three text columns, no icons, tabs, stat sheet or build view (`shop`); reference: tabbed icon cards, quick buy, build browser (V6 `t10800`, `t15840`, `burst-t07270-12`) |
| G12 Damage numbers | **Partial** | merge window 0.15 s (asked 0.3), size by hit kind not by amount, no on-screen cap (`ui/constants.ts`) |
| G13 Head level with the crosshair | **Done** | `CAMERA.shoulderUp` 0.15 (`sim/data/core.ts`) |
| G14 Small birds stay small | **Open** | `CAMERA.boomMin` still 2.6 |
| G15 Gun footprint | **Done** | `models.test.ts` "held-gun cap (G15)"; the gun sits at the body (`start-62-firing`) |
| G16 Ride and boost view | **Partial** | the screen-space speed lines meet the spec (`ride.test.ts`); but tall pale vertical bars about 12 px wide and 30–55 % of the height, some inside the central 50 %, stand in the view on every ride (`start-00`, `start-06`, `menu-play-3s`). Likely the Chimney shimmer shafts (`blockout.ts` §1.4) seen from the cable |
| G17 Effect value and colour | **Open** | the gun tracer is an opaque yellow wedge about 25 px wide at the gun (`practice-2-firing`); Briar Patch is still a translucent yellow box (`practice-4-zone`) |
| G18 Team identification at 40 m | **Open** | no 3v3 capture at 40 m exists yet; bars and names show on dummies only |
| G19 Lane framing and density | **Partial** | facades, bridges and props now line the lanes (`view-hedge-mid`, `view-pine-mid`); but fronts are 1–2 storeys, isolation walls run 20 m plain (`view-hedge-causeway`) and the middle of the map is lawn (`match-300-top`, `view-hollow`) |
| G20 Verticality in fights | **Partial** | bridges, causeways, a cutting and stairs (D-LEVEL-010); no 8–12 m roof drops beside lanes, roofs are pitched and unused |
| G21 Lighting mood | **Open** | golden hour by the style guide's choice (§10.6 says night needs an EP decision) |
| G22 Hero bots that fight | **Done** | damage to heroes 4.5k–28.5k per bot in seed 3; the first kill at about 0:20 (`start-25`) |
| G23 Starting purse | **Partial** | 600 Seeds (`economy.test.ts` G23), but the zipline start leaves no chance to spend it (N02) |
| G24 Max-HP growth | **Open** | per-level HP unchanged (580 → 614) |
| G25 Level-up rhythm | **Open** | about level 5 at 10:00 against 13–15 |
| G26 Respawn late | **Open** | `respawn` still 8 + 1.2 × min, cap 55 (`data/combat.ts`); V6 shows 33 s at about 19:00 against PERCH's 30.9 s |
| G27 TTK windows | **Partial** | lane column fits (feel-reference §6); mid and late are unmeasured, and at a quarter of the reference's net worth they cannot match |
| G28 Match length | **Open** | median 46 (W5b), seed 3 > 60 on f3ce867, against 33–41 |
| G29 Ride pose | **Open** | birds stand upright on the cable (`start-06`, `menu-play-3s`) |
| G30 Feed noise | **Done** | Brood Ward never reaches the feed (`feed.ts`, `hud-model.test.ts`) |

**Count:** 9 done (G01, G03, G07, G08, G09, G13, G15, G22, G30), 10 partial, 11 open.

## 3. New gaps the first audit missed

| Gap | What | Evidence |
|---|---|---|
| N01 Zipline start rides into the enemy | With no input the start ride carries the bird past the enemy Hawk to the enemy Heron, which kills it at about 0:20 (first blood to the enemy). Every new player who does not know the drop-off key loses the first minute | `start-12` (0:12, z −12), `start-25` (0:25, z +70, "Respawning in 3"); D-ARCH-035 "heading for the far end" |
| N02 No pre-match phase | No countdown in the base with the shop open, so the 600-Seed purse cannot be spent before laning, and bots buy late | V6 `t06950`, `t06975`; seed 3 first purchases 2:13–8:13 |
| N03 Economy at a quarter of the reference | Net worth, levels and item count all run at about 25 % of the reference at every checkpoint; last hits are rare | §1 table; seed 3 telemetry |
| N04 Tower and match pacing | The first Hawk falls at 4:16, yet the match stalls past 60:00; ends rely on the 25:00 Ward lift and +12 %/min structure damage (D-AI-010) that the reference does not need | seed 3 objectives; STATUS W5b |
| N05 Shop refused while dead | The reference offers shop and upgrade on the death screen; PERCH refuses any trade while dead | `items/index.ts` `shopZone` returns null when dead; V6 `burst-t08090-16` |
| N06 No death recap | The reference shows a damage recap by source on death; PERCH shows the count only | V6 `burst-t08090-18`; `start-25` |
| N07 Minimap is a diagram | No streets or building footprints; every camp shows a white seconds count and every Nest a white dot, so the map is noise by 5:00 | `bigmap`, `match-300`, `match-900-top`; reference minimap shows the city's blocks with lane colours and icons (V1 `t0600`) |
| N08 Placeholder units | Fledglings are faceted yellow blobs (`start-120`), the Roc is a white box at the Hollow (`view-hollow`) | the W6 creature and Roc art is unmerged (EP 21/11) |
| N09 Roc never contested | The Roc spawned at 20:00 in seed 3 and was never killed in 60 minutes | seed 3 objectives |
| N10 Hero select is text | Cards are names and roles; the reference shows portraits, splash art and a loading card | `menu-heroselect`; V6 `t06900` |
| N11 Ability and item pictograms | No icon for any ability or item anywhere in the HUD, shop or select screen | `start-00`, `shop` |
| N12 Bird held centred on the cable | While riding, the camera centres the bird and drops the shoulder offset; the reference keeps the hero left of centre on the line | `start-06` against V1 `burst-start` 0:18 |

## 4. The top 20, ranked by how much closer each makes PERCH

Type: **G** gameplay, **F** functionality, **A** aesthetics. Size: S (days), M (a wave), L (more than a wave).

| # | Gap | Owner area | Concrete change | Acceptance test | Size | Type |
|---|---|---|---|---|---|---|
| 1 | N03 economy pace (with G23) | Economy & Items, Balance | Retune income: fledgling values and wave size, the pod share, kill bounties, Thicket and Nest rewards and the level cost curve, so a bot match follows the reference's curve. Add `tools/pacing.ts` that reads 20 telemetry files and prints medians at checkpoints | 20 seeded normal-bot matches: median per-hero net worth (start purse included) 1.7k ±15 % at 3:00, 8k at 10:00, 15k at 16:00, 25k at 24:00, 33k at 30:00; median level 3, 13, 19, 27, 32 at the same marks (±2) | L | G |
| 2 | N01, N02 match start | Architect (core, physics), Items | A 30 s pre-match in the Roost: the clock runs from −0:30, the shop works, abilities are locked, then everyone is launched on their lane's Updraft. The start ride ends at the rider's own first station past its Hawk (auto-drop), never in the enemy half | e2e: a no-input Play bird is alive at 1:00 in its own half of its lane; it can buy an 800 item at −0:20; telemetry: all 12 bots own an item at 0:00 | M | F |
| 3 | N04, G28 tower pacing and match end | Objectives, Bot AI, Balance | Tune Hawk and Heron HP and backdoor protection against item-scaled damage from #1; make the Patron fight decide matches without the 25:00 Ward lift and damage ramp | 20 seeds: median first Hawk 8–14 min, first Heron 15–25, length median 33–40 min, none over 50, every match decided by the Patron | M | G |
| 4 | G19, G20 lane frontage and height | Level Designer, Environment Artist | Raise lane fronts to 3–6 storeys with dressed facades; break isolation walls with bays, doors and stalls; replace map-centre lawns with blocks, alleys and courtyards; add flat roofs with 8–12 m drops into each lane | `lanes.test.ts` extended: no plain wall run over 12 m visible from a lane; a prop or cover piece every 6–10 m; at least 3 roof drops of 8–12 m per lane quarter; median frontage height ≥ 10 m; the art rubric ≥ 3 against V1 `t0020` and V6 `t07140` | L | A, G |
| 5 | G21 lighting mood | Rendering & VFX, Technical Artist (EP decision first: the style guide rules night out) | A blue-hour preset: deep blue ambient, low or no sun, warm emissive windows on ≥ 30 % of facades, lamp pools, bloom on emissives; flock and effect colours stay brightest | Lane captures at the 8 `view-*` positions: environment mean value ≤ 35 %, birds ≥ 20 % brighter than their background, lit windows ≥ 30 %; side by side with V6 `t07140` and V1 `t0600` rubric ≥ 3 | M | A |
| 6 | G16, G17 effect readability | Rendering & VFX | Gun tracers as a 2–4 px bright core with a short trail; areas as a 3 px rim in the owner's colour with ≤ 25 % fill; hit sparks; remove or thin the tall pale shafts in the ride view | `vfx.test.ts`: tracer core ≤ 4 px at 10 m, area fill ≤ 25 %; `practice-2` and `practice-4` captures show no opaque blob over 5 % of the screen; ride captures show no element over 3 px wide inside the central 50 % | M | A |
| 7 | G11, G05, N11 shop and icons | UI/HUD, Technical Artist for pictograms | Tabbed shop (Recommended, Talon, Plumage, Song) with 4 tier boxes of icon cards, a stat sheet and quick buy; HUD item grid of 12 + flex slots and three stat badges; original pictograms for every ability and item | e2e: buy an item from a tab in ≤ 2 clicks; every item and ability has an icon (unit test over the item and ability lists); the HUD shows owned items in a 2 × 6 grid | L | F, A |
| 8 | G24, G25, G27 power curve | Balance & Data | Per-level HP and the level curve to the reference's growth (×2.0 at 10:00, ×3 at 16:00, ×4.8 at 30:00 with items); a level-up every 40–60 s to 10:00; unlock abilities over the first levels | Build Lab report: median max HP multiple within ±15 % at 10, 16, 24, 30 min; TTK windows of feel-reference §6 met at mid and late with hard bots | M | G |
| 9 | N07, G06 minimap content | UI/HUD | Draw the map's footprint (streets light, blocks dark) under lane colours; objectives as icons; camps as small icons with a ring timer, no numbers; Nests off the map | Capture at 5:00 and 15:00: no text on the minimap except the zone name; building footprints visible; unit test that Nests and camp counts are not drawn | M | F |
| 10 | N08 units and creatures | Technical Artist | Sculpted fledglings (two types, team-readable), Thicket creatures and the Roc, to the style guide | No placeholder shape visible in a 30-min match capture set (the Stage 4 gate line); the Roc model at the Hollow in `view-hollow` | L | A |
| 11 | G10, G12 HUD feedback | UI/HUD | Buff and debuff ledger with value and source; offscreen ally markers; an edge pulse on every hit; damage numbers merged over 0.3 s, sized 18–40 px by amount, at most 8 on screen | `hud-model.test.ts` cases for each; a practice capture shows a 70 hit larger than a 14 hit | M | F |
| 12 | N05, N06 death flow | Items (shop while dead), UI/HUD (recap) | Allow trades while dead (as at the Roost); death screen with a recap of damage by source and a shop button | sim test: a dead hero can buy and sell; e2e: dying opens the recap with the killer's damage listed | S | F |
| 13 | G29, N12 ride pose and framing | Technical Artist, Camera & Input | The bird hangs under the cable by a hook; the camera keeps the normal shoulder offset on the line | `start-06`-style capture: bird left of centre, cable 0.3 m above its head; rig test for the hang pose | S | A |
| 14 | N09 objectives contested | Bot AI | Bots start and contest the Roc, the Egg and runes on the reference's rhythm | 20 seeds: the Roc killed in ≥ 15 matches, median 22–30 min | M | G |
| 15 | G26 respawn | Economy & Items | `respawn` min(75, 6 + 1.75 × min) or the curve that fits V6's 33 s at 19:00 and V5's 41–66 s at 37:00 | unit test at 16, 19, 30 and 37 min | S | G |
| 16 | remaining birds | Technical Artist | Swan and Kiwi sculpted (paused art) and a finish pass on the 21 | `all-heroes` capture: 24 sculpted birds, rubric ≥ 3 per bird | M | A |
| 17 | N10 hero select | UI/HUD, Rendering for portraits | Portrait cards, a large render of the picked bird, a loading card naming the bird | e2e: every card shows a rendered portrait | S | A, F |
| 18 | G18 team readability | QA with Rendering | Gate capture of a 3v3 at 15, 40 and 80 m; fix what fails (rim, bar colour, name size) | capture set reviewed: every enemy identifiable at 40 m | S | A |
| 19 | G14 small birds | Camera & Input | `boomMin` 2.6 → 3.2 | camera test: Hummingbird boom 3.2 | S | A |
| 20 | G02 tail, HUD clutter | UI/HUD | Remove the always-on objective strip (its facts live in the top bar and the contextual bars) | capture at 0:10 in the Roost: nothing under the clock but contextual bars | S | F |

## 5. Work packages

Each package owns disjoint paths, so they can run in parallel. Contracts (`src/sim/core/contracts/`) change only
through the Architect at the start of the wave: WP-B's match phase (`SimView` pre-match clock) and WP-A2's Patron
rules are the two expected requests.

| Package | Gaps | Owns | Model |
|---|---|---|---|
| **WP-A1 Economy and power curve** | 1, 8, 15 | `src/sim/data/economy.ts`, `data/combat.ts` (respawn), `data/heroes/**`, `src/sim/economy/**`, new `tools/pacing.ts` | Opus |
| **WP-A2 Objectives, bots and the end** | 3, 14 | `src/sim/data/world.ts`, `src/sim/world/structures.ts`, `roc.ts`, `fledglings.ts`, `src/sim/ai/**` | Opus |
| **WP-B Match start** | 2 (and the sim half of 12) | `src/sim/core/**` (with the Architect), `src/sim/physics/updrafts.ts`, `src/sim/items/**`, `src/client/app/**` | Opus |
| **WP-C1 Map geometry** | 4 | `src/sim/world/map/**` | Opus |
| **WP-C2 Lane dressing** | 4 (art) | `src/client/render/environment/**` (the paused lane dressing) | Opus |
| **WP-D UI/HUD** | 7 (shop, grid, badges), 9, 11, 12 (recap UI), 17, 20 | `src/client/ui/**`, new `src/client/ui/icons/**` | Sonnet |
| **WP-E Light and effects** | 5, 6, 18 | `src/client/render/index.ts`, `grade.ts`, `palette.ts`, `constants.ts`, `ride.ts`, `blockout.ts`, `src/client/vfx/**` | Opus |
| **WP-F Characters** | 10, 13 (pose), 16, pictogram art for 7 | `src/client/render/models/**`, `src/client/render/rigs/**` | Opus |
| **WP-G Camera** | 13 (framing), 19 | `src/client/camera/**`, `CAMERA` in `src/sim/data/core.ts` | Sonnet |

Order inside the wave: WP-A1 publishes `tools/pacing.ts` first, so WP-A2 tunes towers against the new curve.
WP-B's contract lands on day one; WP-D builds its countdown and recap against it. WP-C2 follows WP-C1's geometry per
lane. WP-E needs the EP's lighting decision before it starts on #5; #6 and #18 can start at once.

## 6. Decisions for the EP

- **Lighting (#5).** The style guide fixes golden hour and rules night out (§10.6). Every reference video is night or
  deep dusk, and that contrast is what makes effects and heroes read. Closing #5 needs an EP decision to replace
  §10.1–§10.2 with a blue-hour preset.
- **The 25:00 lever (D-AI-010).** The Ward lift and +12 %/min structure damage end matches the reference ends with
  pacing and the Patron. Once #1 and #3 land, it should go.
- **Net worth on the top bar** excludes the 600 start; the reference includes it. A one-line UI choice, listed in WP-D.
