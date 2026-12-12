# PERCH gap audit 3: Release 2 against the reference

Owner: Game Director (#2), 13/12/2026, for D-EP-054. Build audited: Stage 4 Release 2, `integrate/w5` 21137d1 (also
`main`). The boundary is D-EP-002: mechanics, pacing, feel and production quality may follow the reference; names,
characters, art, music, sounds, UI art and the exact map layout never do.

## Sources

- **Reference frames** (main checkout `out/reference/`, git-ignored): V1 `HP8-yBieQK8` `burst-lane` (1:38 and 1:44
  tiles, gunfire), `burst-start`, `burst-teamfight`, `t0600`; V5 `7zjBAwpUeBU` `t2280`; V6 `twitch-2923707869`
  `t06950`, `t07140`, `t08820` (30:32, Patron phase two), `t08960` (Victory at 32:52), `t09000` (end scoreboard),
  `burst-t07270-*` (lane shop, purchase toasts), `burst-t08090-*` (death screen, recap, shop while dead).
- **V7 (movement video):** captured and measured by the Physics & Movement package (`docs/briefs/W11-movement.md`,
  `out/reference/FsN1rnj_VQ0/`, `docs/reference/movement-reference.md`). Its frames had not appeared when this audit was
  written, so it is not used here; movement is listed as that package's gap.
