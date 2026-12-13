# PERCH movement reference: measured against the reference game

Owner: Physics & Movement (W11, 13/12/2026). For the user's note: the reference's characters "feel lighter and can
move further". Mechanics only (D-EP-002): nothing here names or copies the reference's heroes, places or wording.
Decisions: D-PHYS-001 to D-PHYS-006.

## Sources and method

- **V7 (new):** the movement guide video `FsN1rnj_VQ0` (29:11, eleven chapters; a high-rank player in the
  reference's sandbox). The creator turns on two read-outs that make it measurable:
  - a **speed meter** under the minimap (m/s, the 3D speed);
  - from 9:45 to 28:45, a **position overlay** top left: position in hammer units, the view angles, and
    `vel: <3D speed> (<peak speed>)` in hu/s. 1 hu = 0.0254 m (the reference's own wiki, and the meter agrees:
    578.96 hu/s is shown as 14.7 m/s).
  - The narration was read from the page's own transcript panel. It is paraphrased below, never copied.
- **V1–V6:** the earlier match videos and Twitch frames (`feel-reference.md`, `gap-audit-2.md`). They have no
  speed read-out, so they are used only for in-match pace (V5 burst 13:32–13:55: ordinary walking between fights).
- **Cross-check:** the reference's community wiki (movement, stamina and move-speed pages) for values the video
  only shows, such as dash duration and stamina regeneration.
- **Capture:** installed Edge driven by Playwright (`out/capture.mjs`). Each moment was opened as a timestamped link
  and the page's `<video>` was seeked inside it; cookies were declined and no file was downloaded. Frames, crops and
  contact sheets are in `out/reference/FsN1rnj_VQ0/` (git-ignored, never committed):
  - `board` is the seek-bar overview;
  - `s0213`, `s0345` and `s1122` are 1 s surveys with the speed meter enlarged;
  - `v0318`, `v1210`, `oA`, `vB`, `vC`, `vD`, `vID1` and `vID2` are speed-meter and overlay series at 0.1 to 0.2 s
    (and 1/30 s for `oA`);
  - `f0318`, `f1210`, `fx` and `fx-hero` are frame bursts for poses and effects.
- **Error:** overlay numbers are exact as read. Their timing is ±1 frame (1/30 s), and the overlay's position line
  lags its speed line by up to 0.1 s, so rates fitted over 0.3 s or more carry about ±10%. "H" is a body height of
  1.8 m.
- **PERCH side:** `out/measure-perch.ts` drives the sim on the flat arena with the same input sequences, as one
  bird with no sprint unless stated. The "before" numbers are `integrate/w5` c425c48; the "after" numbers are this
  branch.

## 1. Measured: the reference's numbers

| Quantity | Reference | Where (video time) | Error |
|---|---|---|---|
| Run speed (no sprint) | 268–280 hu/s = **6.8–7.1 m/s** (3.8–3.9 H/s); the meter's white band reads 6.3–7.2 | `vB` 697.7–699.8 s; `s1122` 11:31, 11:38–11:42 | ±0.2 m/s |
| Sprint cruise | 357–367 hu/s = **9.1–9.3 m/s** (5.1 H/s), ramping in at about 5 m/s² | `oA` 740.9–741.0; `vB` 702.4–703.2 | ±0.2; the hero carried one item |
| Start from rest | 0 → 5.0 m/s in 0.2 s (about 25 m/s²), run speed by about 0.35 s | `v1210` 12:10.3–12:10.7 | ±30% (meter) |
| Stop, no input | 553 → 244 → 107 → 25 hu/s in 0.6 s: about 39 m/s² at 14 m/s, 17 m/s² at 6 m/s | `vID1` 595.8–596.6 | ±15% |
| Crouch walk | 190–196 hu/s = **4.8–5.0 m/s** | `vB` 697.4–697.5 | ±0.1 |
| Gravity | **790 ± 60 hu/s² = 20.1 ± 1.5 m/s²**: 842 (height fit) and 737 (speed fit) on one dash-jump; 770–809 on a 1.25 s boost flight. The engine's usual 800 hu/s² (20.3 m/s²) fits. | `oA` 739.77–740.47; `vB` 688.6–689.85 | ±7% |
| Ground dash | holds **578.97 hu/s = 14.71 m/s** for 0.6–0.7 s (the wiki: 0.68 s), so about **10 m (5.6 H)**. It sets the speed whatever came before (1,230 → 579 hu/s). | `vB` 694.4–695.0; `vID1` 595.4–595.8; `vID2` 634.2–634.8 | ±0.05 s |
| Dash cooldown and charges | dashes chain back to back as long as stamina lasts (one every 0.6–0.8 s with extra pips); 3 pips | `vID1` 595.4–601.8 | — |
| Plain jump | not isolated: every jump in the overlay windows is a dash-jump, a boost or a hop. The dash-jump's 7.4–8.0 m/s up bounds it (apex 1.35–1.6 m). | — | — |
| Mantle | 157–177 hu/s (4.0–4.5 m/s) while pulling up, for about 0.3–0.4 s | `vD` 1180.6–1180.9, 1192.4–1192.5 | ±0.1 s |
| Air control | the dash-jump flight turned 18° in 0.45 s at 12.8 m/s: at least 9 m/s² sideways, at constant speed | `oA` 739.8–740.47 | lower bound |
| Dash-jump | jumped 0.4 s into the dash, at the wiki's "about two thirds"; **12.0–12.8 m/s forward, 7.4–8.0 m/s up**, apex 53 hu = **1.35 m**, about 0.7 s airborne, about 9 m from take-off; no air drag at this speed | `oA` 739.35–740.47; `vB` 705.55–706.75 | ±0.4 m/s |
| Air dash | **adds about 580–596 hu/s (14.7–15.1 m/s)** to the current velocity (529 → 1,125 hu/s); from rest it starts at 580 and **bleeds about 110 hu/s² (2.8 m/s²)**. The wiki's older 17 m/s for 0.47 s is consistent in duration. | `vID2` 637.6–638.0; `vID1` 603.0–603.8, 604.4–605.2 | ±15% |
| Instant air dash | Jump and Dash in the same tick: the air dash happens at ground height and gets no air drag (narration 8:30–8:54, 11:31–11:37, 12:11) | `vID1` and the 8:00–11:18 demo | qualitative |
| Slide | entry needs **8.9 m/s** (wiki). Friction is **75–90 hu/s² (1.9–2.3 m/s²)** at 9.6–12 m/s, and 110–120 hu/s² (2.8–3.0) at 14–16 m/s: about **19% of the speed a second**. Out of a dash the slide runs at **11.6–12.8 m/s** and ends at **8.5–8.6 m/s** about 2 s later. A slide-hop chain after a dash goes 11.6 → 11.4 → 10.6 → 10.2 → 8.6 m/s, about three slides. | `vB` 696.3–696.9, 701.0–701.4, 703.8–704.4; speed meter 4:00–4:02.5, 4:07–4:09.5, 4:17.5–4:20.5 | ±15%; end speed ±0.3 m/s |
| Edge and mantle boost launch | 794–941 hu/s in all (**20–24 m/s**): **14.6–17.6 m/s forward and 12–16 m/s up**, from a 4 m/s mantle | `vD` 1181.0, 1183.0, 1192.6, 1197.2 | ±1 m/s |
| Corner boost launch | about **12.8 m/s forward and 12.7–13.4 m/s up**, 1.25 s airborne | `vB` 688.6–689.85 | ±0.5 |
| Stamina | 3 pips (HUD 3.0); the wiki gives 4.5 s per pip for most heroes. The air jump costs 1, the first wall jump is free, and the short hop costs only its dash. | HUD; narration 1:33, 1:49 | — |
| Typical traversal | most 1 s samples of a skilled player are 9–15 m/s (median about 12), with peaks of 19–29 m/s on boost chains | `s0213`, `s0345`, `s1122` (353 samples) | — |

## 2. The techniques the video teaches, and what PERCH does

Times are video times. "In" means PERCH does it with the same inputs and the same kind of result, and a test in
`src/sim/physics/controller.test.ts` performs the input sequence and checks distance, speed or height. Each technique
has its own `MovementEvent` action (INTERFACES §19) for VFX and Audio. Effects were read from `fx` and `fx-hero`. No
audio was captured, so every sound column is the cue PERCH should play, not a measured one.

| # | Technique (reference time) | Inputs | Reference result | PERCH | Test | Effect seen / sound to play |
|---|---|---|---|---|---|---|
| 1 | Ground dash (9:53, 10:26) | Dash | 14.7 m/s for 0.68 s; resets any faster speed | **In**: 10 m in 0.68 s, sets the speed | "ground dash holds 14.7 m/s" | Camera pulls back, body blur, a dust streak at the feet (`fx-hero` 694.35–694.45, 739.35–739.45) / whoosh (`dash`) |
| 2 | Gun stops during a ground dash (12:36–12:46) | Fire while ground-dashing | No shots | **In** (`modeAllowsGun` false for the dash) | "the gun stops during a ground dash" | — |
| 3 | Dash-jump (2:21, 12:19) | Dash, then Jump in the window (cyan crosshair arc) | 12–12.8 forward, 7.4 up, 2 pips | **In**: 12.5 and 7.4, window 0.1–0.6 s | "dash-jump costs a second pip" | Cyan stamina arc while open (`fx-hero` 739.75–739.85) / launch cue (`dashJump`) |
| 4 | Short hop (1:46–2:31, 4:55–6:55) | Dash, Crouch press (cancels the dash), Jump at once | A small dash-jump for one pip, keeping the dash speed; sets up wall bounces and edge boosts | **In**: Crouch cancels a dash (`dashCancel`), a jump within 0.1 s is a `shortHop`: 14.7 m/s forward, normal jump height, about 11.5 m | "short hop" | As the jump, plus the dash streak ending / jump cue (`shortHop`) |
| 5 | Instant air dash (8:00–11:18, 14:54–15:53) | Dash and Jump in the same tick on the ground | Adds the dash to the speed carried, at ground height, with no air drag; best one-pip travel and keeps the gun | **In**: `instantAirDash`, +14.7 m/s (cap 28 m/s), height held 0.47 s, no drag | "instant air dash" | Dash streak low to the ground / whoosh (`instantAirDash`) |
| 6 | Air dash, and air drag (10:06–10:36) | Dash in the air | Adds to current momentum; bleeds by air drag; dashing into a slope loses the speed | **In**: +14.7 m/s, 0.47 s height hold, 2.8 m/s² drag above run speed until landing; slopes stop it through collision | "air dash: adds 14.7 m/s" | Thin streaks behind the body (`fx-hero` 603.0–603.1) / whoosh (`airDash`) |
| 7 | Bunny hop (1:33, description) | Jump on the landing tick (a second jump key, used when out of stamina) | Speed kept from hop to hop; with stamina the press becomes the air jump | **In**: the jump buffer fires on the landing tick and keeps the speed (`bunnyHop`); with stamina a press in the air is the air jump, as in the reference | "bunny hop" | Small dust on each landing / soft hop (`bunnyHop`) |
| 8 | Slide hopping (4:08–4:19) | Slide, Jump, land holding Crouch, repeat | Slides chain for much more distance | **In** (D-PHYS-007): a jump keeps the slide speed, and landing in Crouch at 8.5 m/s or more slides again. Holding forward in the air bleeds 2.8 m/s² (row 16), so a chain runs about three slides, as in the reference; after a dash it needs a double crouch (row 9) | "slide hops chain", "10 chained slide hops on flat never pass the reference peak" | Dust or sparks under the slide (`slide`), a puff on each hop / scrape loop, hop cue (`slideHop`) |
| 9 | Double crouch (1:57, 3:25–4:50) | Crouch twice after a dash-slide | Overrides the reference's penalty on a slide straight out of a dash, so more slides follow | **In** (D-PHYS-007): the first slide within 1.5 s of a ground dash is held to 12 m/s, and a jump out of it keeps only run speed ("I have no speed"). Releasing and pressing Crouch starts a fresh slide without the penalty | "the first slide out of a ground dash is held to 12 m/s", "a double crouch … starts a fresh slide" | — |
| 10 | Edge boost (0:00–1:07, 5:45–6:03, 21:43–21:51) | Wall jump at the very edge of a low wall, strafing away from it | Big forward speed, free | **In**: a wall jump off a wall whose top is 0.9–2.4 m above the feet launches 16 m/s forward (never back into the wall) and 12.5 m/s up, free once per airtime | "edge boost" | White speed streaks and a grey puff at launch (`fx-hero` 1181.0–1181.05) / heavy whoosh (`edgeBoost`) |
| 11 | Corner boost (0:00–0:15) | Wall jump into a corner / lip | Mostly up | **In**: with the wall's top within 0.9 m of the feet, the wall jump's push plus 12.7 m/s up | "corner boost" | As the edge boost / (`cornerBoost`) |
| 12 | Wall bounce (2:44, 5:36–5:45) | Short hop into a wall, wall jump off it | Keeps the speed | **In**: the wall jump keeps the along-wall speed and adds the push (6 m/s), first one free | "pushes off either wall", "short hop" | Push-off puff / (`wallJump`) |
| 13 | Mantle wall glide (16:14–20:39, 22:33–26:13) | Hold Jump into a low ledge, mantle, release and re-press Jump with Crouch held | Slide plus wall jump in one tick off the ledge: 15–18 m/s forward, 12–16 up; the direction follows the movement keys | **In**: `mantleBoost`: a fresh Jump with Crouch held during a mantle launches 16 m/s along the keys (12.5 up) as the mantle ends | "mantle boost" | White streaks and dust at the lip (`fx-hero` 1180.9–1181.05) / heavy whoosh (`mantleBoost`) |
| 14 | Mantle glide (16:14, the wiki) | Crouch held through a mantle | Slide on the top | **In** (since Stage 3): `mantleGlide` | "carries a sliding approach onto the top" | Slide dust / (`mantleGlide`) |
| 15 | Hold the jump key to latch a rope (7:06–7:43) | Jump held | A latch delay; the video advises binding it elsewhere | **In as designed**: PERCH has no Interact key (D-EP-039), so the 0.2 s hold stays | existing Updraft tests | — |
| 16 | Holding forward in the air (11:02) | Forward held mid-air at high speed | The video says it costs speed | **In, for hops** (D-PHYS-007): after a slide hop or bunny hop, holding a key within 45° of the motion bleeds 2.8 m/s² above run speed until landing (the measured air drag). No keys or a strafe keep the speed. Other airtime is unchanged, so a dash-jump or a boost keeps its arc | "after a hop, holding forward bleeds 2.8 m/s² above run speed" | — |
| 17 | Strafing away to gain speed after a boost (0:50–1:07) | Strafe and turn in the air | Classic air-strafe gain | **Partly**: boosts launch along the keys, but air control can't add speed above max(current, run) (no air-strafe gain, D-PHYS-005) | — | — |
| 18 | Console macros and auto-exec binds (7:50, 13:19–14:08, 27:00) | — | Input macros | **Not a mechanic**: Input could add a "Dash+Jump" bind later (request to Camera & Input) | — | — |
| 19 | Hero-specific chains (27:40–28:14) | Charged ability and instant air dash | A hero kit trick | **Out of scope**: kit-specific | — | — |
| 20 | Speed lines at high speed (throughout) | — | White streaks around a fast hero | **Event only**: `carryStart` and `carryEnd` above 1.25× run speed | "each hero action carries a unit direction" | White streaks / wind loop |
| 21 | Hard landing (throughout) | A long fall | Dust at the feet | **Event only**: `hardLand` from 12 m/s down, with `fallSpeed` | "names the technique" | Dust ring / thud (`hardLand`) |
| 22 | Rope dismounts (not taught) | — | The video shows no rope dismount trick; latching is its only rope topic | **Unchanged**: jump off at +4 m/s up with 70% of the ride speed, which now carries 1.31 s from 12 m | Updraft tests | — |

## 3. PERCH before and after, against the reference

All values are on flat ground, holding forward. "Ref" is section 1, or the same sequence estimated from it.

| Measure | Reference | PERCH before (c425c48) | PERCH after |
|---|---|---|---|
| Run / sprint | 6.8–7.1 / 9.1–9.3 m/s | 7.0 / 9.0 | 7.0 / 9.0 (unchanged; per-hero stats) |
| Time to 90% run speed | about 0.3 s | 0.13 s | 0.13 s (kept snappy, D-PHYS-002) |
| Gravity | 20.1 ± 1.5 m/s² | 25 | **20** (displacements keep 25) |
| Jump apex / airtime | not isolated (dash-jump apex 1.35 m) | 1.6 m / 0.72 s | 1.6 m / **0.80 s** |
| Running jump | about 6 m at 7 m/s | 5.0 m | **5.6 m** |
| Ground dash | 14.7 m/s × 0.68 s = 10 m | 27.5 m/s × 0.2 s = 5.5 m | **14.7 m/s × 0.68 s = 10 m** |
| Air dash | +14.7 m/s, drag 2.8 m/s² | sets 22.5 m/s for 0.2 s (4.5 m), then run + 1 | **+14.7 m/s, height held 0.47 s, drag 2.8** |
| Run-jump + air dash, take-off to landing | about 18–20 m | 9.8 m (8 m/s at landing) | **20.1 m** (19.3 m/s at landing) |
| Dash-jump launch | 12.0–12.8 forward, 7.4–8.0 up | 13 / 7 | **12.5 / 7.4** |
| Dash-jump take-off to landing / apex | about 9 m / 1.35 m | 7.15 m / 0.98 m | **8.96 m / 1.37 m** |
| Short hop (1 pip), take-off to landing | about 11 m | none | **11.5 m** |
| Instant air dash from a run | 7 + 14.7 m/s, no drag | none | **21.7 m/s, 18.0 m in 1 s** |
| Slide from a sprint (a run, 7 m/s, no longer slides) | needs 8.9; about +0.7 to 9.6 m/s for about 1 s | 9 → 4.8 m/s in 1.95 s, 13.4 m (from a run) | **10 → 8.5 m/s in 0.86 s, 7.9 m** |
| Slide out of a dash (D-PHYS-007) | 11.6–12.8 → 8.5 m/s in about 2 s | 14.7 → 4.8 m/s in 4.6 s, about 45 m | **12 → 8.5 m/s in 1.8 s, 18 m** |
| Crouch walk | 4.8–5.0 m/s | 3.5 | **4.8** |
| Speed after a ground dash ends | carries, bleeding at ground friction | cut to run + 1 | **carried, bleeding at 25 m/s² while moving** |
| Chain: dash → dash-jump → slide, 2 s from the dash | about 24 m | 20.9 m | **23.4 m** (a run: 14 m) |
| Slide-hop chain | about three slides, never above 12.8 m/s | grew by 0.4 m/s a landing, up to 16 m/s | **about three slides holding forward; never above 12.8 m/s** |
| Edge / mantle boost launch | 15–18 forward, 12–16 up | none | **16 / 12.5** |
| Corner boost launch | about 12.8 forward, 12.7 up | none | **6 out + along-wall speed, 12.7 up** |
| Stamina regeneration | 4.5 s a pip (wiki) | 5.0 s | 5.0 s (per-hero data: request to Balance) |

## 4. How a chain carries now

Run 0.5 s, then dash. The bird holds 14.7 m/s. Press Jump 0.15 s in and it leaves at 12.5 m/s forward and 7.4 up,
spending its second pip. With Crouch held, it lands about 9 m on and slides at 12 m/s, the slide penalty's cap. A hop
straight out of that slide keeps only run speed. A double crouch (release and press Crouch) first gives a hop that keeps
the slide's speed, and landing in Crouch slides again. Holding forward in the air costs 2.8 m/s², so the chain runs
out after about three slides, as in the reference. In all, 23 m in the 2 s after the dash, against 14 m for running.

The cheaper line is the reference's favourite. Dash, then Crouch and Jump together: a short hop at 14.7 m/s for one
pip. Or press Dash and Jump in the same tick: an instant air dash that adds 14.7 m/s to whatever the bird carries, at
ground height and with no drag. Out of a run that is 21.7 m/s, and landing in Crouch turns it into a 16 m/s slide.

Speed is never cut at the end of a dash. On the ground it bleeds at 25 m/s² while the bird keeps moving, so a jump or
slide within that time keeps most of it.

## 5. Map, bots and kits (checked)

- **Nav links** (`world/map/data/traversal.ts` REACH) are conservative for the new movement, so none was changed:
  - jump gaps up to 3.5 m against a 5.6 m running jump;
  - dash-jump gaps up to 7 m against 9 m from take-off;
  - jump-mantles up to 3.6 m against an unchanged 1.6 + 2.4 m.
  Bots take jump links by jumping, so every authored link still works.
- **The Hedgerow run** (GDD §3.10) still passes: dash, dash-jump, slide into the hedge, mantle-glide, latch, boost,
  jump off.
- **Updraft rides:** the start ride still drops every bird in its own half (`index.test.ts`). With 20 m/s² a
  dismount arc from 12 m takes 1.31 s instead of 1.15 s.
- **Displacements and kits:**
  - Knock-ups, knockbacks and unit arcs fly on `DISPLACE.gravity` (25 m/s²). Every kit's designed air time (Kiwi,
    Penguin, Cassowary, Cockatoo, Albatross, Song items) is unchanged.
  - Ability dashes are scripted and unchanged.
  - Hummingbird's hover reads `AIR.gravity`, so it stays exact.
- **Bots:** a ground dash now stops the gun, and that cost fighting bots fire; the first Pinewood trade slipped from
  56 s to 75 s. Bots now instant-air-dash in fights (D-PHYS-006), and Pinewood is back to 56 s.
- **Reach:** an edge boost (3.9 m of rise) plus an air jump and a mantle reaches ledges about 9–10 m above the
  launch. Roofs that only Chimneys reached may now be reachable, as in the reference (Level Designer follow-up).