- **PERCH captures** (this worktree's `out/gap3/`, git-ignored), 1920 × 1080, default Medium quality, Hornbill:
  - the real path: `heroselect`, `loading`, `prematch`, `prematch-shop`, `launch-00`, `ride-03`, `landed-08`, `lane-40`,
    `lane-75`, `lane-76-firing`, `lane-110`, `lane-scoreboard`, `lane-bigmap`;
  - fast-forwarded Play: `match-600`, `match-1200`, `match-1200-shop`, `pause`, `end`, `end-2` (a concede at 20:56);
  - the Practice Hub: `practice-aimed`, `practice-fire-0..3`, `practice-fire-hold`, `practice-Digit1..3`, `practice-melee`;
  - fixed views at 1:30: `view-river`, `view-hedge`, `view-jungle`, `view-vista`.
  - Scripts: `out/gap3-capture.ts`, `out/gap3-views.ts`.
- **Telemetry:** the 20 WP-A2 acceptance matches (`worktree-agent-ab0a222c15d139b2e/out/telemetry/seed-1..20.json`),
  WP-A1's `tools/pacing.ts` report and the EP's release-match numbers in STATUS.
- **Limits:** the machine was fully loaded by other agents, so captures run at about one frame a second and short
  effects (tracers, muzzle flashes) can fall between frames. Audio was not compared by ear; the audio findings come
  from the code. The `?t=` fast-forward hides events before the first frame, so a "First Blood" shown at 20:06 in
  `match-1200` is a capture artefact.

## 1. Gap audit 2 on Release 2

**Done** means the change is in and visible or measured; **partial** means part of it is; **open** means unchanged.

### The top 20

| # | Gap | Status | Evidence |
|---|---|---|---|
| 1 | Economy pace | **Done** | WP-A1 pacing report: per-hero net worth 1.83k / 7.07k / 12.99k / 25.6k / 33.5k at 3 / 10 / 16 / 24 / 30 min, levels 3 / 11 / 17 / 27 / 32.5 (D-BAL-007). `lane-75`: about 1k a hero at 1:15 against the reference's 1.1k at 1:38. The 10:00 and 16:00 marks sit at the low edge (−12 %, −13 %) |
| 2 | Match start | **Done** | `prematch` (countdown from −0:30, "Spend your Seeds in the shop: press B"), `prematch-shop`, `launch-00`, `landed-08` (off the cable behind its own Hawk), `lane-40`; sim tests in `src/sim/index.test.ts`, `e2e/lane-start.spec.ts` |
| 3 | Tower pacing and the end | **Partial** | first Hawk 8.3, first Heron 21.0, median length 34.2, 20/20 decided by the Patron (D-AI-014). Left: one match in 20 runs 55 min, Dawn won 14 of 20 in the release matches, and a side run in the Balance worktree (12/12) had seed 23 undecided at 60:00 |
| 4 | Lane frontage and height | **Done** | D-LEVEL-013 table (medians 11.8 / 11.0 / 10.5 m, roof drops met, no plain walls); `landed-08`, `view-hedge` |
| 5 | Lighting mood | **Done** | blue hour (D-EP-055, D-RENDER-020): `launch-00`, `lane-40`, `view-river`; lane mean value 0.14–0.27, lit windows 38–40 % |
| 6 | Effect readability | **Done, then over-corrected** | no slabs or wide shafts (`ride-03`, `practice-Digit1..3`); but tracers are now too faint, see new gap A3 |
| 7 | Shop and icons | **Partial** | tabs, a Recommended tab, tier rows of icon cards (`prematch-shop`), ability pictograms (`prematch`), a 2 × 6 item grid (`lane-110`). Missing: the bird and its stat sheet in the shop, a buy queue, a build browser, three stat badges and a big wallet in the HUD |
| 8 | Power curve | **Partial** | max HP ×1.94 / 2.62 / 3.74 / 4.74 at 10 / 16 / 24 / 30 min, a level about every 55 s; gun TTK 9 of 15 cells in window; ability and combo TTK unmeasured |
| 9 | Minimap content | **Done** | `lane-bigmap`: block footprints, lane colours, icons, no numbers |
| 10 | Units and creatures | **Done** | sculpted fledglings (`lane-scoreboard`, `view-hedge`), creatures and the Roc (D-ART-015) |
| 11 | HUD feedback | **Partial** | buff ledger, off-screen ally markers (left edge of `lane-40`), hit pulse (`hud-model.test.ts`). Damage numbers still stack two "30"s rather than merging into one (`practice-fire-2`) |
| 12 | Death flow | **Done** | a dead bird trades (`src/sim/index.test.ts`); the death screen shows a recap and "Press B to shop and upgrade while you wait" (`hud.ts`, `hud-model.test.ts` recap). Not captured: the bird in `mid` never died within 45 s |
| 13 | Ride pose and framing | **Done** | `launch-00`, `ride-03`: the bird hangs from a hook under the cable, left of centre |
| 14 | Roc contested | **Done** | the Roc killed in 20 of 20, first kill median 22.0 min (D-AI-013) |
| 15 | Respawn | **Done** | min(75, 4.5 + 1.5 × min): 33 s at 19:00 against the reference's 33 s |
| 16 | Remaining birds | **Done** | all 24 sculpted (`heroselect` portraits) |
| 17 | Hero select | **Partial** | portraits on the cards (`heroselect`), a loading card after the pick; no large render of the picked bird and no ability icons in its detail panel |
| 18 | Team readability | **Done** | WP-E captures at 15, 40 and 80 m (red outline at every range) |
| 19 | Small-bird camera | **Done** | `boomMin` 3.2 (`camera.test.ts`) |
| 20 | HUD clutter strip | **Done** | the objective strip is gone (`prematch`, `lane-40`) |

### The other gaps

| Gap | Status | Evidence |
|---|---|---|
| G01 top bar | Done | portraits, totals with the purse, lead %, next window (`lane-75`) |
| G02 contextual bars | Done | strip removed; bars only near structures |
| G04 ability row | Done | pictograms with names, cooldowns inside (`prematch`) |
| G05 stat badges and grid | Partial | grid in; badges and big wallet numerals missing (`lane-110`: "Lv 1 Seeds 1,030" in small type) |
| G06 minimap | Done | as #9 |
| G10 contextual feedback | Done | as #11 |
| G11 shop flow | Partial | as #7 |
| G12 damage numbers | Partial | as #11 |
| G16, G17 effects | Done | as #6 |
| G20 verticality | Done | as #4 |
| G21 light | Done | as #5 |
| G23–G26 purse, HP, levels, respawn | Done | as #1, #2, #8, #15 |
| G27 TTK | Partial | as #8 |
| G28 match length | Partial | as #3 |
| G29 ride pose | Done | as #13 |
| G30 feed noise | Partial | Brood Ward is gone from the feed, but every broken Nest now posts "<bird> → Nest" (`match-600`, `match-1200`; `feed.ts` treats a Nest as a structure) |
| N01–N12 (audit 2) | Done, except N10 (hero select, partial) | as #2, #12, #9, #10, #14, #7, #13 |

**Count:** of the 20 ranked gaps, 15 are done and 5 partial (3, 7, 8, 11, 17); none is still open.

## 2. What still feels or looks different

| Gap | What | Evidence |
|---|---|---|
| A1 Movement | The user: reference characters "feel lighter and can move further". Owned by the Physics & Movement package (W11) | `docs/briefs/W11-movement.md` |
| A2 Fights are half as intense | Bots kill at a median 0.83 hero kills a minute (0.50–1.39) and deal a median 331 hero damage a hero a minute (p25 205, p75 573). The reference's 33-minute match had about 47 kills (1.4 a minute) and about 25k player damage a hero (about 760 a minute). The Play match conceded at 20:56 had about 8 hero kills in all (`end`) | WP-A2 telemetry, 20 seeds; V6 `t09000` K and D columns |
| A3 Guns don't feel like guns | Firing frames show no tracer, no muzzle flash and no recoil; the Hornbill's gun barely shows past its body; hits read as a small "30" and a faint glow (`practice-fire-0..3`, `lane-76-firing`). The reference's shots are long, bright streaks with a round head, visible in most frames, with sparks and green currency pops (V1 `burst-lane` 1:38, 1:44). There is no camera recoil at all: the only kick in `camera/constants.ts` is the dash kick. Audit 2's "2–4 px core" target was too thin; this corrects it | captures; `camera/constants.ts`; `vfx/constants.ts` |
| A4 Abilities look alike | Every cast is the same team-tinted `castFlash` burst and every landing the same `abilityLand` (`vfx/mapping.ts` 'ability' case). Heavy Rounds and Mud Seal show nothing on screen except a grey shield cap on the gauge (`practice-Digit1`, `-Digit2`). The reference's abilities each have a signature, colour-coded effect (V1 board 10:00–17:00, V6 `t08100`, `t13200`) | code and captures |
| A5 The end of a match | PERCH cuts to "Defeat" over a dim text table, with items as one long comma list of names and times (`end`). The reference shows the Patron's second phase with a named boss bar (V5 `t2280`, V6 `t08820`), then "Victory" over the live scene (`t08960`), then a scoreboard of portraits, net worth, K/D/A, damage, healing and item icons (`t09000`) | captures |
| A6 Side balance and the long tail | Dawn won 14 of 20 release matches; one in 20 runs 55 min; a side run in the Balance worktree (12/12) had seed 23 undecided at 60:00 | STATUS (EP 13/12), `worktree-agent-a2b0b29f72af4887f/out/sides.log` |
| A7 HUD numbers | Wallet and level in small type, no stat badges, Nest lines in the feed, no desaturation when dead. The reference's wallet is about 34 px numerals beside a level badge and three stat badges (V6 `t07620`), and the dead screen turns grey (`burst-t08090-14`) | `lane-110`, `match-1200` |
| A8 Shop depth | No bird or stat sheet beside the items, no buy queue, no build browser; cards are small (about 55 px icons). The reference's shop has all four and item-purchased toasts in play (`burst-t07270-12..18`) | `prematch-shop`, `match-1200-shop` |
| A9 Audio | Every sound is a synth recipe (`audio/synth.ts`, `data/cues.ts`); the cue list is broad (hits, beak tick, kill confirm, every objective), but there are no voice barks and no announcer, and gunshots have no layered body. Not compared by ear | code |
| A10 Animation | Birds stand upright in runs, the gun barely shows in the aim pose, and the death and hit reactions were not seen in any capture | `lane-40`, `practice-*` |
| A11 Pacing edges | 10:00 and 16:00 net worth at −12 % and −13 %; in the seed-1 Play match with an idle human the 10:06 median is 5.6k (`match-600`). Ability and combo TTK unmeasured | WP-A1 report, `match-600` |
| A12 Hero select and loading | Cards are small portraits and text; no large render of the pick; the loading card is gone in under 0.3 s on this machine (`loading` already shows the pre-match) | `heroselect`, `loading` |
| A13 Mid-lane plaza | Riverbank's plaza by the Hawk is still a wide open square between a fountain and two stairs, sparser than the reference's cluttered streets | `view-river` against V1 `burst-lane` |
| A14 The Patron finale | The reference ends on a boss phase: a floating second form, a named wide bar and a lit arena (V5 `t2280`, V6 `t08820`). PERCH has a two-phase Patron and a wide named bar (G02), but no capture of its phase two exists for this build | reference frames; not captured |

## 3. The top 15, ranked

Type: **G** gameplay, **F** functionality, **A** aesthetics. Size: S (days), M (a wave), L (more than a wave).

| # | Gap | Owner area | Concrete change | Acceptance test | Size | Type |
|---|---|---|---|---|---|---|
| 1 | A1 movement | Physics & Movement (W11, running) | as its brief: lighter jumps, longer dash and slide carry, more air control, momentum between moves | its measured table against V7 and the other videos; release matches 20/20 | M | G |
| 2 | A2 fight intensity | Bot AI, with Balance | Bots trade and all-in when they have the edge, gank from the jungle, group for team fights at objectives, chase low targets; check TTK holds | 20 seeds: median 1.2–1.6 hero kills a minute and ≥ 600 hero damage a hero a minute, with D-DIR-017 still met | M | G |
| 3 | A3 gun feel | Rendering & VFX, Camera & Input | Tracers as long bright streaks (core 3–6 px near, 3–6 m long, 0.1–0.15 s, a round head), a muzzle flash, impact sparks; camera recoil kick per shot and a crosshair bloom that recovers; hit marker and numbers sized by damage | `vfx.test.ts`: a tracer is on screen for ≥ 0.1 s and ≥ 3 px; a 10-shot capture shows a tracer in ≥ 6 frames at 10 fps; `camera.test.ts`: recoil returns within 0.25 s | M | A, F |
| 4 | A4 ability signatures | Rendering & VFX | A signature effect per ability (cast, travel, impact, area) in the bird's colour, replacing the shared `castFlash` | a unit test that every ability id of the 24 birds maps to its own recipe; a capture per ability shows a visible effect within 0.3 s of the cast | L | A |
| 5 | A5 end of match | UI/HUD, with the app shell | Hold the live scene for about 4 s with a large Victory or Defeat over it, then a scoreboard of portraits, net worth, K/D/A, damage, healing and item icons per bird | e2e: the verdict shows over the scene before the table; the table has an icon per owned item and a net-worth column | M | F, A |
| 6 | A6 side balance | Bot AI and Objectives, with the Level Designer for symmetry | Find the Dawn edge (spawn, lane assignment, map asymmetry, bot routing) and fix it; push the long tail under 50 min | 100 seeds: each side wins 45–55 %, none over 50 min, none undecided | M | G |
| 7 | A7 HUD numbers | UI/HUD | Big wallet numerals with a level badge and three stat badges; Nests out of the feed; grey the world while dead | captures of `lane-110` and a death; `feed` unit test: no Nest line | S | F, A |
| 8 | A8 shop depth | UI/HUD | The bird and its stat sheet in the shop, a buy queue, a build browser, larger cards, an item-purchased toast in play | e2e: queue an item and see it bought on the next visit; the stat sheet changes when an item is bought | M | F |
| 9 | A9 audio | Audio | Layered gunshots per family, heavier impacts and kill confirms, original voice barks per bird (a few lines each) and an announcer for kills and objectives, mixed under music | a cue test that every bird has bark lines and every objective an announcer line; a listening note in STATUS | L | A |
| 10 | A10 animation | Technical Artist | An aim pose that shows the gun to the right of the body, a recoil kick, a run lean, hit reactions and a death fall | rig tests for each state; a capture of each bird firing shows the gun | L | A |
| 11 | A11 pacing edges and TTK | Balance & Data | Lift 10:00 and 16:00 into ±10 %; measure ability and combo TTK (feel-reference §6 combos) and tune the six gun cells outside their windows | `tools/pacing.ts` over 20 seeds; a combo-TTK table in the report | M | G |
| 12 | G12 damage numbers | UI/HUD | Merge per target over 0.3 s, size 18–40 px by amount, cap 8 on screen | `practice-fire` capture shows one growing number; `hud-model` test | S | F |
| 13 | A12 hero select | UI/HUD, Rendering for the render | A large render of the hovered bird with its four ability icons; a loading card that holds at least 2 s | e2e on the select screen | S | A |
| 14 | A13 mid-lane plaza | Level Designer, Environment Artist | Break Riverbank's open plaza with stalls, carts and planters to the 6–10 m cover rhythm | `lanes.test.ts` cover gap on the plaza; capture `view-river` | S | A, G |
| 15 | A14 Patron finale | Objectives art (Technical Artist), Rendering | Make the Patron's phase two the match's set piece: a named wide boss bar, a visible change of form, arena light; then hand over to #5's verdict. Not captured in this audit, so first capture it against V5 `t2280` and V6 `t08820` | a capture of phase two at 15 m shows the named bar and the second form; the art rubric ≥ 3 against the two frames | S | A |

## 4. Packages

Each owns disjoint paths, so they run in parallel. No contract change is expected, except a recoil field if Camera needs
one from the weapon data (route it through the Architect on day one).

| Package | Gaps | Owns | Model |
|---|---|---|---|
| **WP-M Movement** (running) | 1 | `src/sim/data/movement.ts`, `src/sim/physics/controller.ts`, map nav links with their owners | Opus |
| **WP-H Bots and fights** | 2, 6 | `src/sim/ai/**`, `src/sim/data/ai.ts`, `src/sim/data/world.ts` | Opus |
| **WP-I Gun and ability feel** | 3, 4 | `src/client/vfx/**`, `src/client/camera/**`, `src/client/render/ride.ts` | Opus |
| **WP-J Audio** | 9 | `src/client/audio/**` | Sonnet |
| **WP-K UI** | 5, 7, 8, 12, 13 | `src/client/ui/**`, the end-screen timing in `src/client/app/app.ts` | Sonnet |
| **WP-L Animation and the Patron** | 10, 15 | `src/client/render/models/**`, `src/client/render/rigs/**` | Opus |
| **WP-N Balance** | 11 | `src/sim/data/heroes/**`, `src/sim/data/combat.ts`, `src/sim/data/economy.ts`, `tools/pacing.ts` | Opus |
| **WP-O Plaza** | 14 | `src/sim/world/map/**` (the Riverbank plaza only) and `src/client/render/environment/**` | Sonnet |

Order: WP-N and WP-H both move TTK, so WP-H measures with `tools/pacing.ts` after each WP-N pass. WP-M changes how
far birds travel, so WP-H reruns its acceptance on WP-M's merge. WP-I owns the recoil timing (one constant in `src/client/vfx/constants.ts`) and WP-L's recoil pose reads it.
