# PERCH — Decisions

Append-only. Anyone may add an entry; nobody edits another author's entry. IDs carry the author's role tag so
parallel branches never collide: EP, DIR, ARCH, BUILD, CTRL, CAM, COMBAT, ABIL, HEROA, HEROB, ECON, OBJ, LEVEL,
AI, ART, RENDER, UI, AUDIO, BAL, QA.

Entry shape: `### D-<TAG>-<NNN> · <dd/mm/yyyy> — <title>` followed by **Decision:** and **Why:** lines.
A change to the BRIEF §1 stack needs an ADR entry (Context / Decision / Consequences) before the change lands.

### D-EP-001 · 18/11/2026 — No interview kickoff
**Decision:** start from the brief without an interview round.
**Why:** the brief already is the requirements (milestones with acceptance criteria, a decided stack) and tells the EP
not to stop for questions.

### D-EP-002 · 18/11/2026 — Originality boundary
**Decision:** the gameplay loop follows the reference game as closely as possible (BRIEF §2). Names, characters,
hero kits, the item list, the map layout, art and audio are original PERCH designs, not one-for-one reskins of the
reference's heroes, items or map. The reference game's names appear only in docs as design reference (BRIEF, and GDD
Appendix A), never in `src/` or player-facing text.
**Why:** the brief bans the reference's names and IP. Matching mechanics is in scope; copying content is not.

### D-EP-003 · 18/11/2026 — W1 in the main checkout, worktrees from W2
**Decision:** W1 (Director, Architect, Build) works in the main checkout and doesn't commit; the EP commits after the
wave. From W2, every agent gets its own git worktree and branch.
**Why:** there is nothing to branch from yet, the Architect needs Build's toolchain as it lands, and the three roles
own disjoint files.

### D-EP-004 · 18/11/2026 — Fresh agents per wave
**Decision:** each wave spawns fresh agents for its roles. Continuity lives in GDD, INTERFACES, STATUS and DECISIONS,
not in long-lived agent memory.
**Why:** a role that returns two waves later should work from merged `main`, not from a stale worktree. The docs are
the studio's memory.

### D-EP-005 · 18/11/2026 — Roles pulled forward to meet gates
**Decision:** Rendering & VFX joins M0 (W2) because the M0 gate needs a lit blockout. Objectives (fledgling waves) and
Economy & Items (seed pods) join M1 (W3) because the M1 gate needs fledglings and pods. M1's systems engineers
(Controller, Combat, Abilities) start in W2 alongside the rest of M0.
**Why:** the brief's per-milestone role lists don't cover every M0/M1 acceptance criterion. Starting M1 systems in W2
also uses the 6–8 agent budget.

### D-EP-006 · 18/11/2026 — Tests-first only for rules-heavy sim systems
**Decision:** QA writes suites from the GDD and the contracts one wave before the implementer for the damage pipeline,
economy (pods, deny, bounties, levels, shop) and objectives (Brood Ward, Shrine gating, Patron phases, Egg, Roc).
Everywhere else, tests ship with the code; feel, rendering, UI, audio and AI are checked by screenshots, e2e runs and
headless matches.
**Why:** those systems can be specified as assertions now and many engineers depend on them. The rest is exploratory
and can't be pinned down by assertions up front.

### D-EP-007 · 18/11/2026 — QA review per wave, not per branch
**Decision:** QA/Review gates each wave's integration branch (`integrate/w<N>`). `main` moves only when that branch
passes `npm run check` and QA approves.
**Why:** same protection as reviewing every branch ("merge only after QA approves and check passes") at a fraction of
the cost, and cross-branch problems only show up after integration anyway.

### D-EP-008 · 18/11/2026 — Unit and structure targeting live in sim/world
**Decision:** fledgling, Hawk, Heron, Warden, Patron and Roc behaviour and targeting belong to Objectives
(`src/sim/world/`). `src/sim/ai/` drives bot heroes only.
**Why:** fledglings must fight in M1, two milestones before the Bot AI engineer starts.

### D-EP-009 · 18/11/2026 — Data and constants ownership
**Decision:** until W6 each system owner owns its own file(s) in `src/sim/data/`; from W6 the Balance & Data Designer
owns all of `src/sim/data/`. Presentation constants (colours, camera offsets, VFX timings) live in a named-constants
module inside the owning client folder.
**Why:** a single data owner from day one would bottleneck every engineer. "No magic numbers outside sim/data"
governs gameplay numbers; client presentation numbers still need names.

### D-EP-010 · 18/11/2026 — Where tests live
**Decision:** unit tests sit next to the code (`src/**/*.test.ts`) and belong to that code's owner. `tests/` holds
QA's cross-system suites (determinism, contracts, rules suites, soak, the ability sandbox helper). `e2e/` holds
Playwright.
**Why:** owners test their own code; QA owns the suites that span systems and can block a merge for missing tests.

### D-EP-011 · 18/11/2026 — Hero ids are fixed
**Decision:** hero ids are `shrike`, `albatross`, `kingfisher`, `lyrebird` (Hero Engineer A) and `owl`, `pelican`,
`secretarybird`, `starling` (Hero Engineer B). The Game Director may change display names and kits; changing an id
needs an ADR.
**Why:** ids are folder names and registry keys, fixed by the Architect in W1.

### D-EP-012 · 18/11/2026 — Union merge for the shared logs
**Decision:** `.gitattributes` sets `merge=union` on `docs/STATUS.md` and `docs/DECISIONS.md`.
**Why:** every agent appends to both on its own branch; union merge keeps every appended entry without conflicts.

### D-EP-013 · 18/11/2026 — Each worktree installs its own node_modules
**Decision:** each worktree runs `npm ci --prefer-offline`. No junctions to the main checkout's `node_modules`.
**Why:** a worktree clean-up that follows a junction could delete the main checkout's dependencies, and the npm cache
makes the second install cheap.

### D-EP-014 · 18/11/2026 — Local only
**Decision:** the project stays on this machine: no git remotes, pushes, pull requests, cloud sessions, published
artifacts or uploads. Installing packages from the npm registry is fine.
**Why:** the user's instruction at kickoff ("keep local, don't push anywhere").

### D-EP-015 · 18/11/2026 — 24 heroes
**Decision:** the roster is 24 playable heroes, superseding the 8 in BRIEF §3. The 8 ids in D-EP-011 stay; the 16
added ids are fixed too: `hornbill`, `flamingo`, `penguin`, `puffin`, `peacock`, `vulture`, `swift`,
`hummingbird` (Hero Engineer A) and `cassowary`, `toucan`, `woodpecker`, `nightjar`, `frigatebird`, `cockatoo`,
`swan`, `kiwi` (Hero Engineer B). Each of the 8 archetypes is covered three times. A match uses 12 distinct heroes
(no hero on both teams). Heroes ship in batches of four (A1 in W3; B1 and A2 in W4; A3 and B2 in W5; B3 in W6), and
M3 is split across W5 and W6, so M4 becomes W7 and M5 becomes W8. Items stay at 48+.
**Why:** the user's instruction ("there should be 24 characters"). Batches of four keep each hero engineer's task the
size the brief planned for.

### D-BUILD-001 · 18/11/2026 — Toolchain versions
**Decision:** exact pins in package.json, locked in package-lock.json: three 0.187.0 (+ @types/three 0.187.0),
@dimforge/rapier3d-compat 0.21.0, vite 8.3.8 (Rolldown), vite-plugin-singlefile 2.3.4, vitest 5.1.1, eslint 10.15.0,
typescript-eslint 8.73.0, @playwright/test 1.65.1, tsx 4.23.15, typescript 6.0.3, @types/node 22.20.5. Node ≥ 22.13.
Nothing else: no @eslint/js, no `globals`, no extra Playwright browsers. Ask Build & Tooling for any new dependency.
**Why:** the latest stable releases that work together. Exact pins because three and Rapier break between minors.

### D-BUILD-002 · 18/11/2026 — TypeScript 6.0.3 rather than 7.0.2; Node 22 types
**Decision:** typescript 6.0.3 (not the 7.0.2 `latest`) and @types/node 22.x (not 26.x).
**Why:** typescript-eslint 8.73, the latest, supports TypeScript < 6.1 only; 7.x is the native Go compiler and its
parser API isn't supported yet. @types/node must match the Node 22 runtime, or tools could call APIs it lacks.
Revisit TypeScript 7 when typescript-eslint supports it.

### D-BUILD-003 · 18/11/2026 — Three TypeScript projects; strictness flags
**Decision:** `tsconfig.base.json` (strict, noImplicitOverride, noFallthroughCasesInSwitch, noUncheckedIndexedAccess,
verbatimModuleSyntax, bundler resolution, noEmit) is extended by `tsconfig.sim.json` (src/sim minus tests; lib ES2023
only, no types), `tsconfig.client.json` (the rest of src; DOM + vite/client) and `tsconfig.node.json` (tools, tests,
e2e, `src/**/*.test.ts`, `*.config.ts`; Node + DOM). `npm run typecheck` is `tsc -b` (incremental, build info in
node_modules/.tmp). noUncheckedIndexedAccess is on; exactOptionalPropertyTypes is off.
**Why:** the compiler enforces the sim boundary: no DOM, Node, `console`, `performance`, timers or `crypto` in
src/sim. Tests sit in the Node project because Vitest's types bring Node globals with them. Unchecked indexing is
the classic entity-store and data-table bug; exact optional types mostly fight third-party types for little gain.

### D-BUILD-004 · 18/11/2026 — Headless WebGL: installed Edge, real GPU, SwiftShader fallback
**Decision:** Playwright drives the installed Microsoft Edge (`channel: 'msedge'`), or bundled Chromium only when
Edge is missing (`npx playwright install chromium` once), with `--enable-unsafe-swiftshader`. `tools/browser.ts`
holds this for both e2e and shots.
**Why:** verified 18/11/2026 on this machine: headless Edge 156 renders WebGL2 on the GPU (ANGLE D3D11, Intel Arc
140T) with no extra flags, and a three.js + Rapier test scene screenshot came out correct. The flag matters only
without a usable GPU (CI, RDP, VMs): Chromium then falls back to SwiftShader instead of refusing WebGL. Forcing
SwiftShader (`--use-angle=swiftshader`) also renders correctly but takes ~2.6 s per shot against ~0.9 s; add it if QA
wants pixel-stable CPU rendering. Chrome and Firefox aren't installed here, so file:// is verified in Edge only.

### D-BUILD-005 · 18/11/2026 — Parallel-safe servers for e2e and shots
**Decision:** e2e: `playwright.config.ts` picks a free port, hands it to its workers through `PERCH_E2E_PORT` and
starts `vite --strictPort` on 127.0.0.1 as its webServer. shots: starts Vite in-process on port 0 with no file
watcher and closes it after the PNG. Vite's watcher ignores .claude/, out/ and dist/. Dependency pre-bundling is
off (three and Rapier are ES modules already).
**Why:** several agents run these at once, so nothing uses a fixed port, and a port clash fails loudly instead of
testing someone else's server. With pre-bundling on, four shots started together on a cold cache hit an EPERM
rename race in node_modules/.vite and one took 6 s; with it off, eight at once all pass in under 4 s with no change
in page load time.

### D-BUILD-006 · 18/11/2026 — Headless sim runner
**Decision:** `tools/sim.ts` runs one match in-process (defaults: seed 1, 60 minutes, 12 bots). `--matches N` forks
one child process per match (the tsx loader is inherited), `--parallel P` at a time (default cores − 1), writes the
per-match telemetry next to a summary JSON and exits 1 if any match crashed. Wall-clock numbers go to stdout and the
summary, never into a telemetry file.
**Why:** a crash or leak stays inside its own process and is counted (M3 needs zero crashes across 20 matches), and
two runs of one seed produce byte-identical telemetry.

### D-BUILD-007 · 18/11/2026 — build:single and start
**Decision:** `build:single` is `vite build --mode single`: vite-plugin-singlefile inlines everything into
`dist/perch.html` (about 5 MB, mostly Rapier's base64 WASM) and leaves the rest of dist/ alone. `start` is
`vite build && vite preview --open`, the optimised build rather than the dev server; `?scene=` defaults to the menu.
**Why:** the brief asks `npm start` to build and serve. Inline module scripts and inlined WASM need no fetches, so
the file runs from file:// (verified in Edge).

### D-BUILD-008 · 18/11/2026 — Lint rules
**Decision:** typescript-eslint `recommended` without type information, plus `no-explicit-any` as an error. Magic
numbers warn in src/ outside src/sim/data/ and tests (ignoring −1, 0, 1, 2, array indexes, default values, enums,
literal types and readonly class fields). src/sim also bans `new Date()` next to Math.random, Date.now,
performance.now, window, document, three and src/client imports.
**Why:** linting the repo takes about 1.5 s. ESLint 10 no longer ships @eslint/js, and strict TypeScript covers most of
its recommended set. `new Date()` reads the wall clock just like Date.now.

### D-BUILD-009 · 18/11/2026 — Authored map data is exempt from the magic-number rule
**Decision:** `src/sim/world/map/data/**` joins `src/sim/data/**` outside the magic-number rule. The Level Designer
keeps authored coordinates, sizes and splines there. Map logic elsewhere in `src/sim/world/map/` (nav-graph building,
mirroring, lookups) stays under the rule.
**Why:** the EP's ruling (18/11/2026): map geometry is data by nature, but code that processes it is not.

### D-DIR-001 · 18/11/2026 — Archetypes for the 24 heroes
**Decision:** gun carry: pelican, hornbill, woodpecker · spirit burst: starling, peacock, cockatoo · tank/initiator:
albatross, penguin, cassowary · support: lyrebird, flamingo, swan · assassin: kingfisher, nightjar, kiwi · area
control: shrike, puffin, vulture · long-range poke: owl, toucan, frigatebird · mobility skirmisher: secretarybird,
swift, hummingbird (GDD §9.0).
**Why:** each bird's real-life signature (pouch, drumming, display, booming, burrowing, soaring) maps cleanly onto
one archetype, and the size bands in GDD §9.24.1 keep all 24 silhouettes distinct at 40 m.

### D-DIR-002 · 18/11/2026 — Map frame and mirror rule
**Decision:** playable area 260 m (x) × 300 m (z); Dawn base south (z −150), Dusk north; gameplay geometry is
authored for the Dawn half and mirrored by z → −z; structure, camp and shop positions are also mirrored in x.
Side lanes 289 m, Riverbank 224 m (GDD §6).
**Why:** a z-mirror makes every lane fair for both flocks while letting the three lanes keep different art; the
sizes give ~22–29 s for a wave to reach the centre, matching 30 s waves.

### D-DIR-003 · 18/11/2026 — Assumed loop rules
**Decision:** where the reference's live behaviour was uncertain the GDD picks the conventional answer and marks it
(assumed): deny pays the denier 25% of the fledgling's value; 1 seed/s passive income; Herons are gated behind
their lane's Hawk; Thicket creatures pay their last hitter; the ultimate unlocks at level 6; the Roc first spawns at
20:00; 100% sell refund within 20 s of buying; stamina regenerates while airborne; one air dash per airtime.
**Why:** each needs a concrete starting value now; Balance tunes them from telemetry and M5 confirms or logs each
one as a deviation.

### D-DIR-004 · 18/11/2026 — Late-game pressure at 35:00
**Decision:** from 35:00 Brood Ward weakens to ×0.6 damage taken and fledglings get +25% damage vs structures.
**Why:** a PERCH addition (not in the reference) to keep bot matches inside the 25–40 min target without capping
match length.

### D-DIR-005 · 18/11/2026 — Damage pipeline and stacking
**Decision:** fixed pipeline order (GDD §5.2); positive resists stack multiplicatively, shred adds after; CDR and
status resist stack multiplicatively (caps 50% / 60%); slows, fire-rate slows and heal reduction use the strongest
instance only.
**Why:** one written order lets QA test the pipeline before Combat builds it, and multiplicative stacking stops
resist and CDR from reaching immunity.

### D-DIR-006 · 18/11/2026 — One vision rule for bots and the minimap
**Decision:** an enemy is visible to a flock within line of sight of an allied hero (40 m), fledgling (20 m) or
structure (30 m), or when revealed; bots use only that plus last-seen positions (GDD §11.1).
**Why:** bots must not see more than the player, and the minimap needs the same rule anyway.

### D-ARCH-001 · 18/11/2026 — Four channels between systems
**Decision:** systems interact only through (1) components on plain entity records, each with exactly one writer;
(2) effects, `ctx.effects.apply`, routed to the single owner of each effect kind; (3) events on a synchronous FIFO bus,
which are facts only, never requests; (4) services on `SimContext` (physics, stats, spatial, rng, clock, team and
objective state). Private state lives in each system's factory closure, never at module level.
**Why:** explicit ownership is what lets 6–7 engineers build in parallel worktrees and merge cleanly; facts-only
events keep the client's per-step log meaningful; closures keep several sims per process (tests, batch CLI) apart.

### D-ARCH-002 · 18/11/2026 — Tick phase order
**Decision:** ai → [core latch] → movement → [spatial rebuild] → abilities → combat → world → damage → statuses →
economy → [flush, telemetry]; within a phase systems run in the order ai, physics, world, abilities, combat, economy,
items. Damage requested before the damage phase lands the same tick; DoT damage lands next tick.
**Why:** bots decide on settled state, movement settles before anything aims, and every damage source of a tick is
resolved in one place in arrival order, so the GDD §5.2 pipeline has one owner and one deterministic order.

### D-ARCH-003 · 18/11/2026 — One effect vocabulary with one owner per kind
**Decision:** the GDD §9.25 primitives are the `Effect` union one-to-one (19 kinds) plus `hook` for hero-specific
behaviour. `EFFECT_OWNERS` fixes each kind's owner (combat: damage, heal, applyStatus, statMod, cleanse, shield,
weaponMod, projectile; physics: displace, dash, teleport, movementMode, attach; abilities: area, summon, tether,
delay, cooldownMod, hook; items: trigger) and the router refuses any other registrant. Numbers in effects are
`Magnitude`s (a literal, a named ability value, or value + k × SP).
**Why:** abilities, items, runes, the Ember and objectives share one machinery, as the brief requires; named values
let upgrade tiers change numbers without code.

### D-ARCH-004 · 18/11/2026 — The stat model lives in core
**Decision:** core owns `ctx.stats`: base values from data, modifier sets per source key, recomputed immediately,
stacking add → pct → mul → max (strongest only) → stack (1 − Π(1 − x)); conditions (stunned, silenced …) come from the
same modifier sets. Consumers apply caps from their own data.
**Why:** physics, combat and abilities all need stats from W2; one small model in core avoids a cross-team dependency
and matches GDD §5.3 and §10 stacking.

### D-ARCH-005 · 18/11/2026 — Hero lifecycle split
**Decision:** core spawns every hero at match start with all components at neutral values (owners adjust on
`entity.spawned`); sim/combat owns death, the respawn timer and respawning at the Home Roost.
**Why:** createSim must produce heroes in W1, while death and respawn belong next to the damage pipeline that causes
them and the Ember rule that shortens them.

### D-ARCH-006 · 18/11/2026 — Commands are the only input
**Decision:** everything the player or a bot does is a `PlayerCommand`, including pings (rate-limited by core) and
conceding (core, from 15:00). `sim.step(commands: HeroCommand[])` takes an array to match the headless CLI; a hero
without a fresh command repeats its last one with no presses.
**Why:** a match is then reproducible from its seed and command log, which is what the determinism test checks.

### D-ARCH-007 · 18/11/2026 — Keep rapier3d-compat; the deterministic build is the fallback
**Decision:** stay on `@dimforge/rapier3d-compat` (BRIEF §1). Its README promises determinism on one machine only.
If QA's Node-versus-browser hash comparison ever diverges inside physics, switch to
`@dimforge/rapier3d-deterministic-compat` (same API) under an ADR.
**Why:** the gate needs same-machine determinism and the compat build is faster; the fallback is a package swap.

### D-ARCH-008 · 18/11/2026 — World frame and the mirrored top-down view
**Decision:** right-handed, +y up; Dawn at −z, Dusk at +z; yaw 0 faces +z, forward = (sin yaw, 0, cos yaw), right =
(−cos yaw, 0, sin yaw). With the GDD's x = east and z = north, a top-down view with north up shows east on the left,
so the minimap and overview cameras map screen-right to −x for a Dawn-at-bottom view.
**Why:** Three.js and Rapier are right-handed; keeping the GDD's coordinates (D-DIR-002) means the 2D views flip x
rather than the world.

### D-ARCH-009 · 18/11/2026 — Vision is a shared service owned by sim/world
**Decision:** sim/world computes `EntityBase.seenBy` (one bit per flock) every tick in the world phase from the
D-DIR-006 rule and the reveal, invisibility and true-sight statuses; bots, unit and structure targeting, the minimap
and outlines read it through `canSee(team, entity)`.
**Why:** one implementation of the rule for every consumer; world already owns two of its three sources (fledglings
and structures) and works in W3–W4, before the minimap (W4) and bots (W5) need it.

### D-ARCH-010 · 18/11/2026 — The body plan stores only what the GDD gives
**Decision:** `BodyPlan` is height, capsule radius, head sphere and muzzle socket. The body capsule height (head
centre − head radius), crouch scale (×0.65), camera pivot (head centre − 0.05 m) and boom (scaled by height) are
derived by shared code (core/aim.ts, data/core.ts).
**Why:** GDD §9.0.1 and §4.1 define them as rules; derived values can't drift between combat, physics, the camera and
the Technical Artist's models.

### D-EP-016 · 18/11/2026 — Briefs live in docs/briefs, agents commit early
**Decision:** wave briefs are files in `docs/briefs/` on main (a shared `W<n>-common.md` plus one per role), and every
agent commits after each working piece. The first wave 2 attempt is discarded.
**Why:** all six wave 2 agents stalled at the same moment before committing anything, and their worktrees were cleaned
up, so the work was lost. Briefs on main make a retry a one-line spawn; frequent commits make an interruption cheap.

### D-EP-017 · 18/11/2026 — Every stage ends launchable, with PLAYABLE.md
**Decision:** a milestone gate closes only when `npm start` opens the menu and the stage's new features are reachable
from it (before the menus are finished, from a listed `?scene=` URL), and the EP has added the stage's section to
`PLAYABLE.md` at the repo root: how to launch, what you can do, what isn't in yet. The EP writes each section after
launching that build and checking it.
**Why:** the user's instruction: progress must be visible after every stage, with a written guide to what works.

### D-QA-001 · 18/11/2026 — The determinism test plays the real 6v6
**Decision:** the determinism test runs `humanRoster(seed, 'shrike')` on 'main' (one scripted human plus 11 bots, the
`match` scene's setup), reading the brief's "12 bots" as the full 12-hero match; two sims step in lockstep and compare
`hash()` and an FNV digest of every step's events every 10 s, then telemetry and view at 3:00.
**Why:** a match holds at most 12 heroes, so a scripted human means 11 bots; lockstep checkpoints name the 10 s window
where a divergence started instead of only failing at the end.

### D-QA-002 · 18/11/2026 — How the pending suites reach each system
**Decision:** damage requests are `damage` effects through `ctx.effects` (INTERFACES §6.1, the path abilities, items
and world use); beak shots and falloff come from real firing with `aimAt`; pod hits are fake `projectile.impact` and
`melee` events (what Combat reports) plus one real-bullet test; fledglings come from real waves on 'main'. Expected
numbers are the GDD's; data-dependent ones (gun damage, falloff ranges, beak override) are read from hero data.
**Why:** each suite then tests its owner's rule through the contracts alone, and keeps working when the Hero
Engineers replace the placeholder kits.

### D-QA-003 · 18/11/2026 — Sandbox conventions
**Decision:** the sandbox sends a command for every hero on every step (bots never act), turns health regeneration off
unless `regen: true`, places heroes by writing `pos` and applying a physics `teleport` effect, and adds test-only stat
or condition sources under `sandbox:<key>`.
**Why:** a smoke test must see only what it caused: no bot input, no regeneration drift in hp deltas, and placement
that works with the stub physics now and Rapier later.

### D-QA-004 · 18/11/2026 — Conditional damage bonuses are additive in step 4
**Decision:** damage.test.ts treats `DamageBonus.mult` 1.5 as +50% added to the attacker's outgoing % before step 4
applies once (100 Song with +25% Song damage and a ×1.5 bonus deals 175, not 187.5).
**Why:** GDD §5.2 step 4 says "additive within the step, then applied once"; the contract calls it a multiplier
without saying how it combines. Interface request to the Architect to state it.

### D-QA-005 · 18/11/2026 — Every e2e run is a review run
**Decision:** `e2e/scenes.spec.ts` loads every scene in the router's `SCENES` (imported, so a new scene is covered
automatically), requires `__perch.ready` and no console or page errors, and saves a 1920×1080 screenshot of each scene
to `out/shots/review/` on every run; no pixel comparison.
**Why:** the shots cost under a second each inside a run `npm run check` already makes, so reviewers always have
current pictures.
### D-RENDER-001 · 18/11/2026 — Blockout: one merged mesh per material group, vertex colours, face normals
**Decision:** every `MapData` prim becomes a non-indexed, vertex-coloured piece (colour per material tag, ±6% jitter,
darker foot on tall prims) and merges into one mesh per group: matte (most tags), water, Dawn and Dusk (emissive team
glow). Map features (Updraft cables and stations, Vines, shops) share one more mesh; lanes and Chimney shafts are two
translucent meshes; structure-anchor placeholders one mesh, hidden once any structure entity exists. A map renders in
8–12 draw calls before shadows.
**Why:** a handful of draw calls for any map, flat shading without derivative shaders, and colour variety without
textures (GDD §14.1).

### D-RENDER-002 · 18/11/2026 — Lighting values: GDD numbers × π, neutral tone mapping, softer shadows
**Decision:** Three's lights are physical, so the GDD §14.5 intensities are multiplied by π and tone-mapped with
`NeutralToneMapping`. The hemisphere light is 1.0 instead of 0.6 and a shadow removes 80% of the sun
(`shadow.intensity`), because at the GDD values faces turned from the low sun went near-black. Three 0.187 removed
`PCFSoftShadowMap`; soft PCF is `PCFShadowMap` with `shadow.radius`.
**Why:** readable shade at street level and from above; the GDD numbers stay as the named inputs.

### D-RENDER-003 · 18/11/2026 — Fog thins with camera height; near and far planes follow it
**Decision:** fog density = preset density × min(1, 30 m / camera height). The far plane sits where the fog is opaque
(clamped 300–3000 m) and the near plane is max(0.1 m, 0.005 × height). The shadow box follows the camera's target
(half-size = 1.1 × camera-to-target distance, 45–240 m), snapped to whole texels.
**Why:** at the GDD density the overview camera (262 m from the centre) saw the map 87% fogged. The player camera
still gets the GDD fog; the overview and top cameras see the whole map through light haze.

### D-RENDER-004 · 18/11/2026 — A quality change rebuilds the WebGL context
**Decision:** `setQuality` creates a new `WebGLRenderer` and canvas with the preset's antialiasing, pixel ratio and
shadow-map size, swaps it into the container and disposes the old one. `Renderer.canvas` is a getter.
**Why:** antialiasing is fixed when a WebGL context is created, so this is the one way to switch every preset field
live; one code path is simpler than special-casing the fields that could change in place.

### D-RENDER-005 · 18/11/2026 — Decorative forest and floor beyond the bounds; dev-only renderer hooks
**Decision:** the blockout adds a floor to the horizon and three rings of instanced giant trees 28 m outside the bounds
(scaled down for shallow maps such as 'arena'; they receive shadows but cast none). Dev builds only:
`?renderFixture` swaps 'main' for the renderer's fixture map, `?renderCam=x,y,z,tx,ty,tz` fixes the camera, and
`window.__perchRender` reports draw calls and triangles and switches quality. Production builds strip all three.
**Why:** the menu and overview cameras need a world around the map, not a square in a void; the hooks let the renderer
be checked against a richer map than the placeholder without touching the router.
### D-COMBAT-001 · 18/11/2026 — Melee timing and heavy damage
**Decision:** a light melee starts on release (released before 0.35 s) and hits 0.25 s later; holding 0.35 s commits a
heavy melee (a 3.5 m `dash` lunge is requested from physics then) that hits 0.6 s after the press. Heavy damage =
light × 2 + 15, light = the `meleeDamage` stat (50 when hero data sets no base). A swing is a 1.2 m sphere cast 2.8 m
along the look direction from the camera pivot; the nearest hitbox is struck (the Ember only by a heavy).
**Why:** GDD §5.7 gives 50 + 3/level and 115 + 6/level; ×2 + 15 matches both exactly while the contract keeps one
melee stat. Timing from the release is the only reading where a tap can't land before it is known to be a tap.

### D-COMBAT-002 · 18/11/2026 — Combat places a respawning hero
**Decision:** at respawn combat writes the hero's `pos` (its spawn anchor, i.e. where core first placed it) and zeroes
`vel`, then emits `hero.respawned` with that position for physics to re-seat its controller.
**Why:** INTERFACES §9 gives "respawn at the Home Roost" to combat while `pos` belongs to physics; writing the
teleport once and announcing it keeps both consistent, and works before physics exists.

### D-COMBAT-003 · 18/11/2026 — Beak shots outside guns
**Decision:** a `damage` effect flagged `beakShot` is a beak shot when `target.point` lies inside the target's head
sphere, and multiplies by `COMBAT.abilityBeakShotMult` (×1.5, Moonlit Mark); combat's projectiles deliver head hits
at the head centre. The attacker's `beakShotBonus` and `beakShotFlat` apply to gun beak shots only. Lyrebird decoys
(summon units of kind decoy) use their owner's BodyPlan, head included.
**Why:** GDD §5.4 and §9.5; DamageEffect has no multiplier field (interface request filed).

### D-COMBAT-004 · 18/11/2026 — What unstoppable and intangible block
**Decision:** unstoppable blocks, and removes on gain, only statuses that carry stunned, silenced, disarmed, rooted,
grounded or a slow (`COMBAT.unstoppableBlocks`); DoTs, amps, shred and heal reduction still land. Intangible blocks
every negative status and all damage, and shots pass through it.
**Why:** GDD §5.9 lists exactly those; the StatusDef TSDoc's "negative statuses are blocked by unstoppable" is broader.

### D-COMBAT-005 · 18/11/2026 — Periodic effects and the DoT convention
**Decision:** a status's periodic `damage` and `heal` effects are scaled by the instance's magnitude × stacks and run
with the status's cause marked `via: 'status'` (structures ignore them). The shared BLEED and BURN deal
`tickIntervalS` per tick at magnitude 1, so they are applied with magnitude = damage per second. Periodic effects
queued in the statuses phase land in the next tick's damage phase.
**Why:** GDD §5.12 "duration-weighted damage per tick" with one def per DoT type; the magnitude carries the number.

### D-COMBAT-006 · 18/11/2026 — Projectiles: store entities, pooled flight state
**Decision:** gun bullets with travel time and ability projectiles are `projectile` entities (so the renderer sees
them); their flight state (direction, distance, pierce left, targets hit) lives in pooled records reused between
shots. A projectile's `onExpire` runs whenever it ends: on the entity that stopped it, on the world, or at range.
**Why:** the store contract allocates an entity per spawn, so pooling covers everything else; firing `onExpire` on any
end lets "bursts on impact or at max range" (Hush) be one effect list.

### D-COMBAT-007 · 18/11/2026 — Pipeline details the GDD leaves open
**Decision:** a hit that comes to 0 after step 7 (invulnerable, areas or DoTs on structures) emits no
`damage.applied`. Structures take ×0.5 from all Song that is not area or status damage (item procs included). The
level-up heal is the hero data's maxHealth growth × levels gained; if Molts land after `hero.level`, the rest is
applied in the next statuses phase. Assists: enemies of a hero victim who damaged it, plus their allied heroes who
healed, shielded or buffed one of them or the killer, within 12 s; non-hero victims get none (economy uses 40 m).
Shell-loaders wait `COMBAT.perRoundStartS` (0.3 s) before the first round.
**Why:** each is the narrowest reading of GDD §5.2, §5.13, §7, §8.6 and §9.2 that the contracts can carry.

### D-COMBAT-008 · 18/11/2026 — Hitbox broad phase
**Decision:** casts up to 24 m query `ctx.spatial` padded by 6 m (it holds feet positions); longer casts (aim rays,
hitscan) scan the hero, unit and pickup lists with a distance-to-segment reject; structures are always scanned.
**Why:** a 300 m aim ray would touch ~1,500 grid cells. With the scan, 12 heroes firing plus 150 units cost
0.07–0.10 ms per tick instead of 0.26 ms. Units taller than the 6 m pad can be missed near the ends of short casts.
### D-ABIL-001 · 18/11/2026 — What a cast's effects land on
**Decision:** self, direction and point casts target `entity = caster` (point = feet, aim point, or the ground point
clamped to range; dir = look, muzzle → aim point, or flat look); unit casts target the chosen entity. Effects for
others go through a projectile, area, dash onHit/onArrive, tether or summon. A unit cast reaches its caster with
`onCaster(effects)` (sim/abilities): a 0.01 m burst on the source that only the source matches. Physics should
move `cause.source` for dash and teleport, heading for `target.entity` when it isn't the mover, else `target.point`.
**Why:** self-buffs inside aimed casts are common (Plunge, Scatter, Rampage, Tempest Dive); with entity = null they
had no target. Unit casts with self effects (Riverstrike, Night Swallow) are rare, so a helper covers them until the
contract has a first-class channel.

### D-ABIL-002 · 18/11/2026 — When a cast spends its charge
**Decision:** a cast spends its charge and starts its cooldown when it lands, after its effects and onCast hook. A
wind-up broken by stun, silence or death spends nothing; a channel broken later has already spent. Cooldown
reduction is read when each cooldown starts and capped at 50%.
**Why:** GDD §9.0.1 ("the cooldown is still spent if the cast had completed"). Spending after the effects means a
`cooldownMod` in a cast's own effects (Crest Flare) reaches only the other slots. Riverstrike's "a stun refunds 50%"
becomes a full refund.

### D-ABIL-003 · 18/11/2026 — cooldownMod changes the source's cooldowns
**Decision:** `cooldownMod` always acts on the cause's source hero, whatever the effect's target.
**Why:** every GDD use refunds the caster's own cooldowns, often from inside a dash onHit or a kill trigger whose
target is the enemy (Plunge T3, Thousand Beats, Riverstrike, Spear Bill T3).

### D-ABIL-004 · 18/11/2026 — Area timing and membership rules
**Decision:** a lasting area applies its tick effects first one interval after it appears and last on its final tick
(duration ÷ interval applications). onEnter and onCross re-fire for one target at most once per interval (Butcher's
Ring: interval 1.5 s gives "once per hero per 1.5 s"). onCross fires on crossing a ring's mid radius, or any other
shape's edge. Cylinder, ring and box are vertically centred on the area; cones reach 3 m up and down. A shape whose
size resolves to ≤ 0 does nothing. Areas with only tick effects check membership only on ticks they fire.
**Why:** one written rule per edge case so kits and QA agree; the membership skip halved spatial queries in a dense
fight.

### D-ABIL-005 · 18/11/2026 — Summon behaviours
**Decision:** health 0 means 1 hp plus `invulnerable`; traps are also `invisible` (so the 8 m invisibility rule hides
them). Turrets and decoys attack every 0.5 s, the nearest visible enemy in line of sight, heroes first, with
`trigger` (when given) as their range and filter. Decoys run along the flat cast direction at their owner's move
speed. Any other behaviour id calls the owner's `onEffect(behaviour, {entity: summon}, cause)` every tick.
**Why:** traps, Echo Double, Burrow Colony and Gale Shield need these and SummonEffect has no other fields for them.

### D-ABIL-006 · 18/11/2026 — Upgrade tiers only add: three data patterns
**Decision:** kits express tiers that change nested numbers with (1) value gating: a nested magnitude names a value
that is 0 at base and the tier raises it (Plunge T3's slow and refund, Thorn Larder T3's burst radius); (2) a
parallel area: a tier that adds to a lasting zone appends a second zone with the same size (Briar Patch T3);
(3) a cleanse by id to lift a base penalty (Grand Chorus T3).
**Why:** AbilityUpgrade can add values, cooldown, charges, range and top-level effects only; these patterns cover
most remaining GDD tiers without hooks.
### D-CTRL-001 · 18/11/2026 — Two Rapier worlds, stepped only when needed
**Decision:** map prims and structures live in a static world that is stepped only when a collider is added or
removed; hero query capsules (Layer.Hero) live in a second, tiny world synced and stepped only when a query asks for
Layer.Hero after heroes moved. Each hero's character-controller proxy sits in the static world with no layer bits.
There is no per-tick `world.step()` (ARCHITECTURE §4.6 says one per tick); nothing is dynamic, so nothing integrates.
**Why:** measured on this machine: Rapier queries only see moved or new colliders after a step, and a step costs about
0.15 µs per collider even when nothing moved (0.15 ms at 1,000 prims, 0.5 ms at 3,000), which alone would blow the
0.3 ms physics share. The static world's contents change only on deterministic spawn and despawn events.

### D-CTRL-002 · 18/11/2026 — Units move on cached ground heights, without colliders
**Decision:** `moveCharacter` on a unit (no controller) moves it by `delta` and seats it on the highest surface at or
below its feet + step-up, from a lazily built cache of every surface top in 0.25 m columns (cleared when the statics
change). Units ignore walls and have no colliders, so Layer.Unit queries find nothing. `groundHeight` stays an exact
raycast (about 2 µs).
**Why:** 150 raycasts per tick cost about 0.3 ms; the cache costs about 0.08 ms per tick for 150 units walking new
ground and less on lanes walked before. Fledglings follow lane polylines, so walls don't matter to them.

### D-CTRL-003 · 18/11/2026 — Velocity against walls, and where the feet are
**Decision:** on the ground a hero keeps its intended velocity against walls (ground acceleration re-targets it every
tick); in the air velocity becomes what the collision allowed; a displaced hero that hits a wall stops (GDD §3.9).
The controller proxy floats one skin (0.02 m) above `pos`, so `pos.y` is the real ground contact.
**Why:** clipping velocity on the ground left too little push for Rapier's auto-step to finish a kerb, and the
hero slid back off it. Spawns and teleports seat heroes exactly on the ground; inside the skin the controller
occasionally stalled for a tick.

### D-CTRL-004 · 18/11/2026 — Who a physics effect moves
**Decision:** displace and attach act on the target entity (attach holds it in front of the cause's source). A dash
with dir 'target' and a teleport to a point or behind a target move the cause's source. Every other dash, teleport
'base' and movementMode move the target entity, or the source when the target has none. Effects on units are ignored
(their `pos` belongs to their spawner).
**Why:** DashEffect says "the target (normally the caster)", but a dash or teleport aimed at an enemy has the enemy as
its target. This reading covers every §9.25 use (Plunge, Wing Slam, Long Stride, Riverstrike, Gulp, the modes).

### D-CTRL-005 · 18/11/2026 — Displacement and ability-dash shapes
**Decision:** push, pull and along launch an arc at 20° whose flat-ground range is the effect's distance (pulls are
capped at the distance to the origin); the push is added to the current velocity; 20% air control until landing.
Knock-up is straight up to `distance` with no control until landing or 1.5 s. Ability dashes run over whole ticks
through the controller (so they stop at walls), with a 4h·t(1−t) arc; they leave at min(dash speed, run + 1), except
dashes to a target, or dashes cut short by a wall or stopOnHit, which stop dead. "Touched" enemies are those whose
spatial sphere overlaps the hero's (spatial positions are one tick old in the movement phase).
**Why:** GDD §3.9 gives distances, not impulses; a fixed launch angle turns each distance into one impulse with a
natural hop. A leap to a point should land on it.

### D-CTRL-006 · 18/11/2026 — Mantle reach is measured from the ground
**Decision:** a mantle triggers when the controller reports a wall the hero pushes into (input, or flight direction
when airborne), a walkable top is 0.6–2.4 m above the lower of the feet and the ground last stood on, and the
standing capsule fits there. The hero rises during the first 60% of the 0.35 s and moves onto the ledge during the
last 60%, then keeps 50% of its speed.
**Why:** "0.6–2.4 m above the feet" measured from airborne feet would let a jump (apex 1.6 m) mantle a 2.6 m ledge,
and GDD §16 says it never must. Contact-triggered checks cost a raycast only when the hero touches a wall.

### D-CTRL-007 · 18/11/2026 — Traversal details the GDD leaves open (assumed)
**Decision:** Updraft riders' feet are on the line; a station mounts within 2 m horizontally from 14 m below to 2 m
above it; a jump-in mounts within 1.5 m of the line; no air mount for 0.5 s after leaving a line; the end of a line
drops the rider with no velocity. A Chimney base is its 1.5 m radius from 0.5 m below to 2 m above the bottom point;
the exit leaves steering onto the roof to the player. A Vine is grabbed within 0.4 m of the capsule's front and 1 m
either side; Space leaves it at 5 m/s out plus the normal jump speed up; at the top the hero steps onto a surface
behind the vine if one fits, else holds at the top. Falling below killY reseats the hero at its spawn (no death).
**Why:** each needed a concrete value now; all are in `src/sim/data/movement.ts` for Balance.
### D-LEVEL-001 · 18/11/2026 — The map is authored as half a map and built in code
**Decision:** `src/sim/world/map/data/main.ts` authors the Dawn half and the z = 0 strip; `build.ts` mirrors the half
(z → −z, yaw → π − yaw), builds climbs and Updrafts, derives mantle ledges from box edges (top free, 0.6–2.4 m above
the ground in front) and builds the nav graph. The east jungle reuses the west jungle's block plan mirrored in x and
rebuilt in timber; the three lanes are dressed separately. Anchors on z = 0 face ±x so they are their own mirror.
**Why:** symmetry and the GDD §3 reach limits hold by construction instead of by hand-checking ~600 prims, and the
tests still check the result independently. The x-mirrored jungle keeps both side jungles equally fair in W2; the
W6 verticality pass can make them differ.

### D-LEVEL-002 · 18/11/2026 — The nav graph is generated from the geometry, on first access
**Decision:** nodes come from lane samples, building corners and roofs, wall ends, ramp ends and middles, wide
cylinder tops, climb ends, Updraft stations and every anchor (Dawn half, merged within 2.5 m, then mirrored). Links
are tried between nodes up to 14 m apart (skipping pairs with a node on the way) and classified from the ground
profile between them: walk, drop, mantle (0.6–2.4 m), jump (jump-mantle up to 3.6 m, or a gap up to 3.5 m) or
dashJump (a gap up to 7 m); climbs and Updrafts add chimney, vine and updraft links. Only what is reachable both ways
from a spawn is kept. `MapData.nav` is a getter that builds the graph once, on first access.
**Why:** a hand-authored graph of ~900 nodes would go stale with every geometry edit; a generated one stays
consistent and the tests check it. It costs ~40–75 ms and only bots read it, so `loadMap` stays ~30 ms.

### D-LEVEL-003 · 18/11/2026 — Updraft stations on the line; tower stations set back 6 m
**Decision:** stations are points on the Updraft line, 12 m above the lane path (GDD §6.3): both gates, the middle,
and for each Heron and Hawk a point 6 m along the lane from it toward its own gate.
**Why:** Herons and Hawks stand on the lane path, so a station directly above one would sit inside its model and
out of reach from the ground beside it; 6 m back puts it on the owning flock's side.

### D-LEVEL-004 · 18/11/2026 — Climb geometry convention
**Decision:** a chimney is a 1.5 m-radius shaft centred 1.6 m out from its building's wall, from the ground to 1 m
above the roof, with no prim. A vine's `bottom` and `top` are 0.5 m out from the wall, at the ground and at the roof
edge; `out` points away from the wall. The roof is on the far side of the wall in both cases.
**Why:** the shaft must stay clear for the rider, and the extra metre lets the exit pop (+6 m/s) carry the rider over
the roof edge.

### D-EP-018 · 18/11/2026 — One integration engineer per wave for merge defects
**Decision:** defects that appear only after a wave's branches are merged are fixed on `integrate/w<N>` by one
temporary integration engineer acting for the owners, limited to a listed set of defects, with root-cause fixes in the
owning system and no contract changes. QA's gate review then checks the result.
**Why:** reopening four owners for four small cross-system fixes costs more than one focused agent, and the gate
review still independently checks every change.

### D-EP-019 · 19/11/2026 — Model per agent
**Decision:** each agent's model is chosen by how hard its job is. Opus: contracts, core sim systems (physics, combat,
abilities), bot AI, objectives rules, the economy and item framework, hard integration debugging. Sonnet: hero kits on
the existing framework, procedural models, VFX, UI, audio, map passes, QA test writing and gate reviews, balance runs.
Haiku: docs sync, small tooling and bookkeeping. A role steps up a tier if its output fails review.
**Why:** the user asked to stretch the usage allowance after six Opus agents hit the 5-hour limit together.

### D-EP-020 · 19/11/2026 — Beak shot through head and body stands
**Decision:** a bullet whose path crosses both the head and the body counts as a beak shot, as GDD §5.4 states ("Head is
tested before body"). Combat's behaviour is correct; the wave 2 integration note calling it a defect is withdrawn.
**Why:** it is the Game Director's deliberate rule, and the Director has final say on fidelity.

### D-EP-021 · 19/11/2026 — Wave 3 composition
**Decision:** wave 3 adds two roles the plan didn't have there: UI/HUD (menu, hero select, a minimal HUD and pause,
because Stage 2 must be playable from the menu) and a Systems follow-up engineer acting for Combat, Ability Systems and
Character Controller (the accepted wave 2 contract follow-ups, the framework gaps Hero A's kits need, and the idle-drift
defect). QA's test-first suites for wave 4 (structures, levels, AP, shop) move into the wave 3 gate review.
**Why:** Stage 2's launchable gate needs UI; Hero A's kits need framework features that the original owners aren't
scheduled to build; eight agents is the wave limit, so QA's in-wave slot moves to the gate.
### D-EP-022 · 19/11/2026 — Timing assertions run serially in their own check step
**Decision:** every test that asserts on elapsed time or ms per tick lives in a `*.perf.test.ts` file (combat, world,
physics, abilities, main map build). `npm test` excludes that pattern; `npm run perf` (vitest.perf.config.ts) runs
only those files, one at a time, and each test takes the median of 5 runs (tests/helpers/perf.ts). `scripts/check.sh`
runs `perf` right after `test`. The budgets are unchanged.
**Why:** a wall-clock budget measured while 47 test files run in parallel tests the machine's load, not the code: the
fledgling test read 0.17 ms alone and 0.54 to 0.84 ms in the parallel run against a 0.5 ms budget, and failed the gate
at random. Serial runs and a median measure the code; loosening the budget would have hidden real regressions.
### D-ARCH-011 · 18/11/2026 — Commands are copied into a per-hero latch and sanitised
**Decision:** each hero's spawn-time command object is core's latch. After the ai phase core copies the fresh command
into it (a `step()` command first, else whatever a bot assigned to `h.command`, judged fresh when it isn't the latch
itself) and sanitises it: non-finite axes become 0 and axes clamp to ±1; non-finite yaw or pitch keep the previous
value, yaw wraps to ±π, pitch clamps; an upgrade slot outside 0–3 and a ping at a non-finite point are dropped.
Without a fresh command the latch keeps its values and clears the one-shot fields. `h.command` always points at the
latch; nobody else mutates it.
**Why:** the W1 staleness test compared `h.command` with the object from before the ai phase, so a bot reusing its
own command object lost every press (QA's review); NaN look angles reached the aim maths; the latch, the ping filter
and the command map allocated per hero per tick. Normal input is copied unchanged, so the seed-1 hash stayed
4acbedb035dce146.

### D-ARCH-012 · 18/11/2026 — Seeds use all 53 bits
**Decision:** an RNG stream seeds its mixer from the low 32 bits of the match seed (xor the stream name's hash) and
xors the high bits, `floor(seed / 2^32)`, into one of sfc32's four state words.
**Why:** `createSim` accepts any safe integer but the W1 mixer folded it to 32 bits, so seeds 2^32 apart played the
same match. Seeds below 2^32 keep the sequences they always had.

### D-ARCH-013 · 18/11/2026 — The practice match, and `implemented` on hero modules
**Decision:** Play → hero select → `AppActions.startMatch(setup)` → `app/router.ts matchConfig(setup)`: 'main',
fledgling waves on all three lanes, the human on `setup.team` (Dawn for practice) with the chosen hero, plus
`MatchSetup.bots` bot heroes (default 0). `?scene=lane&hero=<id>` starts the same match. Hero select lists all 24
heroes and offers only those whose `HeroModule.implemented` is true; each hero's engineer sets it when the kit is
complete. The router and `startMatch` accept any hero, so screenshots of placeholder heroes still work.
**Why:** Stage 2 (D-EP-017) must drop the player into a lane as a bird before Bot AI exists (wave 5); bot heroes that
stand still would only clutter the practice. A flag on the module keeps the registry the Architect's while the hero
engineers decide when their kits are done.

### D-ARCH-014 · 18/11/2026 — Physics moves displaced units
**Decision:** displace, dash and attach effects move units as well as heroes. While one acts on a unit, sim/physics
writes the unit's `pos` and `vel` (an exception to "the spawner writes a unit's transform", like combat's respawn
write) and sets `rooted` on it under the stat source `'physics:displaced'`, cleared when the displacement ends. sim/world
(fledglings, neutrals) and sim/abilities (summons) don't move a unit that is rooted or stunned.
**Why:** GDD knockbacks, pulls and carries (Wing Slam, Tempest Dive, Rogue Wave) hit fledglings too, and physics
already has the displacement shapes and the unit ground cache (D-CTRL-002). Steering owners must honour root and stun
on units anyway, so the same condition hands the unit over without a new field.

### D-ARCH-015 · 18/11/2026 — Number fields become Magnitudes in two steps
**Decision:** `DamageBonus.targetHpBelow`, `DamageEffect.missingHpPct` and `DamageEffect.executeBelow` stay
`number` in this round. In wave 3 sim/combat reads them through `ctx.effects.magnitude(value, cause)` (which accepts a
number); the W3.5 round widens them to `Magnitude`. Until then a tier that raises one (Kingfisher's Spear Bill T2 and
Riverstrike T2) uses a hook.
**Why:** widening now would break Combat's arithmetic on them, and contracts can't change mid-wave; doing it in two
steps needs no duplicate fields and no code change at the widening.

### D-ARCH-016 · 18/11/2026 — Movement-mode restrictions are Motor fields, not conditions
**Decision:** physics publishes a movement mode's `allowGun` and `allowAbilities` as `Motor.modeAllowsGun` and
`Motor.modeAllowsAbilities` (optional; absent means allowed); combat blocks the gun and abilities block casting from
them.
**Why:** mapping them to `disarmed` and `silenced` would show as those states on the HUD and in the view flags, and
silence ends channels, so a mode started by a channelled ability (Burrow) would end its own channel.

### D-UI-001 · 19/11/2026 — HUD updates are change-gated cells, events drive transient effects
**Decision:** the HUD builds its DOM once and writes each text, class or style only when its value differs from the last
one written; hit markers and pod banners use `Element.animate` started from `damage.applied` and `pod.resolved`
events for the local hero. View-to-display mapping lives in pure `display.ts`.
**Why:** no per-frame allocation or layout thrash (D-EP-009 perf rules), and the mapping is unit-testable without a DOM.
### D-ECON-001 · 19/11/2026 — Pods resolve in the economy phase from queued hits; pod radius 1 m
**Decision:** `projectile.impact` (gun, or `via` absent) and `melee` events on a pod are queued and resolved in the
economy phase by pod age: ignored while rising (< 36 ticks), resolved while ripe, gone at 120 ticks. The pod is
spawned in the `entity.died` handler (value V/2 unrounded; payments floor). Hit radius is 1 m (back to 0.25 m, the
drawn orb, in the wave 3 integration once the aim ray stopped on pods, D-SYS-005).
**Why:** one ordering for hits emitted by combat the same tick and by tests between ticks; the GDD gives no pod size and
a muzzle-offset bullet misses a smaller orb at lane range.

### D-ECON-002 · 19/11/2026 — Passive income lands in wave 3
**Decision:** 1 Seed per second per hero from 0:30 (GDD §8.4, marked assumed), paid as `seeds.gained` reason 'passive'.
**Why:** tiny, and net-worth curves are otherwise flat until bounties exist in wave 4.
### D-CAM-001 · 19/11/2026 — Pull-in moves the camera along the aim ray; ramps are wedges
**Decision:** collision pull-in shifts the camera along the aim ray's own direction by the amount the pivot-to-camera
sphere cast is blocked, rather than along the pivot-to-camera line; ramps are tested as wedges, not boxes.
**Why:** the crosshair then always points along the sim's aim ray. Ramp boxes would contain the hero standing on the slope.

### D-CAM-002 · 19/11/2026 — Resume re-locks the pointer both ways
**Decision:** `setEnabled(true)` requests the pointer lock (works when resume came from a click) and a click on the
stage re-locks if the browser refused. Esc is reported once whether it arrives as a keydown, a lock loss or both.
**Why:** Esc releases the lock, and a request without a user gesture is refused.
### D-RENDER-006 · 19/11/2026 — VFX are five instanced meshes drawn in `render()`, not per-effect meshes
**Decision:** src/client/vfx draws every effect with five additive InstancedMeshes (box, sphere, cylinder, cone, ring;
fixed capacities in `vfx/constants.ts`, a full mesh drops instances), so a busy fight costs 5 extra draw calls. Short
effects (tracers, sparks, puffs, rings) live in a fixed ring of 1024 records; effects that follow entities (projectiles,
pods, areas, summon placeholders, status markers, tethers, hit flashes) are redrawn from the view each frame. Fading is
darkening (additive blending), so no per-instance alpha exists. The VFX module reaches the renderer's scene through
`render/host.ts` (a WeakMap keyed by the `Renderer` object, plus a `beforeRender` hook that `render()` calls) so the
`Renderer` contract is unchanged; effects are placed inside `render()` with the frame's own interpolation, `Vfx.update`
is a no-op.
**Why:** one mesh per effect would cost a draw call each (30+ bullets alone); the contract has no scene access; drawing
from `update()` (after `render()`) would lag bullets by a frame (~3 m at 200 m/s).

### D-RENDER-007 · 19/11/2026 — The entity layer skips what VFX draws
**Decision:** `vfx/drawn.ts` `drawnByVfx(e)` is true for projectiles, areas, seed pods and trap/turret/wall summons;
render/entities.ts gives those no model-kit model. Decoys, Eggs, runes and Embers still go to the ModelKit.
**Why:** the kit's placeholder box would otherwise stand under every bullet and area. If the Technical Artist models
pods or summons later, remove that kind from `drawnByVfx` (one line) and the kit takes over.

### D-RENDER-008 · 19/11/2026 — Hitscan tracers come from the shot's impacts; gun type from the hero registry
**Decision:** `weapon.fired` draws a muzzle flash; if the shooter's `HEROES[id].def.weapon.hitscan` is true, one tracer
per `projectile.impact` it owns in the same batch (pods skipped), else one full-length (60 m) tracer. Projectile guns
get no tracer: their bullet entity is drawn from the view. Fledgling and structure attacks come from `damage.applied`
with via 'unit' or 'structure' (a swipe up close, a tracer from slingers, turrets, structures or beyond 5 m).
**Why:** the events carry no weapon kind or end point. Camera and UI already read the registry for hero data.
### D-SYS-001 · 19/11/2026 — Grounded heroes take no gravity step, and rest exactly
**Decision:** a hero standing on the ground (grounded, not rising) moves with no vertical delta: Rapier's snap-down
keeps it on the ground and on slopes. While it also has no horizontal motion, a controller move smaller than
`CONTROLLER.restBand` (1e-3 m, the sum of |x|, |y|, |z|) is dropped, so an idle hero's `pos` and `vel` stay bit-identical
tick after tick.
**Why:** the W2 gravity step (3.5 mm a tick) pushed the proxy into the controller's 2 cm skin, where Rapier nudged the
feet ~1e-4 m every tick (the idle drift) and, from a fresh seat, stalled one tick of a dash now and then (a lost 0.46 m,
found while fixing the drift). Without the step, neither happens; a free fall moves 3.5× the band, so it never holds a
hero in the air.

### D-SYS-002 · 19/11/2026 — Summon count, cap and end effects
**Decision:** one `summon` application makes `count` summons fanned evenly across `spreadDeg` around the target
direction; the per-source cap is max(`maxCount`, `count`), so a cast never replaces its own summons. `onEnd` runs when
a summon dies (on `entity.died`, in the damage phase), expires or is replaced past the cap — not when a trap fires —
with target = its last position (entity null), dir = its current facing (`yaw`, so a wall a hook turns bursts the way
it faces) and its cause with `origin` moved to that position (pushes in a burst go away from the summon).
**Why:** Echo Double T2 (two decoys, maxCount 1) and Gale Shield T3 (a burst forward from a wall that follows the aim)
need exactly this; a trap's trigger effects already are its end.

### D-SYS-003 · 19/11/2026 — Aim dashes follow the pitch; a target dash at the caster goes to the point
**Decision:** a `dash` with dir 'aim' and no `arcHeight` follows the aim pitch, at most `DASH.aimMaxPitchUp` (30°)
upward, any angle down, `distance` measured along that line. Setting `arcHeight` (0 = flat) keeps an 'aim' dash
horizontal. A dir 'target' dash whose `target.entity` is the mover itself (point casts, D-ABIL-001) goes to
`target.point`.
**Why:** Plunge (GDD §9.3) dashes along the camera aim with a 30° clamp, Wing Slam (§9.2) is horizontal, and
DashEffect has no clamp field; the TSDoc already reads `arcHeight` 0 as "a flat dash". Tempest Dive is a point cast,
so its target entity is the caster and the dash went nowhere.

### D-SYS-004 · 19/11/2026 — Displacements end where they land; wall slams; displaced units
**Decision:** a push, pull or along displacement stops the hero (or unit) where its arc lands — no ground skid — so it
travels its `distance` on flat ground (± 0.2 m measured). A wall slam is a displaced entity meeting a wall with at least
`DISPLACE.wallSlamSpeed` (4 m/s) of horizontal speed toward it, once per displacement: `onWall` with the displacement's
cause on the entity, target dir into the wall, plus a `movement` 'wallSlam' for heroes (also for displacements without
`onWall`). Units move under displace, dash and attach in sim/physics (units.ts): rooted under 'physics:displaced' while
they move, a ballistic flight over the cached ground with one horizontal ray a tick for walls, landing interpolated
within the tick; knock-ups and dashes too; unstoppable units ignore all three.
**Why:** GDD §3.9 gives flat-ground distances; the W2 controller kept the landing speed and decelerated, so a 6 m push
slid to 8.4 m. Units have no controller (D-CTRL-002), so the ray is the cheapest honest wall test.

### D-SYS-005 · 19/11/2026 — The aim ray stops on seed pods; walls are boxes for every cast
**Decision:** combat's aim-point resolution includes pods, so a bullet converges on the pod under the crosshair (it
still passes through pods, GDD §5.6). A unit with `unit.size` is hit as a box of that size standing on `pos`, turned by
`yaw`, grown by the cast radius on every side (square corners); it stops enemy shots from either side.
**Why:** without pods in the aim ray, a shot at a pod 6 m away aimed at the world behind it and passed ~0.75 m from the
pod (Economy's D-ECON-001 workaround). A Minkowski box is one slab test; the rounded corners it skips are a few cm.
### D-HEROA-001 · 19/11/2026 — GDD numbers read as follows for Shrike, Albatross, Kingfisher, Lyrebird
**Decision:** (1) Resist and "+x%" buffs are additive (`op: 'add'`), so Albatross's Salt Hide T1 is exactly +10 points;
Albatross's T3 ally share is a flat 20% (half of 30% + the T1 10%, tiers being bought in order). (2) Salt Hide heals 10% of
max HP through a hook (a Magnitude can't take a fraction of max HP). (3) Thorn Larder's burst is centred on the triggering
hero with radius 1.5 m, 4 m from T3. (4) Echo Double's decoy shot is a fixed 4.8 Talon (30% of the level 1 gun damage); it
doesn't grow with Molts or items. (5) Wing Slam's "within 1.5 m of the path" is dash contact (the controller's touch test).
(6) Gale Shield's 15% slow lasts until the wall ends, then is lifted. (7) Riverstrike T2's extra 6% missing HP is a second
hit read after the main hit lands, so it is a few HP more than 18% of the missing HP at the strike; a stun during the wind-up
refunds the whole cooldown (framework, D-ABIL-002). (8) Butcher's Ring's heal reduction and T3 damage zone cover every enemy
in the 9 m radius, not only heroes. (9) A kill-based refund (Spear Bill T3, Riverstrike) counts damage over time from the
same ability (Spear Bill's bleed keeps its ability id).
**Why:** each is the narrowest reading of the GDD text the contracts can carry; all are in data or one named constant, so
Balance can change them.

### D-HEROA-002 · 19/11/2026 — Framework fallbacks behind named constants
**Decision:** where a W3 data shape isn't run yet (wall slam `onWall`, `SummonEffect.onEnd`, `selfEffects`), the data uses the
new field and the hero module carries a fallback hook guarded by a constant (`WALL_SLAM_IN_FRAMEWORK`,
`SUMMON_END_IN_FRAMEWORK`, `SELF_EFFECTS_IN_FRAMEWORK`) that is false today. After the Systems follow-up merges, set it true
(or delete the hook): nothing applies twice.
**Why:** the smoke tests must pass on this branch, and a hook plus the new field would otherwise double the effect after the merge.
### D-ART-001 · 19/11/2026 — One merged mesh per rig part, vertex colours, instanced chicks
**Decision:** each hero is 8 meshes (body, head, two wings, two legs, tail, gun) built once per hero and team from its
BodyPlan, sharing one flat-shaded vertex-colour material; team trim is baked into the vertex colours. Fledglings are
one InstancedMesh per type and team (capacity 256), animated by whole-body matrix only. No numbers from the GDD are
copied into the models: sizes come from `HEROES[id].def.body`.
**Why:** about 8 draw calls per hero and 4 for any number of chicks, no per-frame allocation, and the models follow
the data when hero engineers change a body plan.

### D-UI-002 · 19/11/2026 — Options apply and save on change; swap logic lives in the UI
**Decision:** every Options change calls `AppActions.saveSettings` immediately (no Apply button); rebinding to a key in
use swaps the two actions, implemented in `src/client/ui/bindings.ts`. Capture listens on window in the capture phase and
stops propagation so Esc and the pause key do not reach the app while capturing.
**Why:** immediate feedback with nothing to forget to apply; input has no `rebind()` to reuse.
### D-OBJ-001 · 19/11/2026 — Fledglings march at 5 m/s along the lane, not in a straight line
**Decision:** a fledgling in its lane advances its arc length along the lane polyline at the march speed every tick and
moves sideways (2.5 m/s, assumed) toward its file or round a structure footprint; the step may run up to 1.2× the march
speed while it sidesteps or turns a corner. Off the lane (after a chase) it heads for a point 3 m ahead on the path at
the march speed. Moves go through `ctx.physics.moveCharacter` (the unit ground cache, walls ignored, D-CTRL-002).
**Why:** GDD §7.1's arrival times (~22 s Riverbank, ~29 s side lanes) are along-lane distance ÷ 5 m/s, and waves must
still meet at z = 0 when one side steps round its own Warden at the gate and the other doesn't.

### D-OBJ-002 · 19/11/2026 — Footprints from the anchors; the W3 hold line
**Decision:** fledglings step round every structure anchor within a lane's width (footprint radii in
`src/sim/data/world.ts` `STRUCTURE_RADIUS`, which W4 uses as `StructureInfo.body.radius`; clearance = radius + 0.45 m
unit + 0.3 m). Until structures exist, a fledgling holds 1 m short of the first enemy Warden's footprint on its lane,
queued 1.5 m behind earlier holders in its file; a holder's death frees the queue only from the back.
**Why:** the brief's "stop at the last structure anchor": the Wardens are the lane's last structures, and the first one
reached keeps holders out of the enemy wave's spawn column (the side-lane Wardens straddle the gate).

### D-OBJ-003 · 19/11/2026 — Vision cost and the visibility-status details
**Decision:** heroes' `seenBy` is recomputed every tick, every other entity's every 6 ticks (by id, 0.1 s lag). Eyes are
gathered once per tick into flat arrays; fledgling (20 m) and structure (30 m) eyes are distance checks; a hero eye
(40 m) raycasts LAYERS_SOLID (ignoring the target's own collider) only when no cheaper eye already sees the entity.
Invisible: seen within 8 m of any eye or inside an enemy true-sight holder's radius (30 m from data until the status
carries one); revealed beats invisible (one bit per flock, so "minimap only" can't be expressed yet).
**Why:** hero bits feed fledgling and bot targeting at once (QA's rules suite teleports heroes next to fledglings);
units only need the ARCHITECTURE §11 0.25 s bound, and fledglings' 14 m aggro sits well inside their 20 m sight.

### D-OBJ-004 · 19/11/2026 — Fledgling attack details the GDD leaves open
**Decision:** ranges for rules 1, 2 and 4 are centre to centre; rule 3 and attack reach are to the target's surface.
A target that dies, goes out of sight, turns intangible or leaves 18 m is dropped at once and a new one picked the same
tick; a fledgling past the 18 m path leash picks nothing until it is back in its lane. Rule 2 counts damage to an
allied hero by an enemy hero or by its summon. Slingers fire a combat `projectile` (30 m/s, can hit whichever enemy is in
the way); Scrappers apply `damage` directly; both carry ×1.5 vs structures as a `DamageBonus` on structures. Scrappers
approach a slot on an arc round the target (on their own gate's side, picked by id) and stop as soon as it is in reach.
**Why:** one projectile path for every slinger shot gives VFX something to draw and pods see `via` correctly; the
bonus keeps the structure multiplier in the pipeline where the 35:00 lever (W4) can add to it. Slots stop Scrappers of
one file stacking on a single spot; chasing the slot after reaching the target made pairs circle and lanes pile up
(482 fledglings at 35:00), so a guard test now holds a 10-minute match to three waves alive.

### D-EP-023 · 19/11/2026 — Options menu with key rebinding in Stage 2
**Decision:** Stage 2's gate includes an Options screen (from the main menu and the pause menu) with rebinding for every
action, sensitivity, FOV, graphics quality and volumes, saved through the settings store so they survive a restart.
It moved forward from wave 7 and was built by the UI engineer in wave 3; `e2e/options.spec.ts` proves persistence and
live rebinding.
**Why:** the user's instruction during wave 3.

### D-EP-024 · 19/11/2026 — Pause after wave 3; W4 test-first suites deferred
**Decision:** at the user's request the studio stops after Stage 2. QA's test-first suites for wave 4 (which D-EP-021
had moved into the wave 3 gate) are written at the start of wave 4 instead, before the wave 4 implementers start.
**Why:** the user asked to stop when wave 3 finished; writing wave 4's suites is wave 4 work.

### D-EP-025 · 19/11/2026 — Private GitHub remote and a personal commit identity
**Decision:** supersedes D-EP-014. The project is pushed to the private GitHub repo `AlexNortham/perch`; the EP pushes
`main` after each stage gate, and agents never push. Commits use the repo-local identity
`Alex Northam <alexanderjnortham@gmail.com>`. All 133 earlier commits were rewritten from the machine's global work
address to that identity and `main` was force-pushed (file contents unchanged). Commit hashes quoted in STATUS.md and
DECISIONS.md before this entry refer to the history before the rewrite; the same commits now have new hashes.
**Why:** the user's instructions: keep the project on their personal GitHub as it goes, and keep it separate from
their work identity.

### D-EP-026 · 19/11/2026 — Sixteen items for the M2 shop
**Decision:** ship the twelve GDD tier-one items, Flurry Feathers, Stout Breast, Rising Song and Thunderbird Heart.
The three categories each have a component upgrade. Quick Preen upgrades to a usable active, and Down Padding
can be upgraded twice. Present the four GDD tiers in the shop and offer only implemented items for purchase.
**Why:** sixteen distinct items let players fill all twelve base slots and all four earned flex slots. This slice
also exercises the transaction rules and the stat, trigger, active and cooldown systems on their real player paths.

### D-EP-027 · 19/11/2026 — Preview stability, controls and movement enter the M2 gate
**Decision:** on player feedback, add a sustained browser traversal check, mouse-button melee/parry rebinding,
readable charged melee and reference-based movement to M2. Update the old GDD assumptions about single jumps,
dash-jump cost, sprint, slides and wall movement to match the agreed controls. Keep PERCH's map and original kits.
**Why:** the player experienced intermittent tab closure and could not access expected actions in the released
M1 preview. The linked guide supplies observable movement combinations and stamina costs to check in play.

### D-EP-028 · 19/11/2026 — A repeatable Practice Hub and mouse-driven ability upgrades
**Decision:** add a separate Practice Hub choice on the main menu. Pick a finished bird, damage an enemy target
and heal a wounded ally using normal attacks and abilities. Each new hub session unlocks the four base skills and
provides 32 practice AP. The bound upgrade action opens a cursor-friendly panel in both the hub and a match.
Each skill shows its effect and next tier on hover or focus, and a click spends the displayed AP when affordable.
**Why:** the player asked for an area to practise both roles and a way to read and upgrade abilities with the mouse.
A fresh training budget lets the player compare tiers immediately while the lane match retains earned progression.
### D-DIR-007 · 19/11/2026 — Traversal chains, browser controls and combat cues
**Decision:** adopt the linked reference's movement sequence and costs in GDD §3. PERCH sets its own
dash-jump window (0.10–0.30 s), wall impulse and fatigue curve, down-dash timing and velocity, and slide
and mantle speeds. Keep Shift and WASD, set crouch to C and move item slot 3 to N. Migrate old defaults as
a pair, preserve custom choices and resolve collisions with a browser-safe free key. Bind ordinary and side
mouse buttons with explicit swaps. Show light release, heavy commitment, lunge, hit and recovery, and both
parry outcomes.
**Why:** the new default supports the full traversal chain in a normal Firefox tab. Timing and impact cues let
players learn the controls by watching and listening. Run GDD §3.10, check the stamina and timing thresholds
and exercise mouse press, hold and release for the M2 gate. [Movement reference](https://deadlock.wiki/Movement)

### D-DIR-008 · 19/11/2026 — Hawk and Heron clearance under the Updraft
**Decision:** keep the §6.3 ground anchors and existing gateward 6 m station setbacks (D-LEVEL-003).
Cap tower geometry and poses at 10 m above the lane, leaving 2 m below rider feet. The Hawk statue sits
on an 8 m column. The Heron keeps its stilt legs, frame, stepping pose and bill beam. Keep ground-anchored
combat reach at 22 m for Hawk fire, 30 m for the Heron beam and 7 m for its stomp.
**Why:** the lane retains its tower silhouettes and fight geometry. Verify clearance at normal and boost
speed over both kinds of tower and check the existing range thresholds.

### D-DIR-009 · 19/11/2026 — Practice Hub and ability inspection
**Decision:** Practice Hub begins at the menu, lets the player select an available hero, and offers repeatable
damage and ally healing on labelled targets. Its four base abilities and 32 AP use the usual tier rules.
Tap the inspect action to free the pointer for hover descriptions, focus and click-to-upgrade. Keep the
keyboard upgrade chord and return to aiming on Close or Esc.
**Why:** the player can try any unlocked kit and all tiers, including ally heals, using the same controls
and outcomes as the match. Check the two target paths, the AP panel and a fresh Play session in the M2 gate.
### D-ARCH-017 · 19/11/2026 — The siege, practice and test fixtures use different match configurations
**Decision:** use one matchConfig for Play and the lane router. Enable the three lanes and both bases, one Dawn human, no hostile heroes or neutrals and real progression. At phase-one lethal damage Combat keeps the Patron alive and announces patron.depleted. World starts the gated transition on the same entity. Final phase-two death ends the match. Practice Hub instead creates two real hero targets, gives the human four abilities and 32 practice AP, and discards the sim on exit. The existing test sandbox remains independently configurable.
**Why:** the UI, headless rules and browser evidence can drive the same ordinary commands. The stable Patron id keeps colliders, target selection, HP and bounty lifetime coherent.

### D-ARCH-018 · 19/11/2026 — The app owns overlay input, shared presentation routes and sight
**Decision:** UI intents join the ordinary command queue. Interactive overlays release capture and the sim keeps running. Hero and item definitions reach their consumers through the registry and screen catalogue. Snapshots carry resolved visual geometry, view masks and action poses. The client can supply the last displayed, bounded sight line for human aim. Combat owns the physical muzzle ray and actual pellet endpoints.
**Why:** a player can inspect an ability, trade, ping or shoot while the rules and camera have one reproducible interpretation. Shared app modules remove the renderer/VFX and UI/input import cycles.

### D-ARCH-019 · 19/11/2026 — Safe browser bindings and visible movement/melee states
**Decision:** migrate settings v1 to v2, reserve user-customised codes, then assign available safe defaults for crouch and item 3. New profiles use C and N respectively. Expose fractional stamina, the actual eligible dash-jump window, distinct air/wall jumps, down dash and mantle glide, and charge/light/heavy/parry poses. A rebound upgrade modifier opens inspect on a solo tap; a chord spends once.
**Why:** the former default permitted native browser close-tab shortcuts during sliding. The new view states let HUD, Art, Audio and QA distinguish intent, windup, impact, available stamina and the real timing window. Heavy charge and browser history failures require separate real-input tests.
### D-QA-006 · 19/11/2026 — Test M1 input with a production preview and real history entries

**Decision:** diagnose keyboard liveness with isolated Firefox and Edge content input, and check side-button
navigation using trusted Chromium CDP events with real browser history in both directions. Keep expected-red
fix checks gated until integrated. Use an advancing sim tick and the Sliding flag to verify the post-fix run.

**Why:** content liveness, browser-native history, browser-chrome shortcuts and WebGL loss have separate
observations. A synthetic side-button event can verify the action path. A history check needs trusted input.

### D-QA-007 · 19/11/2026 — Measure the gun centre separately from the displayed pellet fan

**Decision:** test the simulation's fired direction in the open and against real Rapier geometry, then check the
actual VFX mapping for an open ray on a partially obstructed shotgun blast. Cover both shoulders and use
Kingfisher as the single-shot control.

**Why:** the M1 mapper displays only hit rays once a pellet strikes something. A shallow downward Albatross shot
can have a correct centre while all visible rays point towards the ground.

### D-QA-008 · 19/11/2026 — M2 fit checks use ordinary commands and production rule outcomes
**Decision:** Gate baseline-missing siege, economy, shop and Practice reset rules with `PERCH_PENDING=1` until
integration. Use authored anchors, real structure spawns and Combat resolution, ordinary shop buy/sell and AP
commands, and normal shots or support casts. Keep current Practice entry progression and 18 m secure/deny proofs
always enabled.
**Why:** Event and transaction assertions detect regressions in credit, lifetime earnings, upgrades and objective
state. Sandbox placement and amplified damage isolate rule boundaries and keep the siege runs short. A full
player-controlled match at normal damage remains a separate integration gate.

### D-QA-BROWSER-001 · 19/11/2026 — Measure browser movement in simulation ticks
**Decision:** start through Play and an enabled hero card. Verify the selected kit and Dawn's spawn, then compare
metres per simulated second over at least nine ticks before and after Shift. Require a 1.75× gain. Reach the actual
Riverbank station from the Home Roost ramp, mount with E, measure cruise and boost, shoot and dismount with Space.
**Why:** steady walking cannot meet the speed ratio. Sampling ticks keeps slower browser frames from distorting it.
The app's read-only hero hook supplies the measurements.

### D-QA-BROWSER-002 · 19/11/2026 — Bound draw calls in a populated lane and full match
**Decision:** use seed 1, fast-forward 6,000 ticks and a fixed 1920×1080 Hedgerow camera (-95,10,-20 looking at
-95,0,6). Sample twelve frames with map, fledglings and active lane VFX. Baseline peaks were 25 low and 41 medium in
lane and 217 medium in the full match. Ceilings are 32, 48 and 248 with a floor of 25,000 triangles.
**Why:** seven calls in each lane fixture and 31 in the 12-hero fixture allow variation while catching material
regressions. The triangle floor requires a populated frame. Serial performance checks cover timing.

### D-QA-BROWSER-003 · 19/11/2026 — Observe Practice Hub and upgrades through player-visible state
**Decision:** use Playwright keyboard and mouse input and read labelled dummy health, descriptions, HUD points and
tiers, actual shots, and pointer lock. Keep Practice Hub, the upgrade panel, ordinary siege and the twelve-hero
picker behind `PERCH_PENDING=1` until their producers land. In siege, confirm a locked ultimate and passive earnings
while inspecting.
**Why:** player-visible state can prove input and session wiring alongside QA's rule-level assertions.

### D-EP-029 · 19/11/2026 — Claude resumes wave 4 from ChatGPT's branches
**Decision:** ChatGPT (Codex) ran the W3.5 contract round, the Director, production and test-first rounds (all on main
at 1d9e431) and started Movement, Economy and Objectives before stopping. Its uncommitted work was committed as WIP
snapshots on `w4/movement`, `w4/objectives` and `w4/economy`. Claude's EP continues wave 4 with ChatGPT's briefs
(`docs/briefs/W4-*.md`): Movement, Economy and Objectives resume from those branches; UI, Consumers, Technical
Artist, Hero A (A2) and Hero B (B1) start fresh from main; Audio starts when a slot frees; the Lint pass runs after the
merge because it touches every owner's files. Models follow D-EP-019. ChatGPT's worktrees under `~\.codex\` are left
untouched.
**Why:** the user asked Claude to pick development back up from ChatGPT; resuming its branches keeps its work.

### D-EP-030 · 19/11/2026 — Ctrl to crouch/slide through fullscreen keyboard lock
**Decision:** in browsers with the Keyboard Lock API (Chrome, Edge), entering play also enters fullscreen and locks the
keyboard, so Ctrl+W and similar browser shortcuts reach the game. Ctrl is the default crouch/slide key there again; C
stays the default where keyboard lock is unavailable (Firefox). Esc pauses; holding Esc exits fullscreen (browser rule).
Options notes which reserved combinations only work in fullscreen in Chrome/Edge. This partly supersedes D-ARCH-019's
move of crouch to C. The settings migration change in `src/client/app/settings.ts` lands in the W4 integration round.
**Why:** the user wants to hold W and press Ctrl to slide without the tab closing. A normal tab can never block Ctrl+W;
a fullscreen page in Chromium can.
### D-ECON-003 · 19/11/2026 — Pay earned Seeds and Molts together
**Decision:** round each hero's share at payment and credit both wallet and lifetime earnings. For every crossed
threshold, apply that hero's growth table and emit one level event. Combat heals the HP gain and Abilities grants
the event's AP and ultimate unlock. Use the two flocks' pre-payment worth to calculate a hero bounty.
**Why:** buying and selling must preserve earned levels. A single bounty can cross several thresholds.

### D-ECON-004 · 19/11/2026 — Track refunds by shop visit and preserve active cooldowns on sale
**Decision:** the inventory records the current allied shop anchor. Each purchase records an inclusive last tick for
its full refund. Clearing that tick on a change of anchor or death ends the visit. A sale preserves the active's
current cooldown, including explicit refunds from ability effects, for repurchase in the same match.
**Why:** the UI can display the same refund the simulation validates. Buying back Flurry Feathers should respect its
30 s cooldown even when its price is fully refunded.
### D-OBJ-005 · 19/11/2026 — Siege attacks, collision and base movement
**Decision:** spawn all 30 anchor cylinders in structure matches. Hawk and Heron tops are 10 m, 2 m below the
12 m rider. Attack ranges use feet-to-base distance. Homing bolts commit to a target at launch and resolve at
the announced arrival tick. Heron stomp and Patron Rain recheck the marked area at impact. Wardens defend the
gates. Invulnerability gates govern incoming damage. Place the phase-two heart on the
forward surface of the 8 m Patron body, 6 m above its base. Past its lane's enemy gate a wave pursues open
base targets even outside normal lane aggro range.
**Why:** permits a normal wave to walk from the gate to both Shrines and the Patron, preserves ordinary attack
credit and gives presentation a single timed attack event for warnings and impacts.

### D-OBJ-006 · 19/11/2026 — Individual stat blocks ahead of synchronized wave spawns
**Decision:** prepare one private stat block per tick within a 36-tick lead before its scheduled wave,
according to the wave's exact tick and composition. All entities and their spawn events still enter the match
together. Rescheduling falls back to fresh blocks. Each wave shares its immutable attack definitions.
**Why:** the CPU profile showed repeated construction of empty-modifier stat blocks during a single wave
tick. Spreading the calls preserves the stat service as the writer and keeps spawned units independently mutable.

### D-OBJ-007 · 19/11/2026 — Separate observer sight and map revelation
**Decision:** invisible and revealed entities keep their map icon beyond normal detection range. World sight
checks each eye's proximity, active true sight and resolved Fog Bank membership. An ordinary observer inside
the same bank can see its occupants. The fallback for a legacy true-sight effect with no radius is 30 m.
**Why:** abilities, targeting and actor drawing read world sight. Map views can disclose a revealed opponent
without making it available as a unit target.

### D-OBJ-008 · 19/11/2026 — The 35:00 structure lever adds in step 4
**Decision:** from 35:00 a fledgling attack carries two target-kind bonuses on structures, ×1.5 and +25%, which
damage step 4 adds (×1.75 in all) instead of multiplying them (×1.875). Brood Ward weakens to ×0.6 at the same time.
**Why:** GDD §5.2 step 4 makes conditional target-kind bonuses additive within the step, and D-OBJ-004 kept the ×1.5
as a pipeline bonus so the lever could add to it.
### D-RENDER-009 · 19/11/2026 — W4 consumers: traces, ghosts, fade and cues come from the contract
**Decision:** hitscan tracers draw from `weapon.traces` (every pellet end, misses included, from the real muzzle); the
impact scan stays only as a fallback when a shot has no traces event. Enemies render only when `canSee` for the local
flock; allied invisible heroes draw at 0.35 opacity; the local hero's materials fade over the last metre before the
camera (per-mesh clones, restored at full opacity). Areas draw from `AreaInfo.dimensions`. `meleePose` and the
parry/whiff/structure events have their own cues; `Vfx.reset` clears transients, pods, tethers and flashes. Render
host, palette and drawn now live in `app/`; the old render/vfx modules re-export them.
**Why:** one source of truth per fact, as INTERFACES §12 and the W4 follow-ups require.

### D-ABIL-010 · 19/11/2026 — W4 consumers: abilities use heroAimRay and publish area geometry
**Decision:** unit/point/direction targeting uses `core/aim.heroAimRay`; lasting areas store resolved
`dimensions` and `concealsAlliesOutside`; summons honour `extraCount` and `preferHeroes` (default true); moving
areas stop carrying a target after `move.maxCarry` metres and pass `move.onWall` to the carry displacement.
**Why:** W4-contract-followups, Abilities and Rendering sections.

### D-AUDIO-001 · 19/11/2026 — Audio is proved by measured samples in a real browser
**Decision:** `src/client/audio/audio.test.ts` bundles the module and renders it in Edge through an OfflineAudioContext
(plus one live AudioContext for the gesture check), asserting on measured RMS and signatures. `createAudio` takes an
optional `{ ctx, lookahead }` seam; the app still calls `createAudio(settings)`.
**Why:** Node has no WebAudio, and a fake graph only proves events arrived. Measured samples distinguish sound that is
generated and routed from mere event delivery.

### D-AUDIO-002 · 19/11/2026 — Context is created on the first gesture; positional voices are one-shots
**Decision:** no AudioContext exists until `resume()`; events before it are ignored. Positional sounds fix their panner
position at emission, voices over 60 m are not created, and the slide/updraft loops are one-shots for now.
**Why:** it satisfies browser autoplay rules without queueing stale sounds, keeps the 48-voice budget simple, and
avoids per-frame panner updates until the loop sounds need them.
### D-HEROA-003 · 19/11/2026 — A2 kits use contract fields now and hooks only for what data cannot say
**Decision:** Hornbill, Flamingo, Penguin and Puffin put every number in data (named values for tier changes, a base
number a tier switches on starts at 0) and use the W3.5 fields (weaponMod gunDamage, reloadFraction, pierce, onlyVsStatus;
extraCount, preferHeroes, move maxCarry and onWall, concealsAlliesOutside) even where the owning system has not landed.
Hooks cover hero-only slows, fraction-of-max-HP heals, placing an effect at the caster's feet (a direction cast's point
is the aim point), per-touch hits (Emperor's March) and Toboggan's Space hop. No fallback duplicates a framework
feature, so nothing double-fires when the owners land (D-HEROA-002).
**Why:** duplicating framework behaviour in hooks caused the W3 double bursts; asserting only what runs today and gating
the rest behind PERCH_PENDING keeps the suite honest.
### D-HEROB-001 · 19/11/2026 — Tiers switch effects on with empty areas, not zero durations
**Decision:** `applyStatus` with a duration of 0 still lasts one tick, so a tier that adds a stun, slow, heal reduction,
damage amp or burst uses a parallel area whose radius is 0 until the tier (Snake Stamp `stunR`, Mob `healR`, Scatter and
Black Sun `burstR`, Night Eyes `ampRadius`, Moonlit Mark `rangeAll`). Tiers are bought in order, so a later tier may add
a value that equals an earlier tier's total (Black Sun T3 `burstR` 13 = 10 + T1's 3).
**Why:** `AbilityUpgrade` only adds, and a one-tick status would show on every cast.

### D-HEROB-002 · 19/11/2026 — Refreshing amps are one instance; Footwork stacks share a timer
**Decision:** statuses a zone refreshes every tick (Black Sun's Song amp, Night Eyes' damage amp) use stacking 'max' so
refreshes don't add up. Footwork is one `stack` status (3, 5 s) whose timer restarts on each stack rather than per stack.
**Why:** the shared `DAMAGE_AMP` is independent and overlapping refreshes doubled it; per-stack timers need a new status kind.

### D-HEROB-003 · 19/11/2026 — Hooks that move or end things use the ordinary effects
**Decision:** Viper Dance keeps the Secretarybird on its target by applying `teleport behindTarget` every tick; Silent Wing
ends by applying a one-tick `movementMode`; Gulp attaches through `attach`. The only direct write is Pelican moving a
swallowed fledgling to its feet before the lethal damage, so the economy pod spawns there.
**Why:** keeps Physics the mover and gives credit and last hits through the real pipeline.
### D-ART-002 - 19/11/2026 - Structures are one swapped-geometry mesh; shared instanced Brood Ward dome
Each structure is a single mesh whose geometry is swapped between prebuilt variants (eye glow, Heron leg pose) instead of
separate glow and leg meshes, and towers do not cast shadows. A structure stays at one draw call, so the lane scenes stay
under QA's ceilings (24 and 41 against 32 and 48). The dome is one InstancedMesh for all wards.
### D-UI-003 · 19/11/2026 — Panels render once and update cells; one description element per fact
**Decision:** the upgrade dialog and Hoard build their DOM once per hero or catalogue and only write changed text. Each
ability description and tier effect exists in exactly one element, shown by `:hover`/`:focus-within` CSS, so keyboard and
pointer both reveal it and QA locators resolve one node. Panels never mutate the view; they call `actions.submit`.
**Why:** change-gated writes keep frames cheap (D-UI-001); one node per text avoids strict-locator clashes.

### D-UI-004 · 19/11/2026 — Options capture drains the rest of a mouse press
**Decision:** after a mouse capture the window swallows mouseup, auxclick, pointerup, click and contextmenu until mouseup
(1 s cap). pointerdown is never swallowed, because cancelling it suppresses mousedown. Reserved browser chords (Ctrl/Meta
with W, T, N, Q, R, Tab) get a note matched to `navigator.keyboard.lock`, and are never blocked (D-EP-030).
**Why:** side buttons navigate history on release and the trailing click re-armed capture.
### D-CTRL-008 · 19/11/2026 — Traversal details the reference and the director leave open
**Decision:** the dash-jump window counts from the tick a ground dash starts (ticks 6–18 at 60 Hz) and
`Motor.dashJumpReady` is true only inside it while grounded or in coyote time with a pip to pay. A wall counts when
its normal is within 0.25 of horizontal; the push replaces the into-wall component with 6 m/s outward and keeps the
along-wall part. Down-dash needs two fresh crouch presses in one airtime (Input queues up to two per sample). Mantles
need Jump held (walking into a ledge never mantles) and exit in a slide when crouch is held and slide speed is met
(`mantleGlide`). Sprint returns 5 s after aim is released or combat ends. Jump ends a toboggan with a 1.2 m hop that
keeps its speed. A rider who jumps or drops off a line can air-mount that line again only after being out of its
1.5 m reach or landing.
**Why:** each needed one deterministic reading. The last fixes a jump-off that fell back through the line's reach
just after the 0.5 s remount delay and remounted. The Hedgerow run (GDD §3.10) is a test on the real map.

### D-CAM-003 · 19/11/2026 — Fullscreen keyboard lock for Ctrl crouch (D-EP-030)
**Decision:** where `navigator.keyboard.lock` exists, the play gesture that requests pointer lock also puts the
document element in fullscreen (so the HUD overlay comes too) and locks every key. Pause, panels and menus release the
lock and keep fullscreen, so Resume needs no new fullscreen and browser keys work in menus. Leaving the match calls
`Input.exitFullscreen()`. `defaultBindings()` gives Left Ctrl crouch only where the lock exists. A free C still
crouches while crouch sits on a Ctrl key, covering a refused fullscreen. Firefox keeps today's windowed C.
**Why:** a normal tab can't stop Ctrl+W. Chromium delivers locked keys to a fullscreen page, and one Esc still pauses.

### D-COMBAT-009 · 19/11/2026 — A trigger pull carries its own shot record
**Decision:** each trigger pull snapshots damage, falloff, active weapon mods, Close Talons and the flat beak bonus.
Travelling rounds keep that record. Close Talons uses muzzle-to-hit distance ≤ 15 m, and the flat beak bonus applies
to the first beak-shot pellet of the pull only. Guns and melee test cover against `Layer.World`, so analytic structure
bodies and hearts stay selectable. `weapon.traces` lists every hitscan pellet end, hits and misses. Phase-one Patron
damage floors at 1 HP once and emits `patron.depleted`. A practice dummy resets 4 s after its last change.
**Why:** later item changes or a reload can't alter rounds in flight, and Rendering draws the real pellet fan.

### D-EP-031 · 19/11/2026 — A generated game wiki, kept current at every gate
**Decision:** add a Docs & Wiki role (#21) that owns `tools/wiki/**`, the committed site in `wiki/**` and
`tests/wiki/**`. The wiki is generated from the game's own data (heroes, abilities, items, numbers, map) plus the GDD
for planned content and PLAYABLE.md for patch notes. Every stage gate now includes "wiki regenerated and reviewed",
and a coverage test fails if a feature in the data has no wiki entry.
**Why:** the user asked for a full HTML game wiki that is updated whenever features are added. Generating it from the
data is the only way it can't drift.
### D-ABIL-011 · 19/11/2026 — A moving area's carry is one launch per entity (W4 integration, for Abilities)
**Decision:** a moving area with `move.carry` launches each entity once, on the first tick it is inside: a `displace`
'along' of `move.maxCarry` metres, or the area's travel left if that is shorter (no maxCarry means the travel left).
This replaces D-ABIL-010's per-tick push of speed × tick. A 12 m 'along' arc at g = 25 flies at 20.3 m/s, so Rogue
Wave's target rides just inside the 20 m/s wave front and lands 12 m on.
**Why:** physics adds each push to the hero's velocity, so 36 pushes of 0.33 m stacked to about 27 m and threw the hero
out ahead of the wave, which then re-entered it and repeated onEnter's 160 Song. Units, whose pushes replace their
velocity, barely moved. One launch meets GDD §9.12's "carried with it (up to 12 m)" for both.

### D-ABIL-012 · 19/11/2026 — Rooted does not block a cast that cleanses the root (W4 integration, for Abilities)
**Decision:** a movement cast is still refused while rooted or grounded, except that rooted does not refuse one whose
own effects or selfEffects cleanse the root status (`ROOT.id`, or `'negative'`). Kit resolution derives `unroots` from
the data, so no AbilityDef flag is needed. Grounded still blocks.
**Why:** GDD §9.8 Scatter "removes slows and roots on cast". ROOT is the only status that carries `rooted`, and the
cleanse lands before the dash in the same cast. Contracts are frozen, so the rule comes from the effects.

### D-CTRL-009 · 19/11/2026 — A glide ends itself on landing or Jump (W4 integration, for Physics)
**Decision:** the glide movement mode ends, running its onEnd, when a pressed Jump arrives (no hop: the hero falls
from there) or on the tick the hero lands after being airborne. A glide that starts grounded runs until it lands or
expires. Owl's hook and its one-tick replacement mode are gone.
**Why:** GDD §9.5 Silent Wing "ends on landing or pressing Space", and Thermal's glide is "as Silent Wing's glide", so
the rule belongs to the mode, not one hero (Hero B's W4 interface request 2).

### D-WIKI-001 · 19/11/2026 — Own generator, own Markdown renderer, no new dependency
**Decision:** `tools/wiki/` is a plain TypeScript generator run by `npm run wiki` (tsx). Hand-written prose lives in
`tools/wiki/pages/*.md` with `{{block}}` lines that the generator fills from game data, and `[[page|text]]` links
checked at build. A 60-line Markdown renderer covers headings, lists, tables and inline styles. No package was added.
**Why:** the pages are mostly tables and cards generated from data; a full Markdown library would add a dependency for
a handful of prose paragraphs.

### D-WIKI-002 · 19/11/2026 — Built facts from data, planned facts from the GDD, stages from STATUS.md
**Decision:** built heroes, abilities, items, statuses, structures, economy, movement and combat numbers are read from
`src/sim/data/*`, the hero registry (`implemented`), `loadMap('main')` and `mapSvg`. Heroes and items not built yet are
read from GDD section 9 and 10 tables and marked **Coming in Stage N**; N comes from the milestone headings and batch
lists in STATUS.md (Stage = M + 1). Patch notes come from PLAYABLE.md; the current stage gets a section built from data
until its own notes are written at the gate. Lines naming the reference game are dropped when the GDD is quoted, and
a test fails if such a name reaches a page (D-EP-002).
**Why:** nothing is copied by hand, so a balance change or a newly implemented hero changes the wiki.

### D-WIKI-003 · 19/11/2026 — Hash-named screenshots, captured by Playwright from the game itself
**Decision:** every screenshot has a file name `img/<kind>-<name>-<hash>.jpg` where the hash covers the capture job,
the data it shows (hero body plan, ability definition, structure numbers) and the source of the code that draws it
(models, VFX, UI, map). `npm run wiki` captures only files that do not exist yet and deletes unreferenced ones;
`npm run wiki -- --images` forces a full re-capture. Captures use the dev server and the installed Edge: model
pictures use `modelLineup`, `modelYaw`, `modelState`, `modelStructure`, `modelWave` and `renderCam`; ability pictures
cast the ability for real in the practice scene with the bound key; UI pictures press the real shop, upgrade,
scoreboard and big-map keys. A failed capture copies the hero's portrait to the ability's file name and is reported.
Item icons and "coming soon" silhouettes are generated SVG; the map is `mapSvg` output.
**Why:** regenerating must not churn git, and a changed model, ability or UI must produce a new picture.

### D-WIKI-004 · 19/11/2026 — The coverage test warns about stale screenshots instead of failing
**Decision:** `tests/wiki/coverage.test.ts` fails for a missing hero, implemented ability, catalogue item, status,
structure type or unit type, for broken links or anchors, missing alt text, external URLs and reference-game names. A
screenshot whose hash moved because another role changed a model or an ability only produces a warning.
**Why:** a merge by another role must not turn the gate red for something only `npm run wiki` (a browser run) can fix.
The EP regenerates the wiki at each gate.

### D-EP-032 · 19/11/2026 — main is the stable release line; the studio carries on stage after stage
**Decision:** `main`, local and on GitHub, receives only completed, gated stages; each push is a stable release for
the user to test. Work in progress stays on integration and agent branches and is never pushed. From the Stage 3
sign-off onwards, integration merges happen in a separate worktree, so the main checkout stays on `main` and
`npm start` there always runs the latest stable stage. After each gate the EP starts the next stage without waiting.
**Why:** the user's instruction: carry on with the following stages, but only push to main when a stage is complete,
so they can test stable releases.

### D-EP-033 · 19/11/2026 — A detailed map with enterable buildings, jungle and boxes in Stage 4
**Decision:** Stage 4 adds a map-detail push.
- Before wave 5, the Game Director designs building interiors and what players do inside them (breakable Nests,
  Thicket camps, interior shops, rooftop and balcony routes, and the other in-building interactables the reference
  game has), plus the jungle. The Director uses deadlock.wiki (https://deadlock.wiki/) as the reference for how those
  features work.
- In wave 5 the Level Designer rebuilds Old Mossmarket in far more detail: enterable buildings with doors, stairs,
  upper floors, windows and roof access, more street and jungle detail, and nav through interiors.
- Objectives fills the interiors and the jungle with activities. The Technical Artist and Rendering keep it within
  the FPS and draw-call budgets.
- The Stage 4 gate gains "Detailed map: enterable buildings with interiors and things to do in them, a jungle with
  Thicket camps, and breakable Nests (boxes) throughout".
- The reference is for mechanics only (D-EP-002): layouts, names, art and all wording stay PERCH originals, and
  nothing is copied from the wiki into the game or into PERCH's own wiki.
**Why:** the user's instruction: make the map more detailed, make buildings enterable with things to do in them,
include the jungle and boxes, and use the reference game's wiki for building features.

### D-EP-034 · 19/11/2026 — 64 items by the end of Stage 4
**Decision:** the item target rises from 48 to 64. Stage 4 ships all 48 GDD items (16 are in the Stage 3 shop) plus 16
new items, designed by the Game Director in the W4.5 pass. Mechanics may draw on the reference game's item design;
names, effects and wording stay original (D-EP-002). The new items fill gaps across Talon, Plumage and Song and all
four tiers, bringing the actives to about 14. Wave 5 splits the item work across two Economy & Items engineers by
category. The Stage 4 gate reads "All 24 heroes and 64 items".
**Why:** the user's instruction: 16 items isn't enough; 48 in total if not 64.

### D-EP-035 · 19/11/2026 — Animation quality bar: guns are held, nothing floats
**Decision:** every playable bird holds its weapon through explicit grip sockets on the rig, in every animation state.
Feet are planted when grounded, and no part is ever detached from the rig. Automated attachment tests
(`tests/anim/**`) enforce it. Every stage gate now includes a pose-sheet review (every playable bird in every
animation state) by QA and the EP. The Stage 3 fix is done by the Technical Artist on Opus, a tier up from the Sonnet
work that missed it (D-EP-019 escalation).
**Why:** the user saw guns floating beside the birds instead of being held, and asked that nothing like it happens
again.

### D-EP-036 · 19/11/2026 — Learned item scores, recommended builds and varied bot shopping
**Decision:**
- **Bot shopping.** Bots don't follow fixed build lists. Each hero has a learned item score: a base value, plus
  synergy with the items already owned (including upgrade chains), plus a game-phase factor. Bots sample purchases
  from those scores. Difficulty sets the temperature: hard bots stay near the best options, easy bots explore more.
  The sampling uses a seeded RNG stream, so replays stay deterministic. The Bot AI engineer implements the policy in
  wave 5.
- **Build Lab.** The Balance & Data role is pulled forward from M4 into wave 6 to run it. It plays at least 1,000
  headless bot matches at full sim speed across the 16 cores, in rounds of about 200. The first round explores with
  varied, sensible builds. Each later round fits the scores to outcomes (wins, damage, kills, objectives, Seed
  efficiency, weighted by purchase time), then samples from the updated scores with decreasing exploration.
- **Outputs.** The scores become sim data. Each hero's recommended build (early, mid and late core plus situational
  picks) appears in the Magpie's Hoard and on its wiki page. The method and results go in `docs/BALANCE.md`.
- **Gate.** The Stage 4 gate checks 1,000+ matches, a build for every hero, and build diversity with synergy above a
  random baseline. The scores are re-learned in Stage 5 after balance changes.
**Why:** the user wants every character to have a recommended build learned from at least 1,000 fast mock games, while
bots still buy different but synergistic items every game.

### D-EP-037 · 19/11/2026 — Build Lab runs until convergence; 1,000 matches is the minimum
**Decision:** refines D-EP-036. The Build Lab runs at least 1,000 matches and then keeps adding rounds until all three
of these hold:
- each hero's recommended early, mid and late cores barely change between two consecutive rounds;
- the confidence intervals on each hero's top item scores are narrow enough that their ranking can't plausibly flip;
- in held-out matches, bots using the newest scores beat both last round's scores and random buying by a
  statistically significant margin.
`docs/BALANCE.md` records the match count, the convergence numbers and why it stopped.
**Why:** the user said 1,000 is a minimum and to run more if needed.
### D-QA-009 · 19/11/2026 — Tables of numbers are data: lint exempts `src/client/**/data/**` and testkits
**Decision:** `@typescript-eslint/no-magic-numbers` ignores `src/client/**/data/**` (mirroring D-BUILD-009's map-data
exemption) and `**/testkit.ts`, `**/*.testkit.ts`. Sound recipes and music patterns live in `src/client/audio/data/`;
logic stays under the rule. Ability fixtures shared with the perf test are `fixtures.testkit.ts`.
**Why:** A recipe such as a gun's filter frequencies is authored tuning, like map coordinates, and naming each number
would hide it. The exemption is narrow and path-based; no rule is disabled globally.
### D-ART-003 · 19/11/2026 — One skinned mesh per bird; the gun leads and the wings follow
**Decision:** each bird is one SkinnedMesh with rigid weights over 16 bones (body, head, tail, halo, two-segment wings
ending in a hand, two-segment legs with a foot, gun and fore-end). This replaces D-ART-001's eight meshes per hero.
Every frame the rig places the gun first. While aiming, moving, jumping or falling, it sits at the sim's
`muzzlePoint`, aimed with the look pitch. Recoil, reload, melee and casts move it about its main grip. Two-bone IK then
solves both wings onto the gun's grip sockets and the legs onto the ground. Only free-wing casts release the support
wing; the gun is never slung or detached. `tests/anim/attachment.test.ts` and the pose sheets
(`npx tsx tests/anim/posesheets.ts`) hold the rig to D-EP-035.
**Why:** joints bend without extra draw calls (a hero is one draw call per pass instead of eight). The hands are on
the grips by construction, and tracers start at the gun the bird holds.
### D-QA-010 · 19/11/2026 — The audio browser suite runs alone, after the parallel e2e
**Decision:** `playwright.config.ts` has two projects. `app` runs every e2e file in parallel except `audio.spec.ts`;
`serial` runs `audio.spec.ts` with one worker and depends on `app`, so it starts only when the parallel suites have
finished. The 30 s test timeout is unchanged. `npx playwright test e2e/audio.spec.ts --no-deps` runs it alone.
**Why:** the offline `OfflineAudioContext` renders stalled past 30 s under the full parallel run in `check.sh` (3
failures in 4 runs at the W4 gate, a different test each time) and never alone. Running them on a quiet machine
removes the cause; a longer timeout or a retry would only hide it.
### D-ARCH-020 · 19/11/2026 — Browser victory replay and a read-only `window.__perch.state`
**Decision:** `?scene=replay&seed=N` starts the ordinary Play match (`matchConfig`, Owl, Dawn, no bots) with the
siege-proof agent (`src/sim/ai/siege-proof.testkit.ts`, shared with `tests/siege-proof.test.ts`) writing the local
hero's command each tick instead of input. The commands go through the app's normal step loop, events reach VFX,
UI and audio as usual, and the end screen comes from the usual `sim.isOver` check. The loop fast-forwards by
stepping for up to 45 ms of wall time per frame; `t` fast-forwards with the agent driving too. Input stays disabled
in a replay and the camera follows the agent's look. Like the headless proof, the agent reads `sim.ctx` to decide
(the `Sim.ctx` contract allows tests and tools) and never writes it; no other client path touches the context.
`window.__perch.state` is a fresh copy per read: screen, tick, seconds, over, winner, every structure's id, team,
type, lane, phase and health, and `hash` (`sim.hash()`, computed only when read). `e2e/result.spec.ts` runs in the
serial Playwright project (D-QA-010) because the fast-forward uses a full core.
**Why:** QA's W4 gate had no browser evidence of the result screen, and a real-input siege takes about 20 minutes.
Seed 1 reaches Victory at tick 69,973 (19:26) in about 8 s, the same tick as the headless proof. The browser hash
equals the same commands run on the bare sim in the page, so the app adds nothing to the sim; it differs from
Node's hash from tick 3 onward (see the W4 gate-fix STATUS entry).
### D-UI-005 · 19/11/2026 — Concede on the pause menu confirms with a second click
**Decision:** the pause menu has Concede between Options and Quit to menu (GDD §12.10). Before
`CONCEDE_AFTER_SECONDS` (15:00) it is disabled and the line under it gives the reason and the current match time.
From 15:00 the first click turns it into "Confirm concede" and the second calls `actions.concede()`; the sim ends
the match and the ordinary end screen shows Defeat. Disabled buttons keep their background and dim their text and
border.
**Why:** GDD asks for a confirm; a second click on the same button confirms without a modal or a native dialog,
which would fight pointer lock and fullscreen.
### D-ARCH-021 · 19/11/2026 — The sim's transcendental maths is its own (dmath); Node and Edge hash every tick alike
**Decision:** the sim never calls `Math.sin`, `cos`, `tan`, `atan2`, `asin`, `acos`, `hypot` (or any other
implementation-approximated function, or `**` beyond `x ** 2`). It calls `src/sim/core/dmath.ts`: Sun's fdlibm 5.3
and V8's `Math.hypot` builtin, ported to plain `+ − × ÷` and `Math.sqrt`. In Node 22 they equal `Math` bit for bit
(checked on millions of inputs per function), so every saved hash stays valid: the siege proof still ends on tick
69,973 with `d662ba91ea093bbd`, now in Edge too. All 168 call sites in `src/sim` were switched in one mechanical
commit across the owners' files (the brief's "fix it at its owner"; no logic changed). `dmath.test.ts` fails on any
new banned call under `src/sim`. `e2e/determinism.spec.ts` (with `e2e/hash-trace.ts`, imported by both sides) runs
the siege script and a seed-1 12-bot match in the Playwright runner and in the app's page, and compares the hash
after every tick for the first 30 s and 10 s, then every 10 s and 5 s to 2 minutes and 1 minute. Pointing dmath back
at `Math` makes it fail at tick 3 (siege) and by tick 1,800 (bots).
**Why:** the W4 replay split at tick 3. ECMAScript leaves these functions to the engine, and V8 has changed them:
Edge 156 differs from Node 22 in the last bit on 3–18 % of inputs for every one of them (sqrt and `x ** 2` agree).
Porting the same algorithm Node uses keeps old hashes and costs about 2× per call (≈ 25 ns), far inside the tick
budget. Rapier is the same WASM on both sides and matched tick for tick, so the deterministic Rapier build
(D-ARCH-007's fallback) is not needed. Large arguments (|x| > 2^19·π/2) skip Payne–Hanek reduction: still
deterministic, less accurate, and the sim never gets there (marked `ponytail:` in dmath).

### D-EP-038 · 19/11/2026 — Hold to upgrade on the HUD ability bar
**Decision:** supersedes the tap-to-open Ability Upgrades panel from D-EP-028 and D-ARCH-019.
- **Holding** the upgrade binding (Left Alt by default) enters upgrade mode. Aiming pauses and a cursor appears
  over the HUD.
- While it is held, clicking an ability icon on the existing HUD bar, or pressing that ability's key (1–4), unlocks
  or upgrades it when affordable.
- Hovering an icon shows its description, the next tier's effect, the AP cost and unspent AP, or why it is locked or
  maxed.
- Releasing the key resumes aiming immediately.
- There is **no separate menu**. Holding the key frees the mouse: the real cursor where the browser allows an instant
  re-lock, otherwise a game-drawn cursor with pointer lock kept. Releasing the key locks the mouse back into aiming
  immediately, with no extra click. The engineer proves which route each of Edge, Chrome and Firefox gets.
- The accessible names QA relies on carry over to the HUD icons (`Upgrade <ability>` with the unavailable reason).
- The Practice Hub keeps its 32 AP and uses the same mechanism.
- Ships with Stage 4 (UI/HUD and Camera & Input in wave 5) and is a Stage 4 gate item.
**Why:** the user's instructions: the upgrade menu should be a hold that frees the mouse to click the existing ability
icons, or press the ability button, to unlock and upgrade; releasing it locks the mouse again; it is not a separate menu.

### D-EP-039 · 19/11/2026 — No Interact key
**Decision:** the Interact binding (E) is removed. Updrafts are mounted by holding Jump near the cable (anywhere along
it, within a reach the Director sets), the Golden Egg is picked up by melee, Egg delivery is automatic in the delivery
zone, the Phoenix Ember stays a heavy-melee claim, and climbs and interior interactables use movement, jump, melee or
shooting. The Director writes the exact rules (including how to leave an Updraft) into the GDD in W4.5, the Architect
retires the command bit and migrates saved bindings, and Input, Physics, Objectives, UI and the wiki implement it in
wave 5. It is a Stage 4 gate item; the Stage 3 release keeps E until then.
**Why:** the user's instruction: there should be no interact key; the Egg is picked up by melee, and getting on a
zipline is triggered by holding Jump near it.

### D-EP-040 · 19/11/2026 — Swap bird in the Practice Hub
**Decision:** the Practice Hub gets a Swap bird option, in its pause menu and as an on-screen button, that opens the
same 24-card picker without returning to the main menu. Choosing a playable bird respawns the player as that bird at
their current spot, with a fresh 32 practice AP and the dummies reset. UI/HUD and the app shell implement it in wave
5, and it is a Stage 4 gate item.
**Why:** the user's instruction: the practice range should have a swap character option.

### D-EP-041 · 19/11/2026 — The scoreboard is an always-on top bar, with no keybind
**Decision:** the Tab scoreboard and its binding are removed. The HUD's top bar becomes an always-visible scoreboard,
following the user's reference layout (a screenshot of the reference game's HUD, described here; nothing from it is
copied):
- **Centre:** the match timer, flanked by each flock's total Seeds (Dawn amber on the left, Dusk violet-blue on the
  right).
- **Portraits:** six per side, own flock on the left and the enemy flock on the right. Each is a circular portrait of
  the bird rendered from its own in-game model, framed in team colour, with a slim vertical health bar beside it and
  its Seeds total beneath.
- **Dead and unseen birds:** a dead bird's portrait darkens with a red respawn countdown over it; enemies that the
  local flock can't currently see are dimmed (vision rules).
- **Kill feed:** on the left (killer → victim, with small portraits), with callouts such as "First Blood" and kill
  streaks.
- **Objective status:** Patron health and phase, and tower state, move to a compact strip under the portraits and
  onto the minimap.
- **Ownership:** UI/HUD builds it; Rendering renders the portraits from the models at match start (so the offline
  single-file build works); Input and Options drop the Tab binding; the wiki updates automatically. A Stage 4 gate
  item.
**Why:** the user's instruction: the scoreboard should be at the top like the reference image, with no keybind to show
it.

### D-EP-042 · 19/11/2026 — A production-quality art and VFX gate in Stage 5
**Decision:** Stage 5 gets an explicit visual-quality bar, keeping the brief's code-built, no-external-assets rule.
- **W6.5:** the Game Director and Technical Artist write a one-page style guide (shape language, colour, edge and
  lighting treatment, eye, beak, feather and gun detail rules, effect readability).
- **Models (W7, two Technical Artists):** a production-quality pass on all 24 birds, both Patrons, every structure,
  fledglings and props. That means better-sculpted silhouettes (lathed and extruded forms rather than stacked
  primitives), proper eyes, beaks and feather detail, distinct readable guns, a cast pose per ability, and hit and
  death reactions.
- **VFX (W7, two Rendering & VFX engineers):** a production-quality pass on all 96 abilities, the guns and impacts,
  with particles, trails, glows and team-coloured impacts that read at a glance in a 6v6 fight.
- **Gate:** every model and effect needs a before/after image set and an in-game clip scored against the style guide,
  signed off by both QA and the Game Director, within the 60 FPS budget.
- **Scope note:** this targets a polished, stylised look. Matching the reference game's hand-sculpted, textured
  fidelity would need external or generated assets, which the brief rules out; that needs the user's say-so.
**Why:** the user confirmed that models and abilities must look production-ready and professional, which no stage
gated before.

### D-EP-043 · 19/11/2026 — Ability-level balancing with reworks, at whatever simulation scale it takes
**Decision:** Stage 5 balancing assesses every ability, not just heroes and items.
- **Telemetry:** per-ability use rate, hit rate, damage, healing and crowd control contributed, kill and assist
  participation, and the win-rate effect of early upgrades. The Architect adds the telemetry fields if they are
  missing.
- **Ablation:** paired runs with one ability disabled or replaced by a neutral stand-in, in full matches and in short
  focused scenarios (lane fight, team fight, siege) for speed.
- **Outliers in both directions:** dominant abilities (large win-rate swings, always maxed first) and near-useless
  ones (rarely used, tiny effect, no difference when removed).
- **Fixes:** number changes for small outliers. Mechanical reworks for abilities that are useless or oppressive by
  design: designed by the Game Director to the same intent, implemented by the hero engineers, then re-validated.
- **Bot competence:** hard-difficulty bots do the assessment. A "useless" result is checked against whether bots use
  the ability competently before it is reworked.
- **Scale:** no fixed count. Matches and scenarios run until the estimates are statistically solid and every rework is
  re-validated; 10× or 100× the baseline if needed. Method, numbers and every change go in `docs/BALANCE.md` and the
  wiki patch notes.
**Why:** the user's instruction: assess abilities carefully in the simulated games, rework those that are too good or
fairly useless, and use as many simulations as needed.
### D-DIR-010 · 19/11/2026 — Stage 4 jungle, breakables and objectives follow the reference's mechanics
**Decision:** using deadlock.wiki as a mechanics reference only (D-EP-002, D-EP-033), GDD §6–§7 adopt:
- **Neutral camps → Thickets:** three tiers first at 2:00 / 5:00 / 8:00, respawning only after a full clear,
  dormant until approached and immune to long-range sniping, with resists, a leash and seeds split among the allied
  heroes who damaged a creature in the last 5 s (replacing the assumed last-hitter rule). PERCH: 24 camps, our
  families (Beetles, Weasels, Rats, Toads, Badgers), 8 indoor camps, our numbers.
- **Crates, tough crates and buff containers → Twig, Woven and Keepsake Nests:** drops are pickups any hero can take,
  tough ones need a heavy melee, fast movement breaks the light ones, 3:00 spawn and respawn (5:00 below ground,
  10:00 in the Hollow). Deviation: PERCH keeps its crumb buffs.
- **Permanent stat buffs → keepsakes:** ten stat types by weight, three strengths by match time, from Keepsake
  Nests, Bell Feeders, the Egg and the Roc. PERCH: our values, a halved-repeat rule and caps.
- **Melee machines → Bell Feeders:** melee only, retaliation per hit, seeds per hit, keepsakes for a timed final hit.
  PERCH: a blinking lamp sets the beat; our values.
- **Healing snacks → Berries; steam vents → Hides; jump pads → Bough Springs; one-way veils and juke rooms → ivy
  curtains and alcoves; tunnels and secret shops → the Cellar Run and Magpie Dens.** Deviations: Hides are sheds,
  curtains block both ways, a clipped Spring launch slows instead of stunning, the Cellar Run gives +30% speed.
- **Powerups → Feather runes:** both spots every 5:00 from 5:00, claimed by heavy melee, pair rules, strength scaling
  from 5:00 to 40:00, lost on death. Deviation: 150 s.
- **Urn → Golden Egg:** melee pickup, a faster, slow-immune carrier who still can't shoot or cast, drops to melee,
  stuns and displacement, cools if held, rolls toward the Stone if left, delivers on arrival, pays as deniable pods
  plus boons, with comeback help for a trailing carrier. Deviation: escorts within 30 m get a keepsake.
- **Mid-boss and its crystals → the Roc and three Phoenix Embers:** hurt only from inside the Hollow, HP that grows
  while it lives, nearest-hero aggro, three heavy-melee claims open to both flocks, each a full heal and a Rekindle
  charge (one in-place revive per hero for 180 s), respawn 7 / 6 / 5 minutes. Deviations: it wakes at 20:00, keeps
  PERCH's attack set, and Rekindle also strengthens new fledglings (siege flight).
- **Shop rule:** at most 4 active items.
Not adopted: teleporters (the map is small enough for the Cellar Run), the rift capture event, the fog district,
tunnel vermin, and spend-based category bonuses (Molts already grow heroes). Lookouts are a PERCH addition.
**Why:** the user asked that building, jungle and box features follow the reference. Each deviation keeps PERCH's
three-act 25–40 minute match, its bot fairness rule, or a simpler rule where the reference's detail adds little on
a 260 × 300 m map. GDD Appendix A carries the row-by-row mapping and **(deviation)** marks each difference.

### D-DIR-011 · 19/11/2026 — No Interact key (for D-EP-039)
**Decision:** the Interact action is removed. Updrafts latch on a 0.2 s held Jump with the feet within 2.5 m
horizontally of the cable's ground line and the cable 0.5–14 m above them (pulled up at 30 m/s; a 0.15 s attach
when airborne within 1.5 m), anywhere along the line. A fresh Jump press jumps off and crouch drops off; holding
Jump does nothing while riding. No latch for 3 s after enemy hero damage or for 1.0 s after leaving a line. The
Golden Egg is picked up by any light or heavy melee hit (light keeps a contested pickup quick; the heavy
commitment stays for Ember and rune claims), set down with Melee by its carrier, and delivered the moment the
carrier enters the Hatching Stone. Phoenix Embers stay heavy-melee claims. Chimneys, Vines, ladders, Nests,
Feeders, pickups, Hides, Springs, Lookouts and curtains all work by movement, Jump, melee or shooting; shops stay
on B. Saved Interact bindings are dropped and E becomes free.
**Why:** the user's instruction. Holding Jump under a line is how the reference latches its ziplines, a tap still
jumps, and a fresh press to dismount stops the held latch from throwing the rider straight off.

### D-DIR-012 · 19/11/2026 — Sixteen new items and archetype build shapes
**Decision:** GDD §10 adds 16 items (Talon 5, Plumage 5, Song 6, for 21 / 21 / 22 by category and 16 per tier),
four of them actives, for 15 actives in all: Hooked Spur, Sourberry Rounds, Wasp Barbs, Stoop Dive, Kestrel's Eye,
Grit Gizzard, Rescue Call, Kite Lift, Burr Coat, Heartwood Bark, Nettle Sting, Warbler's Trill, Tangle Pod, Blight
Spores, Skylark Cadence and Rookery Dirge. They give Long Fletching and Talon Bulwark an upgrade and Shade Ward a
component. §10.4 records the gaps they fill (melee, anti-heal on guns and abilities, hybrid gun-and-Song, a
gap-closer, an ally save, mobility, reflection, a long-range late core, cheap Song resist, area shaping). §11.8
gives each archetype an early, mid and late core and situational picks, as the Build Lab's prior and the shape of
every learned build; §11.4 defines the scored, temperature-sampled buying policy and its prior until W6.
**Why:** D-EP-034 and D-EP-036. Heavy melee now claims Embers and runes and breaks Woven Nests, so melee needed
items, and the Build Lab needs a sensible starting point and a fixed output shape for the shop and the wiki.

### D-DIR-013 · 19/11/2026 — One building kit and a map budget for Old Mossmarket
**Decision:** every enterable building uses the GDD §6.8 kit (4 m storeys, 0.5 m walls, 2.4 × 3.0 m doors, shot and
leap windows, 26.6° stairs, ladders as Vines, at least two exits). Each jungle quarter has eight enterable
buildings (a Market Hall or Water Mill, Bell Tower, Granary, Warehouse, Tavern, Hollow-tree House and two Hides) at
the §6.9 footprints, plus enterable terraces, the Seed Exchange and Stilt Houses on the lanes. The budget is
≤ 3,000 solid prims (≤ 600 per quarter), ≤ 2,500 nav nodes, ≤ 60 map draw calls at Medium and ≤ 0.1 ms per tick for
all Stage 4 objectives, and the existing build-time and full-match draw-call ceilings stand.
**Why:** one kit lets the Level Designer, the camera and bots rely on the same sizes everywhere; the footprints keep
every §6.3 anchor and leave 5 m alleys; the budget holds 60 FPS with 12 birds and about 150 fledglings.
### D-ARCH-022 · 19/11/2026 — Interact is deprecated now and deleted in W5.5; saved bindings drop on load
**Decision:** `Button.Interact` and the `'interact'` binding carry `@deprecated` TSDoc and stay until wave 5 has
stopped reading them; `RETIRED_BIND_ACTIONS` (app/bindings) names `'interact'` so Input maps no key to it and
Options hides it. The W5.5 round deletes the bit, the action, its default and UI's label line; bit 0x20000 is never
reused. Saved settings need no version bump: `sanitizeSettings` keeps only known actions, so once `'interact'` leaves
`BindAction` a saved code is dropped on the next load and every other binding is untouched (`app.test.ts`). The new
rules need no new input: the Updraft latch is `held` Jump for 0.2 s and the dismount a fresh `pressed` Jump. The
contracts gain `PhysicsService.updraftInReach` (optional until Physics lands it), `Motor.updraftInReach`,
`HeroView.updraftInReach`, and `PickupInfo.melee` with `claimableAt` (combat reports melee-claimable pickups as
`melee.target`; world claims them).
**Why:** deleting now breaks Physics, Input, UI and two tests that still read the bit or the binding, and the rule
is to keep contract changes additive within a wave. Deprecating keeps `integrate/w5` green and leaves a dated, owned
deletion.

### D-ARCH-023 · 19/11/2026 — Stage 4 contract shapes kept additive
**Decision:** INTERFACES §14 lands the Stage 4 contracts as optional fields reconciled with the Director's GDD:
- **Breakables are structures of type `'nest'`**, told apart by `StructureInfo.variant` ('twig', 'woven', 'keepsake',
  'feeder'), with `breakable` (who can damage it, fixed melee damage), `solid` and `lit`. A new `'feeder'` type
  broke four owners' tower tables keyed on `Exclude<StructureType, 'nest'>`.
- **A Bough Spring nav link is a 'walk' link with `spring`**, not a new `NavLinkKind` (Level Designer's exhaustive
  SVG table); ladders use 'vine' links.
- **Mute is `Settings.mute`**, not a field of `volume` (UI iterates the volume numbers).
- **Seeds stay with economy:** it owns seed sprigs (pickups like pods) and every Seed payout from camps, Feeders, the
  Roc, Embers and the Egg's golden pods; world owns the objectives, their pickups for crumbs, keepsakes, runes,
  Embers, Berries and the Egg, and Rekindle charges. Combat revives and marks `entity.died.revives`.
- **Learned builds** are `BuildData` in `src/sim/data/builds.ts` (Bot AI creates the round-0 prior in W5, Balance &
  Data owns it from W6), read by sim/ai, the shop UI and the wiki; `SimOptions.botShopping` lets one seeded match pit
  two score sets or random buying.
- **Source-position damage rules** (the Roc's Hollow, dormant camps' 35 m) are `UnitInfo.damageFrom`, applied by
  combat; neutral units otherwise use the normal pipeline.
**Why:** every one of these compiles against today's code unchanged, which lets wave 5's owners land in any order.

### D-ARCH-024 · 19/11/2026 — `meleeDamageTaken` moves every hash once
**Decision:** the Director's melee items need an incoming-melee stat, so `STAT_DEFAULTS` gains `meleeDamageTaken`
(default 0; "+x % melee damage" is op 'pct' on the existing `meleeDamage`). Stat blocks hash every stat, so every
`sim.hash()` changes once, identically in Node and Edge; gameplay is unchanged (same ticks, same events). The new
references are in the W4.5 Architect STATUS entry.
**Why:** a stat is how items express it everywhere else; a one-time hash move in a contract round is cheaper than a
special case in the hash.

### D-EP-044 · 19/11/2026 — Simulation campaigns run as their own track
**Decision:** the Build Lab (D-EP-036/037) and the ability-balance campaigns (D-EP-043) run on a separate simulation
track. They can start during Stage 4, and their results (learned item scores, recommended builds, balance changes)
merge into whichever release is next once they have converged and been validated. No stage gate waits for them.
Stage 4 still ships score-based bot shopping from a starter table built from the GDD §11 cores, so builds vary and
synergise from the start. The Stage 4 gate now checks varied, synergistic bot builds rather than Build Lab convergence.
**Why:** the user's instruction: the simulated games can come separately; start them in Stage 4, merge them when
ready, and don't let them hold a stage up for days.

### D-EP-045 · 19/11/2026 — Balance covers the core numbers: health, damage and growth
**Decision:** Stage 5 balancing (D-EP-043) explicitly includes the core numbers, not only abilities and items:
- **Birds:** base health, regen, shields, speed, stamina and per-level growth.
- **Guns:** damage, fire rate, spread, falloff, magazine, reload and the beak-shot multiplier, judged against
  time-to-kill windows per archetype matchup that the Game Director sets.
- **Structures and neutrals:** structure, Patron, fledgling, Thicket and Roc health and damage, judged by siege time,
  lane push speed and objective timings.
- **Stacking:** item and ability numbers, with a check that no stat stacks to absurd values late in a match.
It runs on the simulation track (D-EP-044) and merges when validated. `docs/BALANCE.md` records every change and the
evidence behind it.
**Why:** the user's instruction: balance things like health and damage as well.

### D-EP-046 · 19/11/2026 — Feel as close to the reference as possible
**Decision:** PERCH aims to play and feel as close as possible to the reference game. Any perceptible difference in:
- camera framing or field of view
- movement speed or snappiness
- time to kill or fight length
- wave and objective pacing
- HUD layout or flow
- effect readability
- map scale, density or verticality
- shop flow

is treated as a defect to fix, unless keeping it is a deliberate, recorded decision. The Game Director runs a
side-by-side gap analysis against the user's gameplay videos (`docs/reference/feel-reference.md`), and each gap gets an
owner, a concrete fix and a stage (Stage 4 now, or Stage 5). The originality boundary still holds (D-EP-002): matching
covers mechanics, feel, pacing, layout and flow, never names, characters, art, music or the reference's exact map
layout (the map matches its scale, density, verticality and lane structure).
**Why:** the user's instruction: anything in PERCH that seems different or feels different from the reference should
be considered for change; they want it as close as possible.
### D-QA-011 · 19/11/2026 — "Near-identical" bot builds: Jaccard similarity on final item sets, threshold 0.85
**Decision:** for D-EP-036's "no two builds of the same hero are near-identical" over 20 seeded matches,
similarity(A, B) = |A ∩ B| / |A ∪ B| on the two bots' final item sets (same hero, same difficulty, 30,000 start Seeds,
4 sim minutes), and two builds are near-identical at ≥ 0.85. The synergy check uses S(build) = the mean over its items
of base[i] + Σ synergy[owned][i] from `BUILDS`, scored bots against `botShopping: { random: true }` bots in the same
matches, and requires a gap of more than two standard errors.
**Why:** sets ignore purchase order and sale timing; Jaccard is size-normalised. Identical builds score 1.0; two
8-item builds differing by one item score 0.78 and a 12-item build with one swap 0.846, so 0.85 flags "the same
build" and nothing looser. Tighter would reject a stochastic policy for ordinary overlap; looser would let
temperature-collapsed bots pass.
### D-QA-012 · 19/11/2026 — Pending browser specs skip through `e2e/pending.ts`
**Decision:** Stage 4 browser specs call `test.skip(isPending, PENDING_REASON)` (from `e2e/pending.ts`) and run with
`PERCH_PENDING=1 npx playwright test <spec> --workers=1`. At the wave gate QA deletes that line to make a spec
always-on, as with the vitest suites. They also set `actionTimeout: 8_000`, so a missing control fails in seconds.
**Why:** one switch for both runners, so `npm run check` stays green and the red is a single command away.
### D-QA-013 · 19/11/2026 — Stage 4 rules suites run on the real `main` map through `tests/helpers/world.ts`
**Decision:** objective suites build a sandbox on `'main'` with `neutrals: true`, step the real clock to the GDD time
(`advanceTo`, about 1 s for 20 sim minutes) and use real melee, shots and walking (`lightMelee`, `heavyMelee`,
`standBeside`). Direct `ctx` writes are limited to test setup: net worth, `TeamState.rekindle`, a spawned keepsake
pickup, and `sandbox:` stat sources for conditions such as `eggCarrier` and `grounded`.
**Why:** the rules live in world, combat, economy and physics together; a unit stub of one system would pass while
the pipeline is broken.
### D-HEROA-004 · 19/11/2026 — A3 kits: values-gated hooks where a tier cannot add into a nested effect
**Decision:** a tier can only add to named values, append effects or change cooldown, charges and range. Where a number
lives inside an effect a tier cannot reach (a dash's `onHit`, a tether's break distance, a projectile's per-hero hit
count), the data emits a `hook` effect or the cast hook builds the effect, and the hook reads the tier's value from
`cause.values` or the tier from `cast.tier`: Slipstream `pass`, Wing Scythe `stun`, Sky Stitch `slam`, Hundred Eyes
`darts` and `mark`, Nectar Sip (break distance 12 m, 16 m from T2; slow from T3). Nothing that can be an area, status or
value is a hook.
**Why:** keeps tiers as data (the validator and the HUD read them) without a new contract field, and never applies a
zero-strength status (D-HEROB-001).

### D-HEROA-005 · 19/11/2026 — Strut's "next ability" and Pick the Bones' healing
**Decision:** Strut applies a movement buff plus an empty marker status. The next landed cast of another slot removes
the marker and gives +25% Song damage for 0.8 s (damage resolves in the damage phase and projectiles land later, so
the bonus must outlast the cast). Pick the Bones heals through a Song lifesteal of 50% that lasts one tick, applied
just before the cone.
**Why:** both use the real pipeline (resists, heal reduction, credit) and need no damage-event listener. Ceiling: two
casts inside 0.8 s both get the Strut bonus; any other Song damage the same tick also heals.

### D-HEROA-006 · 19/11/2026 — Hummingbird's Hover is a hook on vertical speed
**Decision:** while Jump is held in the air after the climb (vertical speed at or below 0), no movement mode, dash, knock-up,
climb or ride, with a 1.5 s budget that refills on landing, the hook sets vertical speed to half a gravity step so the
controller's exact integration nets zero. Thousand Beats raises Dart's maximum by 2 with `abilityCharges`, and a delayed
double refund fills the slots, because a refund of a full ability does nothing.
**Why:** `MovementModeEffect.endOn` (W5 Controller) is not in this tree, and a `hover` mode would need a hook to end it
anyway.
### D-HEROB-004 · 19/11/2026 — A dash that stops on the first hero is a pass-through dash plus a hook (Rampage)
**Decision:** Rampage's dash never sets `stopOnHit`; its `onHit` is a hook that applies the hit to heroes only and, unless
`values.pass` is 1 (T3), replaces the dash with a zero-length one, which ends it next tick. Fledglings do not stop it.
**Why:** `stopOnHit` is a literal, so no tier can switch it off, and it would also stop on a fledgling (GDD: first hero).
The steer of ±30° in the GDD is not built: a dash has a fixed direction.

### D-HEROB-005 · 19/11/2026 — Damage is queued, so a same-hit shred waits a tick or two (Seed Spit)
**Decision:** Seed Spit applies its Song shred inside a 0.05 s `delay`, after the hit's damage. Statuses are live
immediately while damage resolves in the damage phase, so an inline shred made the first hit 10% stronger (66, not 60).
Same-type shreds elsewhere (Dagger Kick, Bore Hole shred Talon but deal Song) don't need it.
**Why:** the GDD says the target "takes" the damage and "loses" the resist.

### D-HEROB-006 · 19/11/2026 — Seeded mortars are delays that fire a hook (Fruit Barrage)
**Decision:** the 12 (16 with T1) mortars are `delay` effects in the data, each firing a hook that picks a spot from
stream `heroes/toucan` (uniform over the disc, radius `values.radius`) and applies the 3 m burst. T1's four fall between
the base ones. "+3 m radius" (T2) widens the 9 m scatter, not each 3 m burst.
**Why:** data cannot draw random points; this keeps timing in the data and the randomness seeded and replayable.

### D-HEROB-007 · 19/11/2026 — Hooks stand in for framework pieces that arrive in W5 (flagged TODO(framework))
**Decision:** (1) Bristle's thorns are a hook on `damage.applied` (20% of the damage, Song, within 15 m), to move to
`DamageEffect.triggerPct` with `TriggerDef.withinM` when Combat and Items land them. (2) Tree Cling's Jump and stun ends
are the hook's `onTick` replacing the cling with a one-tick hover, to move to `MovementModeEffect.endOn` when Physics lands
it. (3) Gape's 30% heal is a 0.1 s `songLifesteal` status on the bite. (4) Hammerhead counts gun hits per hero in a hook.
(5) Nightfall's first-hit bonus is a hook; its T3 re-applies the invisibility after the first hit.
**Why:** each works today and none fires twice once the owner lands (D-HEROA-002); tests assert behaviour, not the route.

### D-HEROB-008 · 19/11/2026 — Woodpecker's Drumroll is fire rate only until Combat gives spin a control
**Decision:** Drumroll is +20% fire rate (T2 +10%) for 6 s. "Instantly reach full spin" and "no spin-down" are not
expressible: `WeaponDef.spinUp` is the whole interface, and Combat's spin restarts whenever fire stops for a tick (the
GDD's 0.5 s spin-down after release is not built either). Request: a `weaponMod` field (`spun: true`) and a spin-down time.
**Why:** the spin state is private to Combat's gun code; a hook cannot touch it.

### D-HEROB-009 · 19/11/2026 — Targeting limits that change a verb, not a number
**Decision:** Branch Swing and Tree Cling use `point` targeting, which lands on the floor under the crosshair: they work
on open ground and cannot pick a wall or tree surface (GDD "any surface" / "wall or tree"). Night Swallow's strike lands
0.25 s after its dash only if the Nightjar ended within 3.5 m of the target. Nightfall's bonus holds until 1.5 s after the
invisibility ends (the Ambush window, as Kingfisher's). Churring Call, Gape and Boom Call affect fledglings too.
**Why:** surface targeting is a framework change; the rest are readings of GDD text that leaves them open.

### D-ECON-A-001 · 19/11/2026 — Item behaviour data cannot say is a `Rider`, run by sim/items
**Decision:** non-hero and long-range gun bonuses, Skipping Stone's bounce, heavy-melee slows and Carrion Feast's heal are data rows (`Rider`, items-kit.ts) that `items/riders.ts` runs as proc damage (resist-corrected so it adds the stated share). **Why:** the frozen contracts have no per-target gun bonus. **Consequence:** the extra is a separate hit (via `item`), not the weapon hit itself.
### D-ECON-A-002 · 19/11/2026 — Item shields and auras are engine grants
**Decision:** shields come from `ITEM_SHIELDS` on buy and respawn (the difference when upgrading); auras are `ItemDef.aura` areas the engine despawns on sale or death. **Why:** no removal API for shields. **Consequence:** a sold shield lasts until the holder's next death.
### D-ECON-A-003 · 19/11/2026 — The starter score table is the GDD 11.4 prior
**Decision:** `STARTER_SCORES` gives each of 24 heroes base 1.0 minus 0.05 per list place, 0.2 off the list, +0.3 component synergy, +0.3 in the archetype core for the phase; situational picks stay in data/ai. **Why:** D-EP-036; the Build Lab replaces it in W6.
### D-DIR-014 · 19/11/2026 — Feel reference: gap list, Stage 4 flags and TTK windows (for D-EP-046)
**Decision:** `docs/reference/feel-reference.md` is the studio's feel reference, gathered from frames of the five
user-supplied matches and set beside the current build. It holds 30 numbered gaps (5 High, 16 Medium, 9 Low). Each
names an owner, a fix with numbers and a stage. The 18 marked S4 are proposed for wave 5; the rest go to Stage 5. The
EP routes them. Pending that routing, the Director proposes these targets:
- HUD layout to the reference's: the D-EP-041 strip, an HP gauge beside the bird, abilities at the bottom centre, a
  360 px minimap at the bottom right, ammo under the crosshair, kill feed on the left, objective bars only in context.
- Camera: `shoulderUp` 0.35 → 0.15 m now; `boomMin` 2.6 → 3.2 m in Stage 5.
- Economy: a 600-Seed starting purse.
- Balance (D-EP-043, D-EP-045): gun-only time-to-kill windows per archetype matchup and stage of the match, an HP
  growth curve of ×2 / ×4 starting HP at 10 / 40 minutes, respawn min(75, 6 + 1.75 × minutes), and a match length of
  28–45 minutes.
- Style guide (D-EP-042): value, footprint and effect-opacity limits.
GDD §4.1, §8.1, §8.9, §12.4–§12.8 and §15 change in the next Director GDD pass, once the EP accepts.
**Why:** D-EP-046 asks for PERCH to feel as close as possible to the reference. The frames show the reference's HUD,
camera, density and pacing differ from PERCH in these specific, measurable ways. Each fix keeps D-EP-002: layout,
pacing and mechanics, with no names, art or map layout copied.

### D-EP-047 · 19/11/2026 — Production-level art from Stage 4: no placeholder shapes
**Decision:** the visual bar moves forward into Stage 4.
- **Style guide first.** The Game Director and Technical Artist write it at the start of wave 5b, using the user's
  gameplay videos as the visual guide (frames captured under `out/reference/`, never committed).
- **New role: Environment Artist (#22).** Owns `src/client/render/environment/**`. Builds the visual layer over the
  Level Designer's collision geometry: detailed facades, roofs, windows, doors, trims, chimneys and balconies;
  furnished interiors; jungle foliage; props; Nests and Thicket camps; structure and Patron dressing. All of it is
  procedural (generated textures, materials, ambient occlusion, instancing and LOD) and within the 60 FPS budget.
- **Birds.** The 12 new birds are modelled to the style guide in waves 5b and 6. The 12 existing birds are reworked
  to it in wave 6 by a second Technical Artist, moved forward from Stage 5.
- **Art roles run on Opus** (D-EP-019 escalation for quality-critical work).
- **Stage 4 gate:** no placeholder shapes are visible in normal play.
- **Stage 5 keeps** the VFX production pass, animation polish, lighting mood and final art polish (D-EP-042).
**Why:** the user's instruction: incredible attention to detail in model design, map and characters; use the videos
as visual guides; no placeholder cuboids; everything should look incredible.

### D-EP-048 · 19/11/2026 — A world built by and for birds
**Decision:** a standing design rule for the map and environment art. Every area should make a viewer think "yes, this
is somewhere birds would be". Old Mossmarket is a world built by and for birds, not a human town with birds in it:
- **Architecture:** dovecotes, belfries, stilted birdhouse dwellings, hollow-trunk homes, woven twig and reed
  structures, nest-crowned roofs, perches and roost rails, landing ledges, strung wires and poles.
- **Street life:** feeders and seed stalls, baths and fountains, seeds, berries and feathers, worm beds and insect
  hives, nesting material, feather banners in flock colours.
- **Jungle:** a layered canopy, roots, hollows, branch nests, reed beds, bramble thickets.
- **Scale and verticality** suit perching, hopping and gliding.
It stays readable in combat. The style guide carries it as a top-level principle with a review-checklist line, and the
Level Designer, Environment Artist and Technical Artists apply it.
**Why:** the user's instruction: since the game revolves around birds, look at every aspect of the map and think "yes,
this is somewhere birds would be".
### D-DIR-015 · 19/11/2026 — The art style guide is the visual source of truth, with new render budgets
**Decision:** `docs/art/style-guide.md` sets the look every model, building, prop, material, light and effect is built
to and judged against from wave 5b (D-EP-042, D-EP-047). Where it differs from the GDD on looks or render budgets it
wins; GDD sizes, the §6.8 kit, collision prims, nav and sim budgets are unchanged. It replaces:
- GDD §14.1's flat-shaded, no-texture look with bevelled forms and procedural textures generated at load (albedo plus
  packed AO/roughness/metalness; normal maps on High), baked vertex AO and decals.
- GDD §14.5's sun (elevation 28° → 24°, #FFD9A0) and fog (#A99BB0, 0.0060 at Medium) for a golden-hour look with
  lavender haze; High drops from 8 to 4 point lights.
- GDD §14.6's per-model budgets: hero birds 9,000 / 3,500 / 1,200 / 400 triangles by LOD (gun included), fledglings
  700, Thicket creatures 1,200, structures 8,000–18,000, Patrons 30,000–45,000.
- GDD §6.12's map triangle row (180k / 110k / 60k) with 800k / 450k / 200k (High / Medium / Low), map draw calls 60 → 70
  at Medium, and a whole-frame limit of 240 under the existing 248 ceiling.
The reference machine is a mid-range laptop iGPU (Iris Xe or 680M class) at 1080p Medium, with a 16.7 ms GPU budget
split by category. Every art gate uses the guide's checklist and 0–4 rubric (pass: all hard items, no category below 3,
weighted mean ≥ 3.2), with listed reference frames side by side. The Director folds the changes into GDD §6.12 and §14
in the next GDD pass; QA raises the matching test ceilings when the art lands.
**Why:** D-EP-047 asks for production-level detail with no placeholder shapes, using the user's videos as the guide.
The old flat-shaded look and the 110k-triangle map budget can't carry detailed facades, interiors, foliage and
feathered birds. The new numbers stay inside a measured frame budget for a mid-range iGPU, and atlases, instancing,
merging and LOD keep draw calls under the existing ceiling.

### D-DIR-016 · 19/11/2026 — "Somewhere birds would be" is the first art rule (for D-EP-048)
**Decision:** the style guide's first principle is the user's: "Every aspect of the map should make you think: yes,
this is somewhere birds would be." Old Mossmarket is built by and for birds, not a human town with birds in it. The
guide gives rules with numbers for architecture (dovecotes and lofts, belfries, birdhouse dwellings on stilts and in
trunks, woven additions on 25 % of jungle buildings, a nest crown on 1 roof in 3, a perch element per facade bay and
storey, landing boards at every upper opening, poles and lines that never cross a lane or come within 3 m of an
Updraft), street life (feeders every 10–15 m, bird baths and fountains, seed and feather decals, worm beds and hives,
nesting material, faded flock-tint bunting, client-only ambient birds), the jungle (five layers in every 20 × 20 m
cell, roots and hollows, nests in boughs, reed beds, bramble) and scale (two dash-jump landing spots per jungle
building and one affordance language for landing, Vines, Chimneys, Updrafts and decoration). It stays tasteful (no
lettering, cars or other human-only tells; droppings at most a faint speckle) and readable (pure flock colours and the
outline red and teal stay off the environment). Checklist item A1 asks the question of every area at every art gate,
and a "no" blocks.
**Why:** the user's instruction via the EP: the map should feel like somewhere birds would be, in every area, while
staying readable in combat.

### D-ART-004 · 20/11/2026 — Sculpted birds: lofted forms, feather cards, two draw calls, four levels on one skeleton
**Decision:** birds built to the style guide (from wave 5b: Peacock, Vulture, Swift, Hummingbird, Cassowary, Toucan,
Woodpecker, Nightjar) are sculpted, not stacked from primitives. `models/sculpt.ts` lofts smooth forms through control
rings (bodies, necks, heads, bills, legs, toes, claws, straps, barrels), adds three.js solids and bevelled extrusions,
and lays alpha-tested feather cards. Every vertex carries a painted colour and a finish (iridescence, glow, gloss and a
pattern tile from a procedural atlas: feather scales, barred, mottled, wood, leather, weave, tarsus scutes). A bird is
two skinned meshes on the D-ART-003 skeleton, plus a `spin` bone for a gun's feed: the opaque body, gear and gun, and
the cut-out feather cards. Three morph targets ride on it: `display` (each bird's signature cast pose: the Peacock's
fan, the Vulture's coat, the Cassowary's bristling hair, the Toucan's cocked tail and gaping bill, the Woodpecker's
crest, the Nightjar's gape, the Swift's flaring blades, the Hummingbird's gorget), `jaw` (the lower mandible opens on
each shot, a cast and death) and `blink` (the lids meet every 3–6 s). Each bird is built at four levels of detail
(9,000 / 3,500 / 1,200 / 400 triangles with the gun, from 0 / 15 / 40 / 80 m, 10 % hysteresis) under a three.js
`LOD`, all on the one skeleton. Sizes are read from the BodyPlan at runtime, so the head stays on its hitbox and the
muzzle on the sim's muzzle point.
**Why:** D-EP-047 retires placeholder shapes; the style guide (§8, §11.3) asks for smooth sculpted forms, layered
feathers with readable edges, real eyes, beaks, feet and talons, at most three draw calls per bird and these budgets.
Morph targets give signature cast poses without extra bones or draw calls.

### D-ART-005 · 20/11/2026 — Birds keep their own materials, written to the shared library's conventions
**Decision:** sculpted birds use `models/bird-material.ts`: two shared MeshStandardMaterials with a fresnel rim
(#FFE6C0 at 0.25), up to 40° of view-angle iridescence, per-vertex glow and gloss, and the bird pattern and feather
atlases, generated once per session. The Rendering engineer's shared material library (first version on its branch,
not yet on `integrate/w5`) is a texture-array material for static environment geometry, with no rim, iridescence or
feather cards, and the style guide (§11.5) budgets hero-bird textures apart from the environment atlases. The bird
materials follow the library's conventions (sRGB albedo times vertex colour, cut out at 0.5, no blending), so the
switch-over once it merges is small: take its quality tier (Lambert at Low), its sky environment map for brass and
glass, and its cut-out depth material for card shadows.
**Why:** the brief asks to write against the library and switch when it lands; it had not reached the integration
branch, and birds need shading the environment library does not offer.

### D-ART-006 · 20/11/2026 — The Hummingbird perches on its feet; its wings beat as discs
**Decision:** GDD §9.16 says the Hummingbird always hovers 0.3 m off the ground with its legs tucked. The model
stands on tiny planted feet in every grounded state, with its wings as two shimmering blur discs at each shoulder in
every state; the legs tuck when it is airborne or using Hover. Its 40 m read (§9.24.1, "hover discs") is kept.
**Why:** D-EP-035 and the brief require planted feet and nothing floating in every grounded state, which a permanent
0.3 m hover breaks. The Director may restore a visual hover as an explicit exception to the attachment tests.

### D-ART-007 · 20/11/2026 — Feathers are solid tapered geometry; heads are one loft from neck to bill
**Decision:** (second pass, after the EP art review.) This replaces the alpha-tested cards of D-ART-004 and D-ART-005.
- Feathers are cut in the mesh: a tapered blade with a raised rachis, made from the outline of its shape. Each takes an
  opaque pattern (bars, spots, eyespots, mottle), with no alpha test and no dithered fringe. Edges stay clean at every
  distance, and the feather layer is still one draw call. There are fewer, larger feathers, each placed deliberately.
- `anatomy.headForm` lofts each head as one J-shaped form. It runs from inside the body's neck through the nape, crown,
  brow and cheeks, and tapers into the beak base. Floors keep the hitbox sphere inside it.
- The wing arms are broad panels with coverts, graduated secondaries, and primaries spread as fingers round the grip.
- A loft's pattern repeats a whole number of times round its widest ring, and every ring uses that count. On tapering
  rings the pattern compresses and fades at the closed ends instead of shearing into streaks or rings, and it meets
  itself at the seam.

**Why:** the EP review (D-EP-047's bar) found dithered card edges, ball heads on tube necks, and wings that read as
arms. A solid blade costs about the same triangles as a cut-out strip with the same rows, and it needs no cut-out
depth material for shadows.

### D-ART-008 · 20/11/2026 — Bird bodies are implicit (SDF) skins, baked offline and blended across bones
**Decision:** (wave 5c, after D-EP-047's review of the single-loft bodies.) A converted bird's body, neck and head are
one continuous surface, described as signed-distance masses and baked, replacing the torso, neck and head lofts.
- **Description** (`models/bodies.ts`): ellipsoids and round cones (capsules) in the model frame at the bind pose, each
  with a smooth-union or smooth-subtraction blend radius, a rig bone and a paint region. Paint-only "mark" volumes
  draw sharp markings (face stripes, throat patches) without changing the form.
- **Bake** (`models/mesher.ts`, `npx tsx tests/anim/bake-skins.ts`): surface nets on a 7–9 mm grid, sampled only in
  blocks near the surface; vertices pulled onto the surface along the gradient; meshoptimizer's attribute-aware
  simplifier cuts LOD0 to LOD3 to each body's triangle targets, never moving a vertex and keeping normals, regions and
  bones from smearing. Normals come from the field gradient. The four levels share one vertex list, coarsest first.
  Output: `models/data/skins/<hero>.ts`, base64, about 50–60 KB of binary per bird. `skins.test.ts` re-bakes every bird
  and requires the committed file to be byte-identical.
- **Runtime** (`models/skin.ts`): decode (about 2 ms a bird, once) and paint per team: each vertex blends up to four
  regions' colours (each a colour or a painter by position), iridescence, gloss and glow; the strongest region's
  pattern tile is drawn world-aligned (triplanar from the bind-pose position) and fades across region borders.
- **Skinning:** every vertex takes up to four bone weights from the field (a soft-max of its distance to each mass,
  blend width per mass), so necks hand smoothly from the body to the head, wing roots to the wing bones and thighs to
  the legs. To allow this, sculpted builds now bake every part in the model frame and the rig's bind matrices undo
  each bone's rest position (`BirdBuild.modelSpace`); rigid parts are unchanged in effect. Sockets, grips, IK, morphs,
  LODs and Rendering's identity overlays (which share the skeleton) are unchanged.
- **Gear and feathers** sit on the field: `Field.surface` gives the old loft `Surface` interface (rays from an axis), and
  `Field.only(...regions)` restricts it to the trunk so a sash does not climb the neck. D-ART-007 blades stay for wings,
  tails, crests, trains and hair.

**Why:** single lofts cannot carry a breast keel, a mantle plane, scapulars, wing roots that grow from the body, thighs
or a brow (EP, D-EP-047). Implicit masses blend into one surface with real joins. Baking keeps generation off the load
path: a match builds each bird in the same ~20 ms as before, against the ≤ 1 s allowance and today's 2.5 s page load.

### D-ART-009 · 20/11/2026 — meshoptimizer as an exact devDependency, for the bake only
**Decision:** `meshoptimizer@1.1.1` is declared in `devDependencies` (it was already installed through `@types/three`).
Only `models/mesher.ts` uses it, at bake time and in `skins.test.ts`; nothing in the game imports it, so the bundle
does not grow.
**Why:** the bake needs an attribute-aware quadric simplifier with a heap; three.js's `SimplifyModifier` is quadratic
(minutes on a 300k-triangle surface) and keeps no custom attributes. meshoptimizer is deterministic, so the committed
skins stay byte-identical to the generator.

### D-ART-010 · 20/11/2026 — Converting a bird: anchors, masses, a palette, a bake
**Decision:** a bird converts in four steps, about 1–2 hours each with renders:
1. In `bodies.ts`, `<bird>Anchors(plan)` (wing, hip and tail pivots, leg length and thickness, head) and
   `<bird>Body(plan)`: start from the closest converted bird and move its masses. Shared helpers give the anatomy:
   `head(c, hr, HeadShape)` (cranium floored to hold the hitbox, face, cheeks, brows, nape, throat, bill base, eye
   sockets), `neck(points, radii)`, `shoulders(...)`, `thighs(...)`; the trunk is four to six `ell` calls (back, breast
   pair and keel, belly, mantle, tail coverts). Extras are plain `ell`/`cone`; markings are `mark: true`. Add the bird
   to `BODIES`.
2. Bake: `npx tsx tests/anim/bake-skins.ts <bird>` (one to four seconds).
3. In the bird's builder: take the pivots from the anchors, paint each region with `skinFor(...)`, return `skin`, seat
   the eyes and bill at the `HeadShape` positions, give the leg style `skinned` (the thigh is the skin's), drop the old
   torso, neck and head lofts, and lay gear and feathers on `field.only(...TRUNK).surface(axis)`.
4. Check: the model and attachment tests (budgets, hitbox, grips, feet), and a triptych with
   `npx tsx tests/anim/posesheets.ts --frame="name=<bird>&mode=triptych&hero=<bird>"`; re-bake after any change to the
   body or the hero's BodyPlan.
Triangle targets per level go in the body (`tris`); the rest of the bird must fit the §11.3 budget around them.
**Why:** the other 21 birds convert in parallel batches; one recipe keeps them consistent and reviewable.

### D-ART-011 · 20/11/2026 — Pipeline v2.1: a feather surface along a baked flow, the player-camera standard, and the batch checklist
**Decision:** (after the EP's v2 review: large forms read as smooth plastic; the player camera sees bare eggs.)
- **Feather surface:** each skin vertex bakes a feather flow (skin format v2). By default the flow runs down and back;
  a mass can override it (`Op.flow`), as neck capsules point down the neck and thighs point down. The bird material
  lays overlapping feathers along it wherever a region uses the scales tile, or hair strands where it uses the wood
  tile. These are in the albedo and in the normal (a bump from the height, with no tangents needed).
  - Each feather is rooted in a cell of a jittered 3D grid at the region's tile size and runs downstream as an oval.
    The most upstream feather lies on top. Its edge steps down to the one beneath over about two pixels, with a value
    break and shading.
  - Feathers stay within 1.15 spacings of their root, so the 3 × 3 × 3 search finds every feather that covers a point.
  - Detail is strongest within 2.5 m, settles to 65 % by 10 m, and fades out as a feather shrinks below about 3 px.
  - Flat regions (faces, bare skin without a tile) stay smooth. A plain region next to a patterned one carries that
    pattern at low strength, so a pattern never switches tiles inside a triangle.
- **Shared builders:** `hackles` (rows of feathers down the back of the neck and nape), `foldedWings` (secondaries and
  tertials folded down the flank on the body bone) and `inBone` (a skin surface seen from a bone). The shared wing
  builder broadens the forearm into a panel and wraps the primaries round the grip.
- **Checklist for every converted bird** (the review fails a bird that misses a hard item):

| View | Must have |
|---|---|
| Front | Brow ridges over the eyes and cheeks under them; eyes set in sockets; the bill growing from a bill base; a breast with a keel, not a ball; feathered thighs; a smooth face against a scaled crown; two gear pieces with flock trim (§8.4). |
| Three-quarter | The neck flowing into the head (no step at the nape), the wing panel and the folded wing on the flank, the tail coverts lifting into the tail; at least three colour regions blending softly (§8.1 blocking). |
| Player camera (hard) | **Nape and hackle feathers** (`hackles`) or, for bare-necked birds, sculpted skin folds; **a crest or crown shape** that breaks the round of the skull (crest blades, a tuft, a casque keel, a strap); **a value change** between head, neck and mantle (at least 15 %); **gear that reads from behind** (sash, strap, harness or scarf in the flock colour); a feathered surface on the head, neck and back (scales or hair tile, never flat). |
| All | In-game check under the golden-hour renderer (`npm run shots -- --scene sandbox --param modelLineup=<bird> --param modelYaw=0` and `=180`); budgets 9,000 / 3,500 / 1,200 / 400; tests green. |

**Why:** the EP scored v2 at 2.5 for its plastic surfaces and bare backs of heads. What the player sees most is the
back of the head, the nape and the shoulders, so the standard is written down for the 21 birds that follow.

### D-ART-012 · 21/11/2026 — The feather surface is filtered analytically
**Decision:** the v2.1 feather surface (`bird-material.ts`) no longer takes screen derivatives of its own height.
- The relief's gradient is analytic, from the top and under feathers' ovals, mapped to the pixel by the bind-position
  derivatives. Its slope is capped at 50°, so a bumped normal never turns from the viewer.
- Each feather edge is 1.5 px wide, from its exact screen footprint. The old edge width could fall below a pixel on
  narrow ovals and hair.
- Every value is continuous. A root leaving the surface's slab shrinks its feather away instead of popping. The soft
  shadow outside an edge runs on every side and meets the dark band inside it.
- The 27-cell search is skipped once the detail has fully faded.

**Why:** the speckle at feather edges was the bump's finite differences across near-steps: single pixels whose normal
flipped, dark or hue-shifted by the iridescence. Measured with GPU timer queries on an Intel Arc 140T iGPU, 12
sculpted birds in the player-camera view covering 5.9 % of 1080p: the feather surface costs 0.09–0.12 ms at Medium and
0.05–0.06 ms at Low, and all 12 birds 0.45 ms and 0.35–0.42 ms. On the reference Iris Xe (about 2–2.5× slower) that
is about 0.3 ms at Medium, inside the 2.5 ms for birds, fledglings, creatures and structures (§11.2).
### D-ART-013 · 21/11/2026 — Sculpted birds outside `sculpted-birds.ts` register through `heroes.ts`
**Decision:** batch B birds are `SculptedBird` functions in their builder file (`heroes.ts`), wrapped with
`sculptedBuild` into `HERO_BUILDS`. `heroes.ts` exports `SCULPTED_IDS` (the ids of `SCULPTED_BUILDS` plus its own), and
`models.test.ts` takes its sculpted list from it, de-duplicating the old twelve, so the display, jaw, blink and gun-cap
tests cover every converted bird. A bird converted in `heroes-b.ts` should be exported as a `SculptedBird` record there
and added to `SCULPTED_IDS` the same way.
**Why:** `sculpted-birds.ts` cannot import `heroes.ts` (it would be a cycle), and the brief keeps each batch in its own
builder file.

### D-ART-014 · 21/11/2026 — The Lyrebird's lyre keeps the player's view open
**Decision:** the lyre (GDD §9.4, style guide §8.2's hero shape) rises to 2.6 m in the tail bone's frame and stays within
±0.45 m of the bird's midline. The player camera sits 0.75 m to the right of the bird (`aimRay`), so the crosshair ray
passes outside the lyre at every pitch. Its silver filaments fan out toward the two outer plumes with the middle left
open, so from the player camera the head, nape and gear show through it. The outer plumes are flat ribbon lofts (one
smooth S-curve each), not chained cards. On a cast the whole lyre swings forward over the head.
**Why:** a lyre filled edge to edge with filaments hid the bird's back and head from its own player. The camera offset
keeps the aim line clear only while the lyre stays narrower than that offset.

### D-ART-015 · 12/12/2026 — Riders hang under a cable drawn 2.3 m over the ride line
**Decision:** (gap 13, pose half.) On an Updraft the bird hangs under the cable by a strap from a pulley to a hook
between its shoulders, legs dangling and a slight pendulum swing, gun still held (D-EP-035). The sim keeps a rider's
feet on its ride line, so the model does not move. Instead the cable, its masts and pulleys are drawn
`RIDE.cableAbove` (2.3 m) over the line (`blockout.ts`, the environment's `updraftMast`), and each rig hangs its strap
from there (`rigs/ride.ts`, one mesh and one draw call per rider, shown only while riding).
- 2.3 m clears the head of every bird up to 2 m tall by 0.25 m or more (the Shrike by 0.5 m). The 2.2–2.4 m birds
  (Secretarybird, Flamingo, Albatross, Cassowary) meet the cable at the head.
- The camera already sits at the head with the shoulder offset (WP-G), so the cable runs just over it, as the
  reference's ride reads.
**Why:** lowering the model under the line would split it from its hitboxes, muzzle point and camera, which all come
from the sim position. Moving the rider down would change the sim, and hitboxes are frozen. Drawing the cable higher
changes nothing the sim sees: the latch reach (cable 0.5–14 m over the feet) is measured to the line.
### D-ART-016 · 12/12/2026 — The world's models: implicit statues and creatures, static merges, instanced units at two levels
**Decision:** structures, Patrons, fledglings, Thicket creatures, the Roc, Nests, Feeders and pickups are built on the
bird pipeline without touching its shared files.
- **Forms:** their bodies are signed-distance masses in `models/world-bodies.ts`, baked by `tests/anim/bake-world.ts`
  into `models/data/world/` (byte-checked by `world-skins.test.ts`). Eyes, bills, talons and feathers come from the
  anatomy helpers. Nothing is skinned: `world-mesh.ts` merges a skin and its Sculpt parts into one static geometry, and
  doubles the feather blades back to back so the single-sided solid material draws them from both sides.
- **Materials:** statues and units use the bird solid material with a state glow. A finish glow above 1 is scaled by a
  uniform per structure (eyes and cores at 30 % idle and 100 % while targeting, the Roc's flames) or by a per-instance
  attribute (each creature family's tell while it fights). Architecture uses the material library's opaque material,
  which the kit takes from the renderer (`createModelKit(…, { library })`). That makes two draw calls per structure.
- **Instancing:** fledglings, creatures, Nests, Feeders and pickups are instanced per kind, packed (a despawn moves the
  last instance into its slot, so no hidden instance is drawn or counted). Each picks its level from the camera of the
  last render: fledglings and creatures change level at 30 m (≤ 700 / 250 and ≤ 1,200 / 400 triangles), so they cost
  two draw calls per kind rather than the guide's one. Nests and small pickups are culled past 45 m, Feeders past 80 m.
- **States the view cannot show:** a destroyed structure despawns as it dies, so the kit leaves a ruin where a tracked
  structure vanished from the view; a new match clears ruins. The view has no summon owner, so a decoy is drawn as the
  Lyrebird, the only hero that summons one.

**Why:** D-EP-047 and gap-audit-2 gap 10 retire every placeholder shape, and §11.3 caps fledglings and creatures. At
LOD0 alone, 150 fledglings would exceed the 90k Medium row, which is why they need a far level.

### D-SYS-006 · 19/11/2026 — The Updraft latch, read exactly (GDD §3.7, D-EP-039)
**Decision:** `updraftInReach` is the nearer of two tests per segment: the column (feet within 2.5 m of the cable's
ground line, the cable 0.5–14 m above them, at the point straight above the feet's nearest spot) and a 1.5 m sphere
around the cable. Jump held for 12 consecutive ticks (0.2 s) latches; an airborne hero within 1.5 m attaches in 9 ticks,
anyone else is pulled straight to that point at 30 m/s. A hold that spans the end of a lockout latches as soon as it
ends. The press keeps starting a normal jump; mantles come first. Riding tracks whether Jump has been let go since the
latch; only a press after that jumps off. `Button.Interact` is never read. On a map without Updrafts physics leaves
`Motor.updraftInReach` alone.
**Why:** the GDD gives both reach rules; "pulls you straight up" from up to 2.5 m to one side needs a direction, and
the cable point is the only one that ends on the cable.

### D-SYS-007 · 19/11/2026 — Bough Springs fly a ballistic arc from where the feet are (GDD §7.15)
**Decision:** a grounded hero whose feet are inside a pad's radius and within 0.6 m of its height launches with the
vertical speed that peaks at `apexY` under hero gravity and the horizontal speed that lands at `land`. No air control
before the apex, 30% after. A clip (enemy hero damage in the first 0.6 s) sets vertical speed to min(current, 0), moves
air control to the after-apex 30%, and applies the shared 30% `slow` for 1.5 s with the damaging hero as its source
(via 'objective'). The 1.0 s limit counts from the launch.
**Why:** the arc is data; integrating it with the controller's own gravity keeps walls, landings and air control
working with no scripted path.

### D-SYS-008 · 19/11/2026 — The Cellar Run and the Egg carrier's stair heads
**Decision:** inside a `tag: 'tunnel'` room the `moveSpeed` stat is ×1.3 before the sprint bonus is added; dash
distances and slide speeds don't change (a dash's exit speed follows run speed, as everywhere). An Opening with
`blocksEggCarrier` becomes a 0.2 m slab across the gap on a layer only an Egg carrier's moves and fit checks collide with.
**Why:** "+30% run speed (sprint, dashes and slides unchanged)"; a per-carrier collider layer needs no per-tick work.

### D-SYS-009 · 19/11/2026 — A melee swing reports the first pickup in front and carries on
**Decision:** the swing's cast reports the first pickup before any hitbox as a `melee` event (no damage), then deals
with the first hero, unit or structure behind it as before (a second `melee` event). Pickups need `melee` set ('heavy'
only answers a heavy swing), no carrier and a `claimableAt` that has passed; pods and the Stage 3 Ember stay in the
test. Pods therefore no longer stop a swing either.
**Why:** INTERFACES §14.4: "doesn't stop the swing at heroes behind it". Skipping carried and unclaimable pickups keeps
the hit for the carrier itself (the Egg drops on an enemy melee hit, §7.11).

### D-SYS-010 · 19/11/2026 — Physics layers for 'movement' and 'sight' prims and the Egg-carrier blockers
**Decision:** `PHYSICS_LAYERS` (data/movement.ts): sight 0x10 (ivy), movement 0x20 (shot-window fillers), eggCarrier
0x40. Movement, mantles, fits and the units' ground cache use `MOVE_MASK` (LAYERS_SOLID | movement); `groundHeight`
too. A query with LAYERS_SOLID alone (bullets, vision today, areas) hits neither, so sight and shots pass a shot window
and an ivy curtain. Vision and `unit` targeting add `PHYSICS_LAYERS.sight`. Structures with `solid: false` get no
collider.
**Why:** contract `Layer` is frozen this wave; the bits live in physics data until the Architect adds them (W5.5).

### D-SYS-011 · 19/11/2026 — A dash can follow the aim: `values.steerDeg` (Rampage)
**Decision:** an 'aim' dash whose cause values hold `steerDeg` > 0 re-aims every tick to the caster's yaw, clamped to
±steerDeg of its starting direction. Rampage's data adds `steerDeg: 30` to its values.
**Why:** `DashEffect` has no steering field and the contract is frozen; ability values already reach the dash through
the cause, so no hook is needed.

### D-SYS-012 · 19/11/2026 — The floor under the crosshair, and surface casts: `values.surface`
**Decision:** a 'point' cast takes the aim point pulled 5 cm back toward the camera or, beyond range, the point on the
crosshair ray at that horizontal distance, and drops it to the floor below. That point lies in air the caster can see,
so the drop never passes through a ceiling (the old 2 m probe landed on the slab above). A cast whose values hold
`surface` ≥ 1 takes the surface hit itself within range (3D, from the feet), and a 'target' dash from such a cast flies
straight to it, stopping a body radius short (Tree Cling, Branch Swing).
**Why:** GDD §6.11 and §§9.18–9.19 ("any surface", "wall or tree"); no `AbilityDef` field for it this wave.

### D-SYS-013 · 19/11/2026 — Full spin is a status id; spin runs down over 0.5 s
**Decision:** spin is a 0–1 level: it rises over `spinUp.seconds` while firing and falls over `COMBAT.spinDownS` (0.5 s)
once fire stops. While the hero holds any status with id `COMBAT.fullSpinStatus` it is 1 (Drumroll: rename its
fire-rate statMod's id). Not a StatusDef export, so the wiki's shared-status table is unchanged.
**Why:** GDD §9.19 "spins down 0.5 s after release"; a status needs no new `WeaponModEffect` field.

### D-SYS-014 · 19/11/2026 — Trigger hits: `triggerPct` refers to the hit being reported
**Decision:** combat marks the hit whose `damage.applied` is on the bus. A `damage` with `triggerPct` applied meanwhile
(item and ability triggers run there) uses it: on another entity it adds triggerPct × the hit after step 5 (before the
target's resists) and goes through the whole pipeline (Bristle, Burr Coat); on the hit's own target it is a repeat,
triggerPct × the damage dealt, which skips steps 1–7 (Crescendo). A status applied meanwhile binds the hit to its cause,
so `triggerPct` in its `onExpire` repeats the hit later (Echo Chamber: a 1 s status instead of a `delay`). `%HP` parts
(`currentHpPct`, `maxHpPct`) are step 1, read when the hit resolves.
**Why:** a repeat that goes through the pipeline again is resisted twice (the wave 5a finding); a delay can't carry the
hit, a status's cause can.

### D-SYS-015 · 19/11/2026 — Breakables, damage regions, Rekindle, areas on a storey
**Decision:** a breakable's `light`/`heavy` amount replaces steps 1–7. `damageFrom` drops a hit only when it has a
credited hero outside the region. Rekindle: a hero dying while its flock's `rekindle` has a charge and an `until` ahead
revives where it fell after 3 s at full HP, once per hero per `until`. A resolved duration ≤ 0 applies nothing for
`statMod` as for `applyStatus`. An area member whose feet are more than 1.5 m above or below the centre needs a clear
line (both ends lifted 0.5 m); an ivy curtain blocks `unit` targeting unless caster or target is within 3 m of it.
**Why:** GDD §§6.8, 6.11, 7.9, 7.12, 7.14 and the W5 follow-ups.

### D-SYS-016 · 19/11/2026 — Two gaps the frozen contract can't close
**Decision:** Tree Cling's stun end stays the hero's (or an `onEnd` cleanse plus its hook): `endOn` has no 'stun', and a
physics stun rule would bypass the Woodpecker hook that removes the gun bonus. Gape's "heal 30% of the damage dealt" has
no exact shape: the lifesteal status stays until a `HealEffect.triggerPct` (a share of the hit being reported) lands.
**Why:** both are one-field contract changes for W5.5; the stand-ins work meanwhile.
### D-UI-006 · 19/11/2026 — Hold to upgrade uses the real cursor, and keys keep working
**Decision:** holding the upgrade key calls `exitPointerLock()` and releasing it requests the lock again in the key's own
event. Input stays enabled: movement and abilities keep working, look and mouse buttons wait because they need the lock.
Measured with Playwright (300 ms and 7 s holds, script `tools/pointer-lock-probe.mjs`): Edge 156 and Firefox 159 both re-lock
at once with no click and no gesture limit; Chrome is not installed on this machine and runs the same engine as Edge.
No game-drawn cursor exists. A lock lost on purpose is not a pause; Esc during the hold pauses as usual.
**Why:** the real cursor gives native hover, focus and accessibility for free, and the re-lock works in every browser tried.
`lock()` makes no request when `navigator.userActivation.isActive` is false (it only fails and raced the click's own
request, which paused the match), except for this re-lock.

### D-UI-007 · 19/11/2026 — Swap bird is a fresh practice session placed on the old spot
**Decision:** `swapBird` opens the picker with the session paused; picking builds `practiceConfig(seed, hero)` and, before
the first frame, emits `hero.respawned` with the old position on that session's bus so Physics re-seats the bird there.
That uses `sim.ctx`, which the contract reserves for tests and tools, so the line carries a `ponytail:` comment and an
interface request: `SimOptions.practiceStart` for the Architect. The look direction is kept.
**Why:** it needs no sim change in wave 5a and meets "respawns the player as the new bird at their current spot".

### D-UI-008 · 19/11/2026 — Scoreboard numbers
**Decision:** a portrait and the team pills show net worth ("Seeds") and the HUD wallet shows spendable Seeds. The window under
the totals reads `Egg mm:ss-mm:ss` from the soonest scheduled Egg or Roc: the timer's start to 30 s later
(`OBJECTIVE_WINDOW_S`). The lead is the leader's margin as a percent of the other flock. Play starts with the player and 11
bots (`FULL_MATCH_BOTS`), because the bar has six birds a side.
**Why:** net worth is what a flock compares; the 30 s window is the time an Egg or Roc stays up before it matters.
### D-OBJ-009 · 19/11/2026 — Who sees neutrals, and hidden heroes
**Decision:** Nests, Feeders, pickups and sleeping creatures are always visible (`SeenBy.all`), like the map. Awake
creatures and the Roc follow the ordinary sight rule, evaluated every 0.25 s instead of every 0.1 s. A hero hidden in
a Hide is seen by an enemy flock only while exposed (2 s after dealing damage or applying a status to an enemy), while
revealed (a reveal beats the Hide), inside a true-sight radius, or with an enemy hero standing in the same Hide.
Lookouts give 60 m sight within 3 m; ivy curtains are tested analytically against hero sight lines and ignored within
3 m of the viewer.
**Why:** static objects carry no secret and cost a raycast per flock per check; camps are known positions. Creature
sight lines were most of the extra raycasts in the busy benchmark, and 0.25 s is the ARCHITECTURE §11 limit. Reveals
are the counter-play the GDD gives to hiding everywhere else.

### D-OBJ-010 · 19/11/2026 — The Egg and the Embers wait on their landing spot
**Decision:** the Egg sits on its perch from its spawn and each Ember on its spot from the Roc's death; `claimableAt`
marks the landing, and the client animates the descent (EGG.lowerFromM, EMBERS.fallFromM). E uses whole match minutes
at the landing (1,100 for the 10:10 landing), as in the GDD's "1,100 at 10:00".
**Why:** the descent can't be interacted with, so moving the pickup buys nothing in the sim; QA's tests and the HUD
read the landing position from the start. Whole minutes reproduce the GDD's worked values.

### D-OBJ-011 · 19/11/2026 — The Roc's body and attacks
**Decision:** the Roc stands on the Hollow floor's centre (3 m radius, 9 m tall) and is unstoppable. Rake wind-up is
0.5 s, its 8 m cone measured from the body's edge; Gale Flap 0.6 s and Sky Shriek 0.4 s wind-ups, both from its centre.
It grows +300 max HP per whole minute alive, healing the same amount. Its `damageFrom` sphere is the Hollow's radius
plus 4 m, cut off at y −2. It sleeps (invulnerable) in the Hollow from 0:00 and wakes at 20:00.
**Why:** the GDD gives no wind-ups or body size. A boss that can be stunned or knocked about breaks the Hollow fight.
Whole minutes keep the 15 HP/s regeneration measurable between minute marks (QA's regen test).

### D-OBJ-012 · 19/11/2026 — Camp aggro, leash and rooms
**Decision:** a creature attacks the hero who dealt its camp the most damage in the last 3 s and that it can see (one
raycast per creature per 0.5 s); with no recent damage it keeps its target. The camp walks home when a creature passes
the leash plus 3 m, or after 6 s without damage while a creature is past the 18 m leash or none sees a living target.
Indoor creatures are clamped to their room's volume (or the building footprint). Specials come half an interval after
aggro; a dash-bite lunges at 24 m/s; toad puddles tick every 0.5 s for 10 Song and a 30% slow.
**Why:** read literally, "6 s without taking damage" sends a camp home while a hero stands in it tanking, which no
player expects and QA's attack tests rule out. Units have no walls (D-CTRL-002), so the room clamp is what stops
indoor camps at their doors.

### D-OBJ-013 · 19/11/2026 — A Bell Feeder's chime is judged when the hit lands
**Decision:** the full chime checks the lamp when combat reports the breaking `melee` hit. A heavy hit lands 0.6 s after
its press, longer than either lit window, so a heavy chime means pressing ahead of the beat. A Granary Feeder and its
Rat camp return together once both are down: the Rats 4:45 and the Feeder 5:00 after the later of the two; before 8:00
the Feeder still to come counts as standing.
**Why:** GDD §7.14 says "lands while the lamp is lit". The Granary rule is the GDD's two respawn rows read together.

### D-OBJ-014 · 19/11/2026 — Pickup reach, sphere sizes and the stat mapping
**Decision:** walk-in pickups (crumbs, keepsakes, Berries) are collected by flat distance (1.5 m, Berries 1.2 m) with
the pickup between 1 m below and 2 m above the feet. A GDD "1.0 m sphere" (Egg, runes, Embers) is 1.0 m across (0.5 m
radius). Percentages of a stat with a base (magazine size) are 'pct'; regeneration bonuses divide staminaRecharge
(seconds per pip) by 1 + bonus; resist and CDR keepsakes and runes stack ('stack'). The Egg carrier's slow immunity
cleanses any slowing status each tick. Swift's +Updraft speed waits for a physics stat.
**Why:** flat reach matches how a hero reads "within 1.5 m"; the band stops collecting through a floor. The stat
service has no immunity op, and cleansing keeps every other negative status (stuns drop the Egg).

### D-LEVEL-005 · 19/11/2026 — One shell builder for every enterable building
**Decision:** `src/sim/world/map/data/interiors.ts` builds every enterable building from the GDD §6.8 kit:
- wall columns split at gap edges, and merged where they are equal;
- slabs carved around stair, ladder and hatch holes (a hole against a wall runs on under it);
- stairs as ramps, and ladders through 2 × 2 m hatches;
- balconies and landing boards;
- flat roofs with parapets, or 30° or 50° gables.

Its prims are `fabric`: they collide but seed no generated nav, and the builder authors the building's waypoints and links instead. Solid fill houses are `Building` records with no rooms.
**Why:** one kit keeps heroes, the camera and bots on the same sizes. Authored interior nav keeps the graph under 2,000 nodes and its build near 60–75 ms.
**Consequence:** 2,178 solid prims (of 3,000), at most 584 in a quarter (of 600).

### D-LEVEL-006 · 19/11/2026 — The dressing descriptor lives beside MapData until the contract takes it
**Decision:** `loadDressing(id)` returns a `MapDressing` (`src/sim/world/map/dressing.ts`) with two parts:
- per building, in `MapData.buildings` order: facade style; roof style, pitch, ridge, eaves, top and nest crown; facade marks (doors and windows on solid walls); balconies, landing boards and stairs;
- props, including the bird street life of D-EP-048. Solid props skin a collision box; the rest are dressing only.

No decorative cuboids go into `prims`.
**Why:** D-EP-047 asks for a descriptor for every building and dressed area, and the contracts are frozen this wave.
**Consequence:** an interface request to the Architect to fold it into `MapData`.

### D-LEVEL-007 · 19/11/2026 — Where the Stage 4 map departs from GDD §6.8–6.10
**Decision:**
- The Tavern's front door faces Lantern Row (south) and its back door north.
- The Granary's loft hatches are 2.2 m tall at a 0.2 m sill, because the loft is 2.4 m under 30° eaves.
- The Hollow-tree trunk is an octagon with 2.5 m arches. Its knot-holes sit where the spiral passes them: sills at 6.9 m east and 4.9 m south.
- The Bell Tower has one shot window per face per floor (prim budget).
- The Market Hall's jungle doors are 2.0 m and the terrace upper windows 2.4 m wide, matching the opening above or below so no pier is thinner than 0.5 m.
- The Badger Sett yard is 14 m, because 16 m hits the Egg plaza.
- Moved by up to 2.5 m to clear stairs and holes: the Tavern taproom, Market Hall counter and alley Twig Nests, the Market Hall gallery Keepsake, and the crown's Keepsake and Lookout.
- The interior Chimney shafts sit at (−36.4, −84.6) and (−20.9, −27.3), so every tier-2 and tier-3 camp and every Hawk has a Chimney within 25 m.
- The Hollow's corner fills are 18.2 × 9.12 m slabs, so the undercrofts fit beside them.

**Why:** geometry and budgets; every moved anchor keeps its room and role.

### D-LEVEL-008 · 19/11/2026 — Nav through interiors
**Decision:**
- A link's ground profile stays on the current level when it continues, so walking under a low roof is not a climb onto it.
- The detour rule skips a link only through a node at about the same height.
- Ladders give vine links, hatches and skylights authored drop links, and Bough Springs one-way walk links that carry `spring`.
- `nodeRoom` is the first room containing the node, with the Magpie Den listed before the tunnel.

**Why:** GDD §6.7 and INTERFACES §14.3. The old rules would have joined storeys through floors and dropped Hide doorways.

### D-LEVEL-009 · 19/11/2026 — G19 and G20 as measured rules
**Decision:** `interiors.test.ts` measures every lane for:
- cover at least every 10 m;
- a raised route (4–8 m) every 30 m;
- stairs up every 40 m;
- at least three walkable roofs 8–12 m up beside the lanes in each quarter.

Riverbank's span over the Hollow is exempt: by GDD §6.4, its long open sightline with the pit below is that stretch's verticality. Stilted roost stands, the first-leg façades and walkway, extra balconies and lane-edge cover deliver the rules. Wires never cross a lane and keep 3 m from Updraft cables (style guide §1.1).
**Why:** feel gaps G19 and G20 turned into numbers QA can check.

### D-ARCH-025 · 20/11/2026 — Interact deleted; core clears retired and unknown button bits
**Decision:** `Button.Interact` is deleted (D-EP-039, D-ARCH-022). Its bit lives on only as `RETIRED_BUTTONS.Interact`
(0x20000), never reused, and core's command latch now keeps `held` and `pressed` bits that are in `Button` and clears
the rest, so no system can see a retired or made-up bit whatever a client or bot sends. The binding side was already
done by the UI's W5a work (`'interact'` and `'scoreboard'` out of `BindAction`, `sanitizeSettings` drops saved codes,
no storage bump). The two tests that held the old bit name it through `RETIRED_BUTTONS`.
**Why:** the brief asked for proof that nothing reads it. Deleting the member compiles, which proves no code names
it; clearing unknown bits at the trust boundary proves no code can read it by number either. `| 0` already made the
bits integral, so the mask costs nothing and moves no hash (no command carried other bits).

### D-ARCH-026 · 20/11/2026 — `SimOptions.practiceStart` places the Practice Hub player
**Decision:** `SimOptions.practiceStart { pos, yaw }` spawns the human hero there, facing `yaw`, instead of at its
team spawn. It is Practice Hub only and createSim throws if it is set without `practiceHub` or is not finite. The
training targets keep their places beside the spawn; later respawns use the team spawn. Swap bird builds
`practiceConfig(seed, hero, { pos: old.pos, yaw: look.yaw })`, and the app's `sim.ctx` bus emit and extra step
(D-UI-007's ponytail) are gone.
**Why:** the client must not reach into `sim.ctx` (ARCHITECTURE §5). A config option is the smallest honest way to
start a fresh session somewhere else, and core already owns the first placement.

### D-ARCH-027 · 20/11/2026 — Wave 5a contract requests: typed fields over value names, additive where it can be
**Decision:** INTERFACES §15 decides the 19 requests (12 A, 1 M, 5 S, 1 R). The contract gains `AbilityDef.surface`
and `EffectTarget.surface` (replacing the `surface` value name), `DashEffect.steerDeg` (replacing `steerDeg`),
`HealEffect.triggerPct`, `'stun'` in `MovementModeEffect.endOn`, `TriggerDef.beyondM`, `ShieldEffect.id` (with
`cleanse` by id), `Layer.Sight`/`Movement`/`EggCarrier` (the bits physics already uses), and makes
`PhysicsService.updraftInReach` and `Motor.updraftInReach` required now that Physics has landed them. Rejected: a
per-slot cooldown stat for one item (the refund helper is exact). Deferred to W6: `TetherEffect.breakDistance` as a
Magnitude, because widening a field breaks its readers and they belong to an owner mid-wave.
**Why:** a value name the framework reads is a contract the compiler can't see; a typed field can't be misspelt and
shows up in the TSDoc. Everything new is optional, so heroes and items move over in any order. The non-additive
pieces were kept to one-line type fixes in other owners' files (physics' `endOn` type, the rapier partial service,
two test fakes): `'stun'` widens a union physics had copied, and `required` was the planned end of D-ARCH-022.

### D-ARCH-028 · 20/11/2026 — The dressing descriptor is part of `MapData`
**Decision:** `MapData.dressing?: MapDressing` carries the Level Designer's descriptor (facade styles, roofs, marks,
balconies, landing boards, stairs and props; `buildings` parallel to `MapData.buildings`). Its types move from
`world/map/dressing.ts` into `contracts/map.ts`, and that file re-exports them so existing imports work.
`loadDressing(id)` stays, `@deprecated`, as `loadMap(id).dressing` until the Environment Artist has switched, then
goes in W6. The sim never reads it; it is not hashed.
**Why:** the renderer already receives `MapData`; one object for the whole map means one memoised build and no second
loader to keep in step. Optional, so the arena and test maps need nothing.
### D-AUDIO-003 · 19/11/2026 — Stage 4 sound: state read from the view, interiors from MapData.rooms
**Decision:** Stage 4 cues live in `data/stage4.ts`. Events drive one-shots (Egg, Roc, Thicket, Nest, Feeder, runes, Keepsakes, Berries, the Updraft latch). Things with no event are edge-triggered in `update` from the local hero's position and the map (`loadMap(view.map)`): Hides, Cellar Run, Magpie Den, Bough Springs (pad), ivy curtains (`Opening.curtain`), Lookouts (2.5 m), Feeder blinks (`ViewFlag.Lit` rising edge). The Egg carrier loop is a 0.9 s pulse (loops stay one-shots, D-AUDIO-002). Bell Feeders carry 70 m and the Bell Tower's 120 m through a per-voice `range`.
**Why:** keeps the 48-voice cap and priority stealing as the only allocator, and needs no contract change.

### D-AUDIO-004 · 19/11/2026 — Occlusion and room tone
**Decision:** a positional voice whose room differs from the local hero's, or an enemy hero outside `seenBy`, gets -6 dB and a 2 kHz low-pass. Indoors a 320 Hz low-passed noise bed fades in and the wind bed drops to 30%. `Settings.mute` zeroes master; `onScreen` sets menu and hero-select music (a 100 ms timer ticks it with no match frames); `previewHero` plays the hero call flat. Where Den and Cellar Run overlap, the Den wins (map order), so entering the Den centre plays the Den cue, not the tunnel cue.
**Why:** INTERFACES §13 row 3 and the W5 audio follow-ups.

### D-BUILD-010 · 20/11/2026 — The check caps its parallel workers (integration, for Build & Tooling)
**Decision:** `scripts/check.sh` runs the unit tests with half the logical cores (at most 8) and the browser suites
with a quarter (at most 4); `PERCH_TEST_WORKERS` and `PERCH_E2E_WORKERS` override them. On this 16-core machine that is
8 and 4, against Vitest's 15 and Playwright's 8 by default.
**Why:** with several agents on the machine, a full-width run pushed world tests past their timeouts and e2e specs
past theirs. Half the cores keeps a quiet run close to its old time; one worker (the old workaround) quadrupled it.

### D-ECON-005 · 20/11/2026 — The 600-Seed purse is spent, not earned (integration, for Economy & Items, G23)
**Decision:** every hero spawns with `ECONOMY.startSeeds` (600) in the wallet. The purse adds no net worth and no level:
GDD §8.1 counts Seeds earned, and a purse that levelled every hero to 2 with an AP at 0:00 would move the whole level
curve and the "zero AP at the start" rule. An explicit `SimOptions.startSeeds` (tests and tools) still starts the hero
as if it had earned them (wallet, net worth and levels), as before.
**Why:** the feel reference's G23: the first item lands by about 1:00 instead of several minutes in.

### D-OBJ-015 · 20/11/2026 — The objectives budget: renewing statuses, no ray for a biting creature (integration)
**Decision:** a rat bite renews one `RAT_BITE` status per hero (the 20% heal reduction, 'max' stacking) instead of
adding an 'independent' HEAL_REDUCTION per bite. Vision counts a creature that is attacking a hero (`unit.attacking`,
which thickets set only within reach of a target it sees; the Roc only on a hero in its open Hollow) as seen by that
hero's flock without a sight ray. Combat tests the 108 Nests and Feeders through the broad phase like units, and only
the tall structures on every cast.
**Why:** measured per phase on the worst-case benchmark, these were the objectives' own costs: a dozen heal-reduction
instances per bitten hero, each a stat recompute; 5.8 creature sight rays a tick; and 108 cylinder tests per bullet.
What is left is the core spatial rebuild of the extra ~210 entities (an interface request to the Architect).

### D-SYS-017 · 20/11/2026 — A steering dash turns with the aim, not to it (integration, for Physics)
**Decision:** an 'aim' dash with `steerDeg` turns by as much as the look yaw has moved since the dash started, at most
`steerDeg` either side of its start direction. It no longer snaps to the look yaw itself.
**Why:** the start direction is the muzzle-to-crosshair line, which the shoulder camera's parallax sets about 4° off the
look yaw; snapping to the yaw bent every Rampage off the crosshair point and made the T3 charge miss the second hero.

### D-COMBAT-010 · 20/11/2026 — A heavy lunge stops short of what it would strike (integration, for Combat)
**Decision:** at the heavy commit, combat casts the sweep forward over lunge plus reach; the lunge ends with the first
hitbox (a pickup included) a sweep radius ahead, and stays 3.5 m when nothing is there (GDD §5.7 "up to 3.5 m").
**Why:** pickups have no collider, so a hero 1 m from a rune, an Ember or the Egg lunged 3.5 m past it before the hit
landed 0.6 s after the press, and every heavy claim whiffed.
### D-ENV-001 · 20/11/2026 — The environment layer is three batched meshes with per-cell detail bands
**Decision:** `src/client/render/environment/` writes every model straight into the material library's geometry
contract (world-space position, normal, uv in tiles, colour, `matLayer`), merged per 32 m cell and detail band, and
draws it through three `BatchedMesh`es: opaque, opaque that casts shadows, and alpha-tested cards. That is three draw
calls for the whole layer (four with the shadow pass) with WEBGL_multi_draw. The batch frustum-culls each cell entry;
before that, the layer hides bands by the camera's distance to the cell's bounds, with 10 % hysteresis: band 0 (trims,
small props, interiors, ground cover) to 30 m at Medium, band 1 (frames, shutters, rails, medium props) to 70 m, band 2
(skins, roofs, trees, cover, landmarks) always. High reaches 45 and 100 m; Low draws band 2 only (§11.6 has no trims at Low).
**Why:** style guide §11.3 and §11.4 without per-piece meshes. Band 1 stops at 70 m, not 80, to keep street-level
views inside the 450k map row.

### D-ENV-002 · 20/11/2026 — The blockout draws the map without what the environment re-skins
**Decision:** `buildEnvironment(map, quality)` returns `blockoutMap`: the map minus the prims the environment encloses
or replaces (solid prop boxes, trunk and crown cylinders, clipped hedges, ivy curtains (`blocks: 'sight'`), shot-window
fillers (`blocks: 'movement'`), yard walls and fences, outdoor steps, stone pillars and plinths), and minus Vine climbs,
which are drawn as flowering vines in rope frames. Building shells stay in the blockout; facades are skins 3 cm proud of
their outer faces, so interiors and reveals keep Rendering's painted prims. The renderer hands `blockoutMap` to
`buildBlockout` (render/index.ts, the one registration point). Collision is untouched.
**Why:** D-EP-047. A round barrel, a bark trunk or an ivy curtain cannot hide a flat box behind it, and drawing both
doubles overdraw.

### D-ENV-003 · 20/11/2026 — Model builders are authored art data
**Decision:** the facade, roof, prop, nature, objective, interior and wall builders live in `environment/data/`, which
the magic-number lint rule exempts (as the material recipes, D-RENDER-010); framework code outside `data/` uses named
constants. Every model is seeded from its anchor, so screenshots are stable (§4.4; a unit test checks it).
**Why:** a model is hundreds of authored dimensions; naming each would hide the model.

### D-ENV-004 · 20/11/2026 — Where dressing goes past 0.25 m, and why it is safe
**Decision:** dressing stays within 0.25 m of collision faces (sills, rails, copings, perch rails at 0.22 m, landing
dressing over the collision boards) except: eaves overhang 0.5 m on steep roofs and 0.25 m on walkable gables; door
hoods, hoist beams and awnings above 2.8 m; the Water Mill's wheel (1.2 m, on the river side); the Hollow-tree House's
corner bark ridges near the ground; rooftop dressing, chimneys and nest crowns kept to parapet edges and ridge ends; and
the Dovecote's open cap on four corner posts. None looks standable within jump reach.
**Why:** §2.6 and the §5 intro, against the pieces the guide itself asks for (§5.4 eaves, §5.6 awnings, §5.7 roof
dressing, §5.10 mill wheel) at sizes that read at 30 m.

### D-ENV-005 · 20/11/2026 — Octagonal towers, Egg perches and the fountains
**Decision:** the Dovecotes and Hollow-tree Houses are dressed on eight faces (their wall prims are octagons, not the
square footprint): pigeonhole rows and an open cap on the Dovecote; bark corner ridges, limbs, deck boards and a rail
on the Hollow-tree House. Where a fountain prop shares its spot with an Egg perch, the fountain is not built: the perch
is a water ring round a stone pedestal and woven nest where the Egg rests, inside a ring of carved feathers.
**Why:** a square skin round an octagon is a box; a fountain spout where the Egg sits would hide the Egg.
### D-RENDER-010 · 20/11/2026 — Materials are seeded texture arrays drawn by two shared materials
**Decision:** the style guide's §7 materials are 37 layers of three `DataArrayTexture`s (sRGB albedo with card alpha,
packed AO/roughness/metalness, normals on High), generated at load by pure typed-array code with integer hashing
(`src/client/render/materials`). Geometry carries `uv` in tiles, a `matLayer` attribute and vertex colours (baked AO,
tints, per-piece variation); one opaque and one alpha-tested material, patched with `onBeforeCompile`, draw every
layer, with world-space macro variation in the shader. The recipes in `materials/data/` are authored art data and,
like map data, exempt from the magic-number rule.
**Why:** texture arrays wrap per layer with proper mipmaps (no atlas bleeding or fract seams), so a 64 m cell of mixed
brick, timber, roof and stone is one draw call, inside §11.3's 70 map calls. Pure code is byte-identical in every
browser and runs in Node tests, so screenshots compare and recipes are unit-tested.

### D-RENDER-011 · 20/11/2026 — Texture tiers: 128², 256² and 512²
**Decision:** Low generates 128² albedo (Lambert); Medium 256² albedo with 128² ORM (128 px/m on a 2 m tile); High
512² with 256² ORM and normal maps. GPU texture memory: 3.1, 15.4 and 111 MB against §11.5's 32, 80 and 160 MB.
**Why:** generation runs synchronously before the first frame (screenshots must be deterministic at
`__perch.ready`), so its time is load time. 256² at Medium generates in about 0.55 s; 512² for all 37 layers would
take four times as long. Detail is in the painted shapes, which read at play distances; High keeps the guide's 256 px/m.

### D-RENDER-012 · 20/11/2026 — The map layer: prims to architecture, per 64 m cell, AO on one shared grid
**Decision:** every MapData prim becomes bevelled (§4.3), painted architecture chosen by district (nearest lane, or
a Home Roost): plinths, string courses and cornices on stone and brick masses, mossy wall tops, stairs on stair-pitch
ramps (each step one tread deep, risers cut through the middle by the collision slope), hedges with leaf fringes,
bark trunks with flared roots and leaf-card crowns, canopy clumps from foliage cylinders. Lanes are paved with sett
kerbs between the Roosts. Features follow §1.4 (Updraft masts with pulley and pennant, framed flowering Vines, chimney
shimmer, seed stalls). Kit structure models stand at the map's anchors before a match spawns structures (no
placeholder markers). Pieces merge per 64 m cell, material kind and distance band (`CellBatch`); ray AO is baked
once on a shared bit-packed voxel grid (`bakeAOAll`). Low builds without geometric bevels, trims or fringes and with
sparser cards; a quality change rebuilds the layer. Nothing here collides.
**Why:** D-EP-047's bar before the Environment Artist dresses the map, inside §11.3's budgets; per-cell AO with each
cell re-voxelising its neighbours cost 0.8 s of load, the shared grid 0.4 s.

### D-RENDER-013 · 20/11/2026 — Draw-budget ceilings from the style guide (acting for QA)
**Decision:** `e2e/draw-budget.spec.ts` ceilings: lane 100 calls at Low and 120 at Medium, the full match 240 (the
guide's whole frame, under D-QA-BROWSER-002's 248); triangles, all passes, ≤ 330k at Low and ≤ 1.02M at Medium (§11.3
map + birds + fledglings + structures, plus a shadow pass of at most half); material texture memory ≤ 32 and 80 MB.
Measured at QA's camera after this wave: 46 / 84 / 105 calls.
**Why:** the brief's item 3; the art lands against the guide's numbers, not the blockout's 32 and 48.

### D-RENDER-014 · 20/11/2026 — Lighting and post: the guide's values, bloom on lights only, one grade pass
**Decision:** the renderer keeps the §10 light and sky values (`render/constants.ts` LIGHT, SKY), superseding the GDD
§14.5 values still in `app/palette.ts`. Sun #FFD9A0 at 24° from the south-west, hemisphere #8FA6C9/#4A4A3A, lavender
fog #A99BB0 at 0.0060, a sky with sun glow and cloud bands, a PMREM environment from it at 0.4 on metal and glass.
Medium and High render to a HalfFloat target (2× MSAA at Medium, 4× at High), bloom with a scene-linear threshold of
2.8 (above a sunlit white bird) while emissive layers are scaled ×8, and fold the split tone and vignette into the
OutputPass. Low renders straight to the canvas.
**Why:** on an Intel Arc 140T at 1080p the first version ran 80 fps at Medium; the extra grade pass and 4× MSAA on
the HDR target were the cost. Now Low and Medium hold the 120 fps cap headless and High runs 65–95. The guide's 0.9
threshold is display-referred; in scene-linear light sunlit birds would bloom.

### D-RENDER-015 · 20/11/2026 — The local Updraft ride is drawn in screen space (G16)
**Decision:** the local rider gets screen-space speed lines (`render/ride.ts`): outside the central 50 % of the screen,
at most 3 px wide, 25 % strong and 15 % of the height long; boosting adds lines, speed and warmth. World-space wind
and boost streaks are skipped for the local hero and thinned for other riders. The camera keeps its FOV kick.
**Why:** world-space streaks around a bird the camera follows at 3 m become screen-filling slabs; screen space holds
the feel gap's pixel limits exactly, and unit tests check them.

### D-RENDER-016 · 20/11/2026 — Friend-or-foe overlays and the rim live in the entity layer (G18)
**Decision:** the entity layer adds two skinned overlays to each hero model, sharing its geometry and skeleton: a red
2 px clip-space inverted hull for enemies in sight, and an x-ray silhouette (fresnel, additive, `GreaterDepth`,
drawn after the world and before bodies by `renderOrder`) for allies behind walls and revealed enemies. Each hero's
body material is swapped for a rim-lit copy (§8.7, #FFE6C0, 0.25; 0.15 at Low). Dev `?renderTeams` places three a side
for captures.
**Why:** GDD §14.4 and the feel gap, without touching the Technical Artists' models; one extra draw call per bird, no
shadow casting; structures and the environment get no rim (§10.5).

### D-RENDER-017 · 20/11/2026 — Portraits are rendered from the kit models into data URLs
**Decision:** `render/portraits.ts` renders a bird's kit model (idle, head and shoulders, three-quarter view, key and
rim light, transparent background) into a 128 px target with the live context on first request, caches a PNG data
URL, and registers with the UI's `setPortraitProvider` (`face()` returns an image; the UI placeholder remains when no
renderer runs). About 20 ms a portrait.
**Why:** D-EP-041: portraits from the in-game models at match start, with no image files, so the single-file build
works offline.
### D-AI-001 · 20/11/2026 — Bots decide on an interval, aim and move every tick
**Decision:** one `ai` system holds a closure per bot (`src/sim/ai/bot.ts`). Each bot scores the GDD §11.3 states every
decision interval (0.5 / 0.33 / 0.2 s by difficulty, staggered by roster slot), in this order: Egg carrier, a tower
targeting it, home retreat (HP threshold, healed to 90% at the Roost), tactical retreat (outnumbered by 2, fight score
under 0.6), fight, orders (pings, defence calls), objectives, shop trip, push, farm, lane. Every tick it aims, walks or
rides, fires, casts, swings at pickups, buys and spends AP, all through `PlayerCommand`. It reads only `canSee`
entities, its own flock and public timers. Randomness comes from `ai/<heroId>` (behaviour) and `ai/<heroId>/shop`
(purchases only, INTERFACES §14.1). `botsOf(ctx)` exposes the bots to tests and tools.
**Why:** decisions are the expensive part (target scans, routes, raycasts), and a person re-thinks a few times a second
but tracks every frame. Separate streams keep shopping independent of everything else, as the Build Lab needs.

### D-AI-002 · 20/11/2026 — Navigation on the map's graph, patched round the towers
**Decision:** bots path with A* on `MapData.nav` over the links their difficulty allows (walk, drop, jump, mantle; Raptor
adds dash-jump). The graph is built from prims and doesn't know tower colliders, so links across the Patron's dais are
dropped, two walk links round the dais per Roost are added (`NAV.extraLinks`, the siege proof's route), small towers are
steered round on the way, and a waypoint at a tower anchor counts as reached at the tower's edge. Start and goal nodes
are the nearest a chest-height ray reaches. A bot that makes no progress for 2.4 s stops trusting that link or start
node until it respawns. Off-route moves (strafes, backing off) probe the ground 1.5 m ahead so fighters don't fall off
the bridge into the Hollow.
**Why:** the Level Designer's graph threads lanes through tower anchors and routes the Home Roost exit over the
Patron. These patches keep bots moving now; the clean fix is in the graph (Interface request, W5 Bot AI log).

### D-AI-003 · 20/11/2026 — Scored buying samples the listed items and only trades up
**Decision:** candidates are the items a hero's `ItemScores.base` lists (all 64 in round 0), affordable and buyable
(component discount, slots, four actives). `softmax(score / T)` uses an `exp` written in plain arithmetic (D-ARCH-021).
With every slot full a bot sells its lowest-scoring item only for a higher-tier item scoring at least 0.2 more, so it
never churns. Situational picks get +0.15 while the enemy flock fields an archetype named by the pick's condition
(`data/ai` CONDITIONS). Round-0 `BUILDS` live in `src/sim/data/builds.ts` (Bot AI until W6). AP follows GDD §11.4
exactly: the ultimate's tier when affordable, else T1s in the §11.5 priority, then T2s, then T3s.
**Why:** listing candidates through `base` lets a Build Lab table narrow the choice (QA's two-candidate test), and
trading up a tier with a margin is the smallest rule that ends churn while builds keep varying.

### D-AI-004 · 20/11/2026 — Human-like aim
**Decision:** on a new target a bot waits its seeded reaction time (±25%, halved for non-heroes), flicks at 2.5× its
tracking rate with an overshoot of 1.5 deviations, then tracks through a first-order filter with the GDD §11.2 time
constant. A wandering error is redrawn every 0.45 s (std. dev. = static error + error per m/s of crossing speed;
vertical 0.6 of horizontal) and eased toward. Each `weapon.fired` raises its pitch 0.25° for tracking to pull back.
It leads projectile guns by 50/80/100% of flight time, aims at the head in 0/25/60% of engagements, and fires when
its crosshair is within 3° (plus the target's angular size) of where it means to aim.
**Why:** the GDD gives the parameters; the error, flick and kick give them a human shape without sim shortcuts.

### D-AI-005 · 20/11/2026 — Tower reflexes and siege windows
**Decision:** a bot an enemy tower targets steps out of its reach at once (it re-decides that tick). It doesn't start
or keep a hero fight inside an idle enemy tower's reach (except an Egg carrier, or a nearly dead hero for Raptor). A
tower busy with the bot's own fledglings drops out of its fight score and becomes its top target (above pokes and the
enemy wave). Bots stand in a tower's reach only while it is busy with their wave.
**Why:** the first 25-minute trace (seed 1) had towers dealing 36,000 damage to heroes and scoring 26 of 45 hero
deaths; with these rules a 40-minute trace (seed 2) had towers scoring 6 of 35. "Never stands in enemy tower range unless..." (§11.3) needs a reflex, not a decision interval.

### D-AI-006 · 20/11/2026 — Bots pick implemented heroes; the AI budget is a quarter of the tick
**Decision:** `pickBotHero` follows §11.6 (support, tank, gun carry, area control, then any archetype the flock lacks)
among free heroes with `implemented: true`, falling back to any free hero. The AI's budget is 0.25 ms of the 1 ms tick
with 12 bots, measured by `src/sim/ai/ai.perf.test.ts` with a second AI system on a copy of the context (own RNG streams
and bus), so timing doesn't change the match.
**Why:** hero select offers only implemented heroes, and a bot playing a stub kit isn't a fair opponent. A shadow
system times the AI alone in a live fight without instrumenting core.

### D-AI-007 · 20/11/2026 — Bots stand still on maps without lanes
**Decision:** on a map with no lanes (the `arena` test map) the AI creates no bots, so bot heroes stand idle as the
W1 stub did. Play, Practice and the sandbox never put bots on the arena; only tests do.
**Why:** physics' `bench` (controller.test.ts) and the ability sim tests place an `'easy'` bot as a stationary target;
once bots acted, two dash tests failed. Those tests belong to other owners; `'dummy'` is the controller for a target
(Interface request), after which this rule can go.

### D-AI-008 · 20/11/2026 — From 20:00 the flock groups on one lane; the base is sieged from the siege proof's stands
**Decision:** from 20:00 (or with Rekindle) every bot plays its flock's push lane: the lane with the fewest enemy lane
towers left, then the weakest of them (ties: Riverbank, Hedgerow, Pinewood). With that lane's towers down, bots siege
the Shrines and then the Patron from the sightlines the siege proof uses (`data/ai` SIEGE, through the Riverbank gate),
closed in to their gun's range. Hunter and Raptor parry a seen heavy wind-up within 6.5 m in front of them, 20% and
60% of swings, decided once per swing (GDD §11.2).
**Why:** pairs pushing their own lanes broke every Hawk (115 of 120 over 20 matches) but rarely a Heron (21), and no
match ended by 60:00. Grouping is GDD §11.3's sieging rule and the cheapest lever on that stall.

### D-BUILD-011 · 20/11/2026 — preview-regressions runs in the serial e2e project for now (integration)
**Decision:** `e2e/preview-regressions.spec.ts` joins audio and result in the `serial` Playwright project: one worker,
after the parallel suites. Its timeouts are unchanged.
**Why:** since the Rendering merge a page load takes about 4 s, and its side-button test chains four loads inside 30 s;
it passes alone (5 of 5) and timed out in two of three full runs beside three other browsers. The fix is the
renderer-ready hook (Architect, then Rendering); that round moves the spec back to the parallel project.
### D-BAL-001 · 20/11/2026 — Build Lab model: a Bayesian logistic model of the result, centred on the designer prior
**Decision:** per hero, an L2-regularised (Gaussian-prior, MAP) logistic regression of its flock's result on what the
hero held: `logit P(win) = a + b·spend + Σ β_i·x_i + Σ δ_{i,phase bought}·x_i + Σ γ_ij·x_ij`. `x_i` is the share of
the match item i was held (purchase to sale, to the upgrade that consumed it, or to the end), so early buys weigh more
(D-EP-036's purchase-time weighting); `x_ij` is the share two items were held together; `spend` is Seeds held in items
(so β is value beyond price, not "rich heroes win"). Priors: `β_i ~ N(c·(base_i − mean), 0.5²)`, `δ ~ N(c·phase, 0.25²)`,
`γ ~ N(0, 0.25²)` for the 150 most co-held pairs held together in 8+ games; `c = 0.5` log-odds per score unit. Scores
out: `base = mean + β/c`, `phase = δ/c`, `synergy = prior synergy (component chains) + γ/c` in both directions; with
no data the output is the round-0 prior exactly. Every round refits all training matches so far against the same
round-0 prior (no double counting). The inverse Hessian at the optimum (Laplace) gives each score's CI. An undecided
match scores `σ(10·ln(own net worth / enemy net worth))` (a 10% lead is 0.72). Recommended cores are greedy on the
learned scores: four T1 early, four T2–3 mid, three T4 late, synergy and chains counted, at most four actives.
Situational picks stay the designer's until the model has enemy-flock terms.
**Why:** the user asked for item value per hero conditioned on items owned, and bots that sample varied but
synergistic builds; a prior-centred model gives sensible scores at any sample size, moves only where the data is
strong, and its posterior covariance is the confidence test D-EP-037 asks for. Controlling for spend stops the
"winners buy more" confound from ranking expensive items first.

### D-BAL-002 · 20/11/2026 — Build Lab rounds, exploration and the convergence tests
**Decision:** round R plays seeds `R·1,000,000 + 1…N` with round R−1's scores (round 0 = `src/sim/data/builds.ts`).
Each flock independently buys at random with probability `max(0.1, 0.3·0.7^(R−1))`, else from the scores at temperature
`max(0.5, 0.8^(R−1))`, drawn from the stream `createRng(seed, 'buildlab')`; the random flocks are both exploration and
the random baseline. Hard (Raptor) bots by default (D-EP-043). Held-out duels (`--duel prev|random`, seeds +500,000)
play round R at temperature 0.5 against round R−1 or random buying, sides alternating by seed. The lab stops only when
all hold, and never under 1,000 training matches: (1) split-half: every hero's base-score Spearman ρ between odd and
even seeds ≥ 0.8, over items it bought 5+ times in each half; (2) no core changes by more than one item from the
previous round; (3) ≥ 90% of every hero's greedy picks are settled (lead over the runner-up > 1.96·SE, or 1.96·SE
under 0.05, a known tie); (4) both duels show the newest scores better at p < 0.05.
**Why:** D-EP-036/037's rounds with decreasing exploration and its three tests, made into numbers a script checks.

### D-BAL-003 · 20/11/2026 — Balance evidence: what is measured and what gets flagged
**Decision:** per match the lab records picks, every purchase and sale with its second, unlocks and upgrades, the winner
and length, per-hero telemetry, damage to heroes by source (gun, abilities, melee, items) and per ability: casts, damage
to heroes and to others, killing blows and kill participation (the ability hit a hero its flock killed within the 12 s
assist window), from bus listeners on `sim.ctx` (read-only; the hash is unchanged, `match.test.ts`). The report flags,
for review only: heroes whose result CI excludes 0.5 (20+ games); abilities with ≥ 50% of their hero's damage to heroes
(dominant), under 0.3 casts a minute after unlock (0.05 for ultimates), or a damaging ability under 3% of the damage and
under 10% kill participation (tiny effect). Abilities that deal no damage are "utility: value not measured" until
healing, shields and crowd control carry an ability id.
**Why:** D-EP-043/045 ask for per-ability value and outliers in both directions; Stage 4 only reports them, and Stage 5
checks each against bot competence and ablation before changing anything.

### D-BAL-004 · 20/11/2026 — Build Lab mechanics: one process per match, resumable files, tests outside the unit run
**Decision:** `tools/buildlab/run.ts` forks one worker per match (`--parallel`, default half the logical cores), and the
parent writes each compact record to `out/buildlab/round-R/matches/<seed>.json` atomically; a rerun skips seeds already
written, so a stopped run resumes. Wall-clock times go to `timings.jsonl` and `runs.jsonl`, never into records, so
reruns diff clean. Learning rewrites `round-R/learned.json`, the generated `src/sim/data/learned/builds.ts` (typed
`BuildData`, no dates, header with round, matches and seed ranges) and `docs/balance/report.md`. The lab's tests run with
`npx vitest run --root tools/buildlab` until Build & Tooling adds `tools/**/*.test.ts` to the unit run.
**Why:** a crash or a leak stays in one process, a usage stop loses at most the matches in flight, and the outputs are
regenerable from the records alone.

### D-EP-049 · 21/11/2026 — Build Lab Phase B: faster matches and a lower-variance measure before the long run
**Decision:** Phase B (the long run of D-EP-036/037) starts once the match-ending fix and the W5a integration round are merged. Before it runs:
1. **Speed.** Profile the headless 12-bot match and speed it up. The pilot took about 100 s of wall clock per 20-minute match per process, so aim for 5× or better, with no change to rules or determinism.
2. **Measure.** Use decided matches, plus a lower-variance per-hero contribution measure. Judge whole archetype cores and builds against a practical margin (about 2 percentage points of win rate), rather than separating single items 0.5 score units apart.
3. **Size.** Run as many matches as the convergence tests need. The pilot estimates up to about 8,000 at the old measure, which is within the 10× the user allowed. Run them in overnight batches at most 6 processes wide, on the separate simulation track (D-EP-044), so no stage waits for them.

**Why:** the 108-match pilot settled every hero's core between rounds, but item ranks agreed only at ρ 0.71 between halves, and no pick was settled by its confidence intervals.

### D-ARCH-029 · 21/11/2026 — An incremental spatial hash: an entity touches the cells only when it changes cells
**Decision:** every entity keeps a stable slot in the spatial hash. The rebuild walks the store's entities beside the
last rebuild's slots, both in ascending id order, and touches the cells only for an entity that spawned, despawned or
now covers other cells; one that stayed in its cells (every tower, Nest and Feeder, sleeping camps, lying pickups,
and most movers from one tick to the next, with 8 m cells) just has its centre and radius updated. Comparisons are by
value, so nothing has to announce a change; input in another order is still right, only slower. Cell coordinates are
clamped to ±16,383 so a packed key stays a small integer (V8 hashes it without boxing a double; an entity past the
clamp lands in the edge cell and the exact sphere test still filters), and queries dedup with a per-slot stamp instead
of a `Set`. No contract change. Query results are identical, so hashes are unchanged (`npm run sim -- --seed 1
--minutes 3 --bots 12`: `c076003e96ac8a88` with the old hash and the new). A first version kept only structures as
still entries; this replaces it.
**Why:** the integration round measured the per-tick rebuild of 108 static Nests and Feeders as the largest objectives
cost. On a quiet machine (the only agent running, integrate/w5 4600955 merged), the objectives budget test itself, old
and new hash alternated three times: +0.200, +0.200, +0.211 ms → +0.142, +0.137, +0.142 ms against the 0.3 bound
("without" 0.34–0.43 → 0.30–0.36 ms/tick). Measured three other ways: (1) the spatial work alone on a recorded
objectives tick, old and new interleaved in one process: 86 → 18 µs with every objective live, 28 → 8 µs without (the
rebuild alone 65.5 → 8.1 µs); (2) the benchmark's own setup with four matches (old and new hash, objectives on and
off) stepped in interleaved 1 s chunks in one process: +0.161 → +0.102 and +0.161 → +0.108 ms a tick on the quiet
machine (medians of 49 chunks); (3) a CPU profile of the objectives-on and -off matches: the spatial hash is now about 1.5 % of the
objectives cost and world's vision pass about 80 % (follow-up). The budget test itself swings with machine load (its
"without" match read 0.33 to 3.7 ms/tick during this round), so its absolute bound is only meaningful on a quiet run.

### D-ARCH-030 · 21/11/2026 — Heals, shields and statuses carry the ability and item that caused them
**Decision:** `heal.applied` and `status.applied` gain required `ability` and `item` (as `damage.applied` has), and a new
`shield.applied` event reports each shield granted (source, target, full amount, absorbs, ability, item). Combat fills
them from the effect's cause; level-up heals carry nulls. The three emit sites and the one new emit are in combat's
files (mechanical, forced by the required fields), with a combat test that checks all three events.
**Why:** the Build Lab (D-BAL-003, D-EP-043) credits each ability's value; healing, shielding and crowd control could
only be credited to the source hero. The shield's value is reported as granted, not as absorbed: absorption by source
would need the damage pipeline to split `absorbed` per shield, which no one has asked for yet.

### D-ARCH-031 · 21/11/2026 — Staged start-up: the first screen before the world
**Decision:** `window.__perch.stage` goes `'boot'` → `'menu'` → `'world'`. `'menu'`: the sim, UI, input and audio are up
and the first screen (the menu, or a `?scene=` match's HUD) has drawn 3 frames over a sky-coloured page. Then the
deferred work queue (`app/stages.ts`, `deferWork(label, job)`) runs: jobs in order, one per browser task, each awaited
so a job can hand its work to a Web Worker (inlined with Vite's `?worker&inline` for `build:single`); each job's time is
a `perch:job:<label>` performance measure beside the `perch:boot`, `perch:sim`, `perch:menu` and `perch:world` marks.
`'world'`: the queue is empty and the full scene has drawn 3 frames. `__perch.ready` is true from `'world'`, so every
spec and the shots harness wait for what they waited for before. `startApp` resolves at `'world'` and rejects if a job
fails, so main.ts reports a renderer failure as before. Until Rendering and the Environment Artist queue their own
generation, the app makes the whole renderer (and VFX) the first job; once `createRenderer` is cheap, it moves back to
boot so the menu has its 3D backdrop at once.
**Why:** all of the page load came before the first paint. Production build, headless Edge, median of 5 loads, with the
old and the new `app.ts` on the same tree: on a quiet machine, first contentful paint 3.36 → 1.18 s, `'menu'` at 1.26 s,
`'world'` 3.71 s against the old ready at 3.60 s (three more frames and a task yield); on a loaded machine, first paint
10.7 → 1.5 s, `'menu'` 1.8 s, `'world'` 8.9 s against 11.7 s. The renderer job takes about 4.9 s (dev-server profile: environment layer 2.2 s, material generation 1.8 s,
blockout batching 1.4 s); it still holds the main thread, so a click on the menu waits for it until that work is
chunked or moved to a worker (follow-ups).

### D-ARCH-032 · 21/11/2026 — Wave 6 contract requests
**Decision:** INTERFACES §16. Accepted `AbilityUpgrade.channelS` (seconds added to the channel, replacing Hero B3's
`channelExtraS` value name). B3 was merged during the round, so on the EP's word the Architect made the switch:
abilities' `fold` adds it, the kit validator checks it at every tier, Cockatoo's Sulphur Shriek T2 and Kiwi's Burrow T1
use it, and `CHANNEL_EXTRA_VALUE` is deleted (behaviour unchanged; both suites pass). Dropped
`TetherEffect.breakDistance` as a Magnitude: Swan's Grace Link doesn't need it (Hero B3) and Hummingbird's hook covers
Nectar Sip.
**Why:** a typed field over a value name the framework reads (D-ARCH-027); a contract widening with no user is churn.

### D-ARCH-033 · 21/11/2026 — `__perch.hero` waits on the match fast-forward; frames pause while a session loads
**Decision:** the EP's stability blocker (`match.spec` and one `scoreboard-bar` case timing out on `__perch.hero`) is
not a view bug. The local hero is in `view.entities` on every tick: in Node over a 900 s idle Kingfisher match (seed 1,
11 bots, the e2e setup) and in the browser, polled every 100 ms through the switch and on each of the next 600 frames.
`__perch.hero` is null while the previous session (the menu) is still current, and Play's 12-bot match is fast-forwarded
before it replaces it: `?t=900` (match.spec) is 54,000 ticks and `?t=600` (scoreboard-bar) 36,000, which took 36–45 s
and 20–27 s here with the screen still on hero select, so a busier machine passes pickHero's 60 s wait. The failure
snapshot is taken after the switch, which is why it shows a live match. The app now draws nothing (no render, UI, audio
or VFX update) while a session is being created or fast-forwarded, so the sim gets the main thread: `?t=900` went to
26–30 s on the same loaded machine, and from 19.9–20.7 s to 18.4–18.8 s on a quiet one (old and new `app.ts`, two
runs each, no frame without the hero after the switch in either). `src/sim/index.test.ts` pins the invariant: the local hero stays in its own view every
tick through death and respawn.
**Why:** a fix at the root has to fix the cause that was measured. The fast-forward length and the wait are QA's
(follow-up); the sim's tick cost with 12 bots is Bot AI's and Systems'.
### D-AI-009 · 20/11/2026 — The flock commits to sieges, defends its base, and walks straight in
**Decision:** sim/ai decides sieges per flock (`siege` in src/sim/ai/index.ts). The flock commits every bot to its push lane after a team wipe (enemy down to 2), for 90 s after its Roc kill, with Rekindle, from 20:00 with two more heroes up, or from 25:00 (the late lever, D-AI-010) when not outnumbered by two. A first version waited while the Roc was awake; the Roc died in 0 of 20 matches, so that gate only delayed sieges and was dropped. It falls back at two heroes up, or when outnumbered by two. The target runs from the push lane's outermost enemy tower to the open Shrine nearest its gate, then the open Patron. While a target is Warded the bots escort their wave in behind its front (GDD §7.6); once it isn't, they stand where a ray reaches it, outside the Shrine pulse, and shoot it. Committed to an open base, a bot fights only heroes within 15 m, shoots others in range on the way, ignores fledglings, pods and Nests, and goes home only below 15% HP. Defence at home: when a seen enemy hero is within 40 m of an open Shrine or Patron, or 3 enemy fledglings are within its 30 m, the 3 nearest bots answer, or one more than the heroes inside (§11.3 Defend). Structures are known targets (map knowledge); a shot still needs a clear line.
**Why:** before this, 20 of 20 matches ran to 60:00. Bots reached the base rarely and left again, and they dropped any Shrine their flock couldn't currently see (most sit behind the base wall). Measured (4-seed runs): six bots with a 6v2 edge stood 115–150 m from the open target fighting in mid.

### D-AI-010 · 20/11/2026 — Matches end: two siege-wave fixes and a stronger late lever (acting for Objectives, D-EP-018)
**Decision:** three changes in sim/world and data/world, measured below:
1. **Siege waves assault.** A fledgling holding a slot in the queue behind the hold line now assaults open base objectives, as the one at the line already did. The assault scan skips neutral structures, which GDD §7.1 says fledglings ignore.
2. **Fallen fledglings recover.** A displaced fledgling can land just under a floor, find no ground below, and fall forever with its target and hold slot. Below `MapData.killY` it is put back on the ground under it.
3. **The late lever (§15.2, §15.4) at 25:00:** the Brood Ward is lifted (×1 instead of ×0.6), fledglings deal ×1.5 to structures (was ×1.25), and every structure takes +12% damage per full minute past the lever.
**Why:** (1) and (2) are bugs: measured at 40:00 on seed 1, 35 fledglings sat frozen in the queue in front of dead Wardens; at 38:00 on seed 3, 16 scrappers targeting a Shrine were at y −5,500 to −10,500. With them fixed (and D-AI-009), 4 of 4 matches still ran to 60:00. The GDD's own 35:00 lever (Ward ×0.6) didn't break the even-bot stalemate. With +5%/min from 35:00, 2 of 4 ended (49.7, 56.0). With +8%/min from 30:00, 8 of 8 ended at 42–58 min (median 52). With +12%/min from 25:00, 8 of 8 ended at 35–50 min (median 43). The growth weakens both bases alike, so the flock that presses wins, and comebacks stay possible (final 20 matches: the flock behind in net worth at 20:00 won 8 of 20). A 30:00 wave band (5 + 3) was tried and reverted: it slowed sieges, because it strengthens the defending waves as much as the attacking ones.

### D-AI-011 · 20/11/2026 — Ally casts: every kit's ally abilities get used
**Decision:** an ally-targeted ability or item active (Mended Song, Poise, Tide Turn, Rescue Call and the like) falls back to the caster when the data says so through `selfFallback` **or** `affects.self` (the framework honours either). Bots pick a beneficiary. For heals and shields it is the ally in combat, in range and in sight, with the lowest HP under 70%. For other buffs it is the ally in combat nearest an enemy hero; the bot itself is the fallback. Bots then turn the crosshair onto that ally (0.8 s at most) and press when it is in the 6° cone.
**Why:** the Build Lab pilot found that hard bots never cast Mended Song, Poise or Tide Turn. The cause: all three use `affects.self` while the bot required `selfFallback`, and bots never aimed at another ally at all, so no ally cast could land on anyone else.

### D-AI-012 · 20/11/2026 — D-AI-007 withdrawn: bots act on every map
**Decision:** the rule that kept bots idle on maps without lanes is removed; on the arena, bots behave as anywhere else (no nav graph: they steer straight).
**Why:** Physics' and the ability tests now use the `'dummy'` controller for targets (integration round, 95a54f2), which was D-AI-007's condition for going.
### D-EP-050 · 21/11/2026 — Stage 4 ships in two pushes: functionality first, art when done; no Stage 5
**Decision:** the user said art must not hold up pushes to `main`, and stability matters most. Stage 4 therefore ships
in two releases.

1. **Functionality.** All 24 heroes playable, matches that end, every Stage 4 system working, and bots that play every
   bird. Stability gates it:
   - the full check passes three times in a row, run serially;
   - every flaky test is explained or fixed;
   - 20 seeded headless matches end with a winner and no crashes.

   Art already merged and tested ships with it. Unfinished art waits, and a hero without its final model uses the
   default bird.
2. **Art.** The bird conversions, structures and creatures, and the environment's third pass, plus the Build Lab's
   learned builds if they have converged. Pushed when done, against the same stability bar.

After both pushes, work stops. Stage 5 is not started.

**Why:** "the art should not hold up pushes to main im more concerned about stability. dont start stage 5 when you are
done with stage 4, push to main when all functionality is added and push the art when that is done."

**Consequence:**
- In-flight art branches merge only after Release 1 is cut.
- Ability-balance campaigns (D-EP-043) belong to Stage 5 and don't start.
- The Build Lab's Phase B finishes the Stage 4 recommended builds and may still run.

### D-EP-051 · 21/11/2026 — Functionality first: art pauses now, and its finished work ships in Release 1
**Decision:** refines D-EP-050.
- The six art agents wrapped up on 21/11: three bird batches, the B3 bird models, the structures and creatures, and the
  environment's third pass. Their committed, tested work merges into the Release 1 candidate.
- No new art work starts until Release 1 is pushed. The visual upgrade (Release 2) comes after that.
- Resources go to functionality and stability: matches that end, all 24 heroes, Architect W6, bot navigation and tuning
  for all 24, and QA's stability round.

**Why:** "get all functionality in before you start dedicating resources to the higher quality models and map
resources as long as it works and i can test it i want it in main, the visual upgrade comes after, but any work already
done on that should be included in the next push to main."
### D-HEROB-010 · 21/11/2026 — A tier lengthens a channel through the `channelExtraS` value
**Decision:** `resolveAbility` returns `channelS` = `def.channelS` plus the ability's `channelExtraS` value after upgrades
(`CHANNEL_EXTRA_VALUE` in abilities/kit.ts), and casting reads it. Sulphur Shriek T2 (+0.5 s, a fifth pulse) and Burrow T1
(+1 s) use it. **Why:** `AbilityUpgrade` has no `channelS` and contracts are frozen this wave. **Request:** a typed
`AbilityUpgrade.channelS` in the next contract round, then delete the value-name convention (as for `surface` and `steerDeg`).

### D-HEROB-011 · 21/11/2026 — A Burrow lasts as long as the channel of the ability that dug it
**Decision:** physics ends a `burrow` movement mode (running its `onEnd`) when the `ability` event with the mode's ability
id reports `end` or `interrupted`. Kiwi's Burrow is a 4 s channel plus a `burrow` mode with `allowGun` and `allowAbilities`
false (D-ARCH-016 meant exactly this), so a second press surfaces it and the eruption is the mode's `onEnd`. Underground is
a status of `invisible` and `intangible` (heroes never collide with each other, so that covers "no collision"); Ambush Pit is
a target dash under the same status. **Not built:** the dirt trail enemies within 10 m see (a Rendering and VFX cue).

### D-HEROB-012 · 21/11/2026 — Readings of the B3 text that the data cannot say exactly
**Decision:** (1) Harpoon Line's pull is the standard displacement arc, about 0.65 s for 15 m, not 0.5 s. (2) Plunder Shot
and Swan Song use a hook only for what a Magnitude cannot say: the shield goes to the caster when the bolt lands, and the
25% max-HP heal runs when undying expires. (3) Sulphur Shriek's stun counts pulses per channel in a hook (the third pulse stuns once).
(4) Probe is a 3 m, 30 degree cone (0.8 m wide at the tip). (5) Night Sense's reveal is an area tick that reveals enemy
heroes below 50% HP, refreshed every 0.5 s. (6) Lake Glide removes slows every 0.5 s for its duration and gives allies
within 6 m the speed as a refreshed 0.55 s statMod; T3's "full +40%" is a second +20% statMod. (7) Grace Link's break
distance is the fixed 35 m; its T3 is a second charge, so each link ticks on its own. (8) Crest Flare's T2 +10 SP is a second statMod.
**Why:** each is the nearest data to the GDD sentence; tests assert the stated numbers.

### D-HEROB-013 · 21/11/2026 — Bots play the four birds with no change to data/ai.ts
**Decision:** bots classify each ability from its kit data (`useOf`), and `AP_PRIORITY` and the starter item scores already
held entries for all four, so no block was added to `src/sim/data/ai.ts`. `herob-bots.test.ts` runs a 6v6 bot match with all
four and checks each casts. **Why:** a per-hero block would only repeat what `useOf` derives.

### D-QA-014 · 21/11/2026 — A slow tier: `*.slow.test.ts`, run by `npm run slow`
**Decision:** `tests/rules/bot-shopping` (20 seeded four-minute matches, 696 to 1,090 s) moved to
`tests/rules/bot-shopping.slow.test.ts` and is on. `npm test` and `npm run check` skip `*.slow.test.ts`;
`vitest.slow.config.ts` runs them one file at a time. It is seeded and deterministic, so it cannot flake: run it once per
release candidate and after any change under `src/sim/ai`. **Why:** same power (20 matches decide the Jaccard and
synergy claims), no cost in the three-run gate. A parallel rewrite would have cut maybe 3x and added worker plumbing.

### D-QA-015 · 21/11/2026 — `npm run check -- --release`: the gate's run
**Decision:** the same six serial steps as `check`, with fixed workers (4 for unit tests, 2 for browser suites; override
with `PERCH_TEST_WORKERS` and `PERCH_E2E_WORKERS`) instead of core-count-derived ones. The Stage 4 gate is three of these
in a row. **Why:** the default adapts to the cores, so a busy machine gave a different run each time.

### D-QA-016 · 21/11/2026 — The audio live-context test was the machine's clock, not the code
**Decision:** `e2e/audio.spec.ts` "live context" read the analyser once, 400 ms after the sound was scheduled. A live
`AudioContext` runs on the audio device's clock, which lags the wall clock on a busy machine (probe: 0.08 to 0.24 s of
audio time per 0.5 s of wall time), and the sound starts a 0.25 s lookahead after scheduling, so the read landed before
it. The test now watches the analyser for up to 8 s and passes at the first sample over 0.005. The audio code is fine:
the same page produces a full-scale oscillator through the same device. **Why:** a fixed wait on a device clock is a race.

### D-QA-017 · 21/11/2026 — Flake fixes: wait for the settled state, never a longer timeout
**Decision:**
- `draw-budget`: for 1 to 2 s after a scene opens, a frame draws up to 50% more triangles than it settles to (lane/low
  about 390k falling to 257k, whatever the load). The spec waits for 30 consecutive frames within 3% before it samples.
  The transient itself goes to Rendering.
- `preview-regressions` "binds side buttons": five page loads, two of them full lane and blockout scenes. It only needs
  history entries, so it uses menu scenes (`?scene=menu&h=1`, `h=2`).
- `scoreboard-bar` dead bird: no longer waits up to two minutes of wall clock for a bot to die. Node steps the same
  seed-1 match (`matchConfig`, `sim.step()` as the fast-forward does) to the first death, and the browser opens at that
  second.
- Nothing else was loosened. **Why:** each was a race on how fast the machine is, not a bound that was too tight.

### D-QA-018 · 21/11/2026 — Release 1 gate coverage, the 20-match run and the soak
**Decision:**
- `e2e/all-heroes.spec.ts` starts a Play match from the menu for every hero whose registry `implemented` flag is on, and
  checks 6 + 6 portraits, the pick on our side and two sim seconds with no page error. Hero B3 birds join automatically.
- `npm run release-matches` (`scripts/release-matches.sh`): seeds 1 to 20, up to 60 simulated minutes, `--bots 12`, 3
  processes; passes only with 20 completed, 0 crashed and a winner in every match.
- `npm run soak -- --minutes 30` (`tools/soak.ts`): one real Play match in Edge, a sample every 10 s of heap (after a
  forced GC), frame time and tick. Fails on a page error, heap growth over 2 MB/min across the second half, or a
  last-quarter p95 frame time over 1.5x the first quarter's.

### D-ENV-006 · 20/11/2026 — Camera clearance and fade for visual-only dressing
**Decision:** leaf clumps, cards and forest-edge trunks are not generated inside a cylinder round each spawn and shop (radius: longest boom + shoulder + 2.5 m; 9 m tall). At runtime the layer's two materials (library clones with one added chunk) discard fragments within 1.0 m of the camera, widening to 1.4 m at the end of the boom, along the view line, with a dithered rim. The layer adds no collision, so anything there is dressing the camera can pass through. No new renderer hook: each batch's `onBeforeRender` aims the fade.
**Why:** the player's first sight was a wall of leaves at the Dawn spawn. Clearance fixes the spawns; the fade stops it recurring anywhere.

### D-EP-052 · 21/11/2026 — Stage 4 Release 2, the visual upgrade, starts
**Decision:** after Release 1 was pushed, the user chose "Start visual upgrade". Release 2 brings every bird,
structure, Patron, unit and creature, and the map, to the D-EP-047/048 bar (brief `docs/briefs/W7-visual.md`):
- four bird batches (D to G) cover the 16 birds still on old or default models;
- one artist covers structures and creatures;
- the Environment Artist does the third pass, including load time and memory;
- Rendering fixes the triangle spike at scene open.

The Build Lab's Phase B (D-EP-049) runs on the simulation track, at most 4 processes wide.

Release 2 ships against the same stability bar as Release 1. No Stage 5 work follows (D-EP-050).

**Why:** the user's choice after Release 1.

### D-EP-053 · 21/11/2026 — Lanes rework and the zipline start come before the remaining art
**Decision:** the user's feedback on Release 1 adds functionality, which comes first (D-EP-051):
- every lane gets a bridge;
- lanes stop being flat and become isolated from each other;
- each hero is assigned a lane and starts the match riding that lane's zipline.

The Level Designer reworks the lanes (`docs/briefs/W8-lanes.md`). The Architect adds lane assignment and the zipline
start (`docs/briefs/W8-start.md`).

The Environment Artist pauses lane-area dressing until the new layout lands, and continues only the layout-independent
work: memory, deferred generation and interiors. Bird and structure art carry on, because they don't touch the map.

These changes, the Practice Swap bird fix and finished art ship together in the next push, against the same stability bar.

**Why:** "the lanes are too flat look back at the video references each lane should have a bridge on it, and its too
open the lanes should be more isolated, and you should be assigned a lane at the start of the game and put on the
zipline".
### D-RENDER-018 · 21/11/2026 — The scene-start triangle transient was a negative first frame dt
**Decision:** the app clamps each frame's `dt` at zero (`app.ts`), and the camera's `approach()` moves toward its goal by
at most |step| and clamps its `dt` at zero (`camera/index.ts`); both are one-line changes made for the Architect and
Camera & Input on the EP's routing. The renderer's dev counters (`__perchRender.info()`, `budget()`) report the last
completed frame, so one-off bakes between frames (portraits, the environment map) never count against a frame.
`e2e/draw-budget.spec.ts` records every rendered frame from the first again (an init script) and applies its ceilings
to that peak; the settling wait of D-QA-017 is gone.
**Why:** the first rendered frame's requestAnimationFrame timestamp marks the start of its frame, which came before
`last = performance.now()` was taken after start-up, so `dt` was −0.247 s. `approach()` with a negative step moved away
from its goal: aim zoom went to 1.41 and the dash kick to 6°, so the scene opened at a (90 + 6) × 1.41 = 135.4°
horizontal FOV and eased back over the next frames (1–2 s on a loaded machine). Every layer drew about 40 % more
(lane/Low 358k falling to 255k on b4eeabf). With the two lines applied to b4eeabf the first world frame is 263k and the
next 255k. The staged start-up (D-ARCH-031) happened to absorb that frame before the renderer existed, which hid it on
`integrate/w5`; it would have returned once `createRenderer` moves back to boot, and the negative `dt` also reached rigs,
VFX and audio.
### D-BAL-005 · 21/11/2026 — Build Lab Phase B: a contribution measure calibrated on real wins, cores judged at 2 points
**Decision:** for D-EP-049, replacing D-BAL-001's outcome and D-BAL-002's tests:
- **Decided matches only** (60:00 cap; an undecided match is dropped and counted in the report).
- **Contribution.** A logistic model of the winner on the flocks' differences in stat shares (Seeds, damage to heroes,
  damage to structures, kills, deaths, assists, healing and shields given), refitted every round on all decided
  matches. A hero's contribution is `c = Σ w·(its share − 1/12)`, in win log-odds: a flock's contributions minus the
  enemy's are exactly the model's log-odds, so `c` is calibrated on wins and ×25 reads as win-rate points.
- **Item model.** D-BAL-001's features with `c` as a Gaussian outcome (noise variance estimated from the residuals),
  plus a shared "average item" term, so an item without data is assumed average for its price plus the designer's
  offset, not worth exactly its price. Priors: 0.1 log-odds per score unit (≈ 2.5 points for an item held all match),
  `σβ` 0.2, `σδ` 0.1, `σγ` 0.02 for the 150 most co-held pairs held together in 30+ games.
- **Convergence**, all of: (1) ≥ 1,000 decided training matches; (2) every core settled: its items and ≥ 75% of its
  alternatives held in 30+ of the hero's games, and no explored one-item swap has a 95% upper bound on its gain of 2
  points or more; (3) the build fitted on each half (odd/even seeds) is within 2 points of the full build; (4) the
  previous round's build is within 2 points of the new one; (5) duels: the newest scores beat random buying by wins at
  p < 0.05, and are not worse than last round's by 2 points at 95% on stats-predicted wins.
- **Rounds** of 200 hard-bot matches, 4 wide; a quarter of flocks buy at random every round (exploration and the
  baseline); temperature `max(0.5, 0.8^(R−1))`.
**Why:** D-EP-049 asks for decided matches, a lower-variance per-hero measure and whole cores judged at about 2 points.
A win says little about one hero's items (a logistic model gets at most 0.25 of information per game); the
contribution carries `4/σ²` times as much (the report prints the measured σ). Requiring the newest scores to beat
last round's significantly contradicts convergence (they become the same), hence non-inferiority. A pair synergy
prior wider than 0.02 makes every swap's interval include several points of pure prior uncertainty.

### D-BAL-006 · 21/11/2026 — Match speed: no hash-identical 5× exists; the measure is the lever
**Decision:** the lab changes no sim code for speed. A CPU profile of seed 1 (53.5 min, 192,528 ticks, hash
`86bb3ec480fec522`) is flat: the heroes' Rapier character controller 20%, Rapier ray casts 11% (vision line of sight
6.4%, projectiles 2%), world 29% (vision 11%, fledgling steering 6.6%, towers 4.8%), AI 15%, combat 9%, spatial
queries about 9% (tower target scans 3.3%), module loading about 3%; no system above a fifth, and the largest are WASM
physics calls whose results define the hash. Candidates, each small and in another owner's code: a cell index for
`tryClimb` (a linear scan of every climb per hero per tick, 2.3%, Character Controller), tower target scans (3.3%,
Objectives), fledgling steering and unit ground probes (about 10%, Objectives and Character Controller), and a
persistent pre-bundled lab worker (about 3%, Build Lab). Together they come to well under 2×.
**Why:** D-EP-049 allows no change to rules or determinism; 5× would need the sim to compute less (bot decision
cadence, vision cadence, physics), which changes matches. The lower-variance measure (D-BAL-005) cuts the matches
needed by far more than 5×.

### D-ARCH-034 · 21/11/2026 — Core assigns every hero a lane at match start
**Decision:** `createSim` assigns lanes before it spawns the heroes (`core/lanes.ts`, pure) and stores them as
`HeroInfo.lane`, shown as `HeroView.lane`; both are absent on maps without lanes. Per flock: an even split over the
map's lanes (two each for six). The human, if any, takes the first lane of a seeded shuffle. Then every split of the
bots is tried (at most 3^5) and the cheapest wins, where a pair in one lane costs 10 for two of one archetype and 3 for
two frontline or two backline birds (`LANE_PAIR_COST`, frontline = tank, skirmisher, assassin). Ties go to a seeded bot
order. The streams are `createRng(seed, 'lanes/<flock>')`, outside `ctx.rng`, so nothing else's draws move. Bot AI's
`assignLanes` now reads `HeroInfo.lane` and only works out the near side and the roamer within each lane (the first
bird, the human first, holds; the second roams). Its old two-by-two order remains the fallback for heroes without a
lane.
**Why:** the user asked to be "assigned a lane at the start of the game" (D-EP-053), and the brief asks for it to be
deterministic, balanced and part of the sim state. Exhaustive search is tiny here and, unlike a greedy pass, never
leaves an avoidable pair of supports. Lanes are sim state because physics (the start), bots and the HUD all read them.

### D-ARCH-035 · 21/11/2026 — The zipline start: every hero begins riding its lane's Updraft
**Decision:** `SimOptions.laneStart` (default: as `structures`, so Play, `?scene=match`, the CLI, release matches, the
Build Lab and the soak all have it). When physics adds a hero at tick 0 with a lane, and its controller isn't
'dummy', it puts the hero on that lane's cable at the station nearest its own spawn, read from `MapData.updrafts`
(so the Level Designer's lane rework flows through), heading for the far end, with no mount ticks and the ordinary ride
rules from the first tick. Respawns (`reseat`) are on foot. Off: `?scene=lane` and the replay (router, the browser
suites and the siege-proof Owl start from the base), the test sandboxes, the siege-proof test and one on-foot physics
fixture; `?zipline=0` keeps Play on foot for the browser suites that walk or shop from the spawn (`play.spec`,
`match.spec`). The HUD shows "You're on <lane>" for 5 s on entering a match, with how to drop off while riding, and the
minimap draws the lane opaque over a white glow for the first 30 s (pure helpers `startLane`, `laneBanner`).
**Why:** the user's words, "put on the zipline". A default that follows `structures` gives every real match the new
start without touching Build's tools, and the fixtures that place heroes themselves opt out in one line each. Dummies
are training targets that never act, so they stay put.

### D-LEVEL-010 · 21/11/2026 — Lanes rework: bridges, height and isolation (D-EP-053)
**Decision:**
- **Bridges.** Each lane has bridges that are walkable on top, reached by stairs, with the lane running beneath.
  - Hedgerow: a 6 m bridge between its widened balconies at z ±20.5, and the rune bridges, now with rails and piers.
  - Pinewood: the rope walkway, now with rails, and the rune bridges.
  - Both side lanes' first legs: a 7.5 m bridge from the outer walkway to a wall-walk.
  - Riverbank: a 6 m bridge at z ±96 with a stone abutment.
  - Hedgerow and Pinewood have 5 crossings each, Riverbank 2.
- **Height.** The side lanes' first legs climb a 3 m causeway (s 14–58). Riverbank drops into a 2.5 m cutting between
  its gate and its Heron.
- **Isolation.** Lanes are walled off from each other:
  - a gate lodge on the base-wall strip;
  - Granary Lane closed at the Riverbank by the bridge abutment, and turned north through a 3 m alley to Lantern Row;
  - lane and back doors of terrace houses staggered 3 m apart;
  - Pinewood's timber stores under its west platforms;
  - staggered 3 m crate stacks in Lantern Row and Bell Street.

**Why:** the user, on Release 1: the lanes were too flat, each needs a bridge, and they were too open.

The reference frames showed:
- lanes as corridors walled by continuous 4–8 storey fronts, whose vistas end on buildings;
- heavy overpasses spanning the street at about 2.5 storeys;
- raised sidewalks and sunken stretches 2–3 m off the roadway, joined by stairs;
- no view of the next lane except at junctions.

### D-LEVEL-011 · 21/11/2026 — Updraft cables keep their line where the lanes rise
**Decision:** cables and stations follow a lane's corners only (`corners2d`), at 12 m over its base level. They are
the same as before the rework: 9 m over the causeways and 14.5 m over the cutting. Every bridge keeps its 1 m rail
under the rider's 3 m clearance.

The Riverbank rise is a cutting, not a rise, and it sits between the gate and the Heron because:
- the Heron-to-Hawk stretch stays level: the market, the lane fights, and other owners' tests stand there;
- the siege-proof Owl's view of the gate stays open.

**Why:** the zipline start uses these anchors (D-EP-053). Riding stays at its speed, because a cable that climbed
would cut the horizontal speed.

### D-LEVEL-012 · 21/11/2026 — Isolation is a measured rule
**Decision:** `lanes.test.ts` casts sight lines between eye points on every lane:
- every 2 m along each lane, five across its width, 1.6 m over its surface;
- every solid prim blocks except the shot-window fillers;
- the test fails on any line into another lane.

Two zones are designated crossings: lines crossing the centre (Perch Road, the Hollow and the rune bridges, all on
z = 0), and the gate aprons (|z| ≥ 108), where the three lanes leave one wall.

The same file checks that every lane has at least two bridges and that its surface varies by 2–6 m.

**Why:** the brief asks for measured tests of all three requirements.

### D-EP-054 · 11/12/2026 — Closeness to the reference is the priority
**Decision:** the user's priority is now "make it as close to deadlock as you can that is the priority, in aesthetics
gameplay and functionality".
- PERCH matches the reference game's mechanics, systems, pacing, feel and production quality as closely as possible.
- The D-EP-002 boundary stays: no names, characters, art, music, sounds, UI art or exact map layout copied. "Close in
  aesthetics" means the same quality bar, readability, mood and density in PERCH's own bird world.

**How:**
1. Finish the release checks on the current build and push it.
2. Run gap audit 2 (`docs/briefs/W9-gap-audit.md`).
3. Run the top gaps as parallel work packages, together with the paused art: Swan, Kiwi, creatures and lane dressing.

Work on pacing and feel that overlaps Stage 5 (match length, time to kill) is included where it serves closeness.
### D-DIR-017 · 12/12/2026 — Pacing targets come from the reference's own scoreboard
**Decision:** for D-EP-054 the economy and power curve are judged against the reference's measured curve, start purse
included, not GDD §8.10: per-hero net worth 1.7k at 3:00, 8k at 10:00, 15k at 16:00, 25k at 24:00, 33k at 30:00
(±15 %), level 3, 13, 19, 27 and 32 at the same marks (±2), max HP ×2.0 at 10:00 and ×4.8 at 30:00, and a match of
33–40 minutes decided by the Patron. They are measured as medians over 20 seeded normal-bot matches. The gap audit
(`docs/reference/gap-audit-2.md`) ranks the work and splits it into nine packages.
**Why:** the V6 top bar and level badge give a clean curve for one 33-minute match, and V1 agrees within 15 %. PERCH
runs at about a quarter of it at every mark (seed 3 on f3ce867), which no other gap outweighs.

### D-EP-055 · 12/12/2026 — Blue hour replaces golden hour; gap-audit decisions
**Decision:** following D-EP-054 and gap audit 2 §6:
1. **Lighting.** A blue-hour (deep dusk) preset replaces golden hour: dark blue ambient, warm practical lights, and
   contrast that makes heroes and effects read. Style guide §10.1–§10.2 and §10.6 ("night is not in scope") are replaced
   by it, in WP-E (wave 2).
2. **The 25:00 lever (D-AI-010)** is removed by WP-A2 once the economy and tower pacing end matches on their own (D-DIR-017).
3. **Net worth** on the top bar includes the starting purse, as the reference does (WP-D).

The packages run in two waves (`docs/briefs/W10-packages.md`): gameplay and functionality first (D-EP-051), then lane
dressing, light and effects, and characters.

**Why:** the reference videos are all night or deep dusk, and the user's priority is closeness in aesthetics as well as
gameplay. The pacing targets come from the reference's own scoreboard.

### D-ARCH-036 · 12/12/2026 — The pre-match, and a start ride that stops by the rider's own Hawk (WP-B)
**Decision:**
- **Pre-match.** `SimOptions.prematchS` defaults to `PREMATCH_S` (30) when `structures` is on, otherwise 0. The clock
  starts at −prematchS and counts up, so `Clock.tick` and `SimView.seconds` are negative before 0:00 and every
  absolute schedule (`ticks(firstS)`) stays in match time. `SimView.phase` is 'prematch' below 0:00, then 'match'; the
  countdown for WP-D is −seconds.
- **What runs before 0:00.** Core runs only the ai phase, the command latch (look) and the items shop. There is no
  movement, casting, combat, world, income or levelling, and no spatial rebuild. Heroes stand at their Roost spawn,
  which is in the Roost's shop zone. Before 0:00 a bot only shops (`buyAt` starts at −∞). Its deciding and routing wait
  for 0:00, because running them while frozen sent side-lane bots off the cable at once. That is a small guard in Bot
  AI's `bot.ts`, flagged for WP-A2. Telemetry curves start sampling at 0:00, so `tools/pacing.ts` keeps its marks.
- **Launch.** At 0:00 physics puts every lane rider on its Updraft (D-ARCH-035).
- **The start ride stops** at the station by the rider's own Hawk (`MapData.structures` and the Updraft's stations,
  read through the map), and never past the cable's middle. Without a Hawk it stops at the middle. A hands-off bird
  is on foot behind its own Hawk at about 0:06 and alive there at 1:00 (tested on seeds 1 and 3). The audit's wording
  was "the first station past its Hawk". On this map the Hawk's station stands 6 m on the gate side of the Hawk, and
  the next station is the middle, where both flocks would land together, so the rider stops at the Hawk's own
  station instead.
- **Dead birds trade** as at their own Roost (`items/index.ts` `shopZone`), for the death recap's shop button
  (gap #12, sim half).
- **On foot:** `?scene=lane`, the replay, `?zipline=0`, the test sandboxes and the on-foot fixtures set
  `prematchS: 0` with `laneStart: false`, keeping the old 0:00 start.

**Why:** the reference spends about 30 s in the base beside the shop and then zips everyone out. Its riders land in
their own half before any contact, whereas PERCH's start ride carried a hands-off bird to the enemy Heron to die at
about 0:20. A negative clock moves nothing that is scheduled in match time. Skipping whole phases, rather than adding
`tick < 0` guards in every owner's code, keeps the change in core.

**Open, for WP-A1:** the cheapest item costs 800 and the purse (`ECONOMY.startSeeds`) is 600. As things stand nobody
can buy in the pre-match, so "all 12 bots own an item at 0:00" and "buy an 800 item at −0:20" need a purse of at least
800. That is WP-A1's number to set. The sim test proves the mechanism with `startSeeds: 800`.
### D-QA-019 · 12/12/2026 — Staged start: specs wait for the stage they need; the load cost is routed, not hidden
**Decision:**
- `draw-budget` records frames only once `__perch.stage === 'world'` (the deferred renderer and environment jobs are done
  and the full scene has drawn); the first frames are the menu backdrop at a few thousand triangles.
- `options.spec` menu-only tests wait for the `menu` stage. A page load now takes about 15 s on a quiet machine (menu at
  2 s, then the `renderer` job 3.1 s and the `environment` job 7.3 s run as two long tasks that freeze the page), so the
  file gets the usual two-load `test.setTimeout(READY_TIMEOUT_MS * 2)`. The freeze itself, and a load time up from about
  4 s, go to the Architect and Rendering (the `menu` stage does not answer input while a job runs).
- `practice-swap` taps Alt+1 with a 50 ms hold. A 0 ms tap (the old call) reads as the player leaving the game and pauses
  it, because Alt's pointer-lock release arrives after Alt is up; nobody taps faster than 30 ms.

### D-QA-020 · 12/12/2026 — The full skin re-bake is slow tier; the quick run keeps a smoke bake
**Decision:** `skins.test.ts` re-baked every sculpted bird (21, 5 to 75 s each; the Cassowary alone exceeds 60 s even on a
quiet machine). The re-bake of all skins moved to `src/client/render/models/skins.slow.test.ts` (300 s each, about 9
minutes). The quick file keeps the committed-skin structure checks for every bird (four levels, within target, weights
sum to 1), a smoke re-bake of Swift, and the mesher tests (27 s). `npm run check -- --release` runs the slow file as its
own step after perf (`npm run slow -- skins.slow`); bot shopping stays a manual slow run. **Why:** a stale bake is worth
catching, but not in every unit run.

### D-QA-021 · 12/12/2026 — `match.spec` survives its hero being killed
**Decision:** the damage-number failure was a dead player, not the damage-number grouping, the 3.2 m boom or the zipline
(the failing screenshot shows "Respawning in 8" at 15:50; the run used `zipline=0`). An idle human walking the lane
against 11 bots can die, and a dead bird fires nothing. The spec now waits out the respawn and walks the lane again, up to
three tries. **Why:** the bots are stronger since Bot AI; the test must not depend on the human surviving.
### D-LEVEL-013 · 12/12/2026 — Lane frontage, roof drops and paving are measured rules (gap-audit-2 gap 4)
**Decision:** `lanes.test.ts` measures gap 4's acceptance on the Dawn half (Dusk is its mirror). The measured stretch runs
from the gate apron to the centre, less the rune bridges' crossing and Riverbank's span over the Hollow.
- **Frontage:** every 4 m along a lane, on each side, the tallest structure within 12 m of the lane's edge, measured
  over the lane's surface. Trees and stilts don't count. The median per lane must be at least 10 m. Now: Hedgerow 11.8,
  Riverbank 11.0, Pinewood 10.5.
- **Roof drops:** at least three walkable roofs per lane half, 8–12 m over the lane, with an edge within 8 m of the
  lane's edge and a nav node on top. Nodes exist only where bots can reach them both ways.
- **No plain wall:** no box standing on the ground beside a lane may be over 12 m long and 3 m tall unless it lies in a
  building that carries facade marks or openings.
- **Less lawn:** at most a quarter of the open ground between the side lanes' inner edges is grass. The ground there is
  now paved (`cellar.ts` PAVED), so lawns come back only as courtyard dressing.

The geometry that meets these rules:
- Hedgerow's flat terrace roofs are at 11 m, with a third row of window marks, and its steep fills at 12–13 m.
- The leg houses are 13–15 m, with a fourth by the Heron corner.
- Two 15 m houses rise behind the leg's wall-walk. The wall's lane face is now their ground floor of doors and
  shopfronts, and their runs stop short of the Weasel yard and the Heron corner.
- Riverbank's west front is 10.5–12 m: the Lantern Row block, the riverside block, a new riverside house and the
  Market Hall.
- Pinewood's west sheds are at 11 m. Its east side gets a timber store and three lofts, one of them a step up from
  the lookout.
- `marksOn` gives a window row to every storey whose window fits under the eaves.

**Why:** the audit's reference frames show 4–8 storey fronts and paved streets, where PERCH had 1–2 storey terraces,
long plain walls and lawns. The rules turn "closer to the reference" into numbers the next map change can't quietly
undo.

### D-RENDER-019 · 12/12/2026 — Start-up work runs in slices and workers; programs link before they are drawn
**Decision:**
- **Scheduler** (`app/stages.ts`, for the Architect): `deferWork(label, job)` is unchanged (a job may return a promise).
  `runSliced(steps, budgetMs = SLICE_MS)` runs a generator in slices of about `SLICE_MS` (40 ms), giving the page a
  task turn (`yieldToPage`, a MessageChannel task) between slices and awaiting any promise the generator yields (a
  worker's answer, a shader link). `runNow(steps)` runs the same generator at once: tests, a quality change, a later
  map. Usage: `deferWork('x', () => runSliced(steps()))`.
- **Textures:** the material library paints its layers in Web Workers (`?worker&inline`, up to 4). It is usable at once
  with 1-texel placeholder layers and swaps the real layers in at `lib.ready`; it falls back to main-thread slices.
- **Stepped builds:** the renderer (`createRendererAsync`, the app's `renderer` job), the sky, the anchor structures
  and the map layer (`blockoutSteps`, `CellBatch.buildSteps`, `bakeAOAllSteps`, `compactSteps`). The synchronous names
  (`createRenderer`, `buildBlockout`, `build`, `bakeAOAll`, `compactGeometry`) drive the same steps with `runNow`. The
  first map's job runs the Environment Artist's `buildEnvironmentSteps`, then the stepped dress, in one `runSliced`. A
  dress that a newer map overtakes gives way.
- **`relink()`** links every program the next frame needs off the main thread (`compileAsync`,
  KHR_parallel_shader_compile) and holds draws until they are linked. It runs at the first frame, after a map is
  dressed and after a quality change. Its keys match the frame's: the scene with the composer's target bound (the
  RenderPass draws into it, so no tone mapping), the post passes' materials (OutputPass's defines set ahead, a quad
  without normals), stand-in depth materials for shadow casters (drawn without fog) and a stand-in for the background
  box. Instance colours exist from the first instance added. Each program's first use (three's synchronous checks and
  uniform reads) then runs in relink's own task, not in the frame that uploads new textures and buffers.
**Why:** QA measured a 3.1 s `renderer` block and a 7.3 s `environment` block, with the menu frozen. CPU profiles
aligned to the long tasks showed four costs: texture painting 1.7 s, structure models 1.1 s, the map layer's AO bake
and weld 1.3–1.9 s, and 0.5–1.4 s of synchronous shader links in the first frames. The scene's compile had run
without the composer's target, so the RenderPass programs differed from it; the post, depth and background programs
were never compiled ahead. Measured on this machine (dev server, second load of a fresh browser, alternating runs):
- **Old path** (3361b95): two blocks, the renderer 2.4–2.5 s and the environment 4.8–5.0 s. World 8.0–8.3 s after boot,
  median 8.2.
- **This work with the old in-thread environment:** world 6.7 and 7.7 s.
- **Merged with the environment worker** (edb5590): no block in Rendering's code over 100 ms except the map's first
  frame, 95–119 ms, which uploads the map's vertex buffers (about 85 ms of `bufferData`). World 7.5–12.1 s, median 8.3.
  The environment job spends about 3.3 s awaiting the worker bake, then 1.9 s on the blockout, which needs the bake's
  `covered` list.
**Left, for other owners:**
- The first structure model takes 300–400 ms (the feather card atlas, `models/feathers.ts`) and an arch or statue
  110–130 ms (`models/structures.ts`).
- Pre-menu sim and navigation take 150–200 ms.
- The world time follows the worker bake. Posting `covered` first would let the blockout overlap the rest of the bake
  (up to about 1.9 s).

### D-RENDER-020 · 12/12/2026 — Blue hour, flying tracers and rimmed areas (WP-E: gaps 5, 6, 18)
**Decision:**
- **Light (gap 5, D-EP-055):**
  - The key is a cool, soft light from the bright south-western sky (#A9C2EA, 30°, shadows at 60 %). It is still
    the one shadow caster.
  - A blue hemisphere (#5C86B6 over #262C3A) carries most of the light. Fog is #2B3F63 and exposure 1.2.
  - The sky runs from deep blue overhead to a warm afterglow low in the south-west, with dark cloud bands warmed from
    below.
  - The material library scales the scenery's albedo to 72 % (`DUSK_ALBEDO`), so birds, structures and effects (none
    of them library materials) sit above it under the same light. Emissive windows and lanterns keep full strength.
  - Bloom threshold 2.2, strength 0.45; the split tone is cooler in the shadows.
  - Style guide §0, §10.1, §10.2, §10.5's value bands and §10.6 are rewritten. V6 `t07140` is the lighting target.
- **Effects (gap 6, G16, G17):**
  - A gun tracer is a 0.03 m core (about 3 px at 10 m) and 2.2 m long. It flies from the muzzle to the hit at
    260 m/s with a 7 m trail at 30 %. It replaces the full-length beam that faded where it stood.
  - An area is a ground footprint at most 25 % strong plus a thin bright rim in the friend-or-foe colour: an open band
    layer for round areas, edge strips for boxes and cones. The 3 m standing volumes are gone.
  - The chimney shimmer adds light only at its silhouette. Its face-on body was the tall pale bars in the ride view.
  - A hit flash is capped at a 1 m radius. A struck structure had flashed a white sphere its own size (6 m for a
    Hawk) over the middle of the view.
- **Team readability (gap 18):** no rendering change. On the capture of a 3v3 at 15, 40 and 80 m, every enemy carries
  the red outline and occluded allies the teal x-ray at all three ranges. The build has no overhead bars or names to
  retune; those would be UI (WP-D).
**Why:** every reference video is night or deep dusk. Measured on the WP-E captures (`out/wpe-capture.ts`, eight lane
views, a 3v3 on the river lane in the pre-match, the Practice Hub, the start ride):
- **Environment mean value:** 0.18–0.47 before, 0.14–0.27 after on the dressed map (target ≤ 0.35).
- **Birds against the background behind them:** 1.07–1.44× before (40 m failed), 2.4–3.0× after (target ≥ 1.2×).
- **Lit windows:** 38–40 % of windows, from the Environment Artist's generator (target ≥ 30 %).
- **Areas:** the Briar Patch went from a pale slab over about a quarter of the screen to a ground rim.
- **Ride:** no element inside the central 50 % is over 3 px wide.
### D-BAL-007 · 12/12/2026 — WP-A1: the economy and power curve follow the reference's scoreboard (D-DIR-017)
**Decision:** measured with `npx tsx tools/pacing.ts` (20 seeded normal-bot matches, medians per hero at the D-DIR-017
marks, start purse included; also gun time-to-kill per archetype pair against feel-reference §6):
- **Purse 800** (was 600): the cheapest tier-1 item is 800, so every bird can buy one in the 30 s pre-match, as in the
  reference; tier-1 prices stay. Sim net worth still counts only earned Seeds (levels come from earnings), so the UI
  keeps adding the purse on the top bar.
- **Income about ×4:** fledglings 120 / 150 at 0:00 (were 40 / 50), growing 10% a minute to a cap of ×3 at 20:00; passive
  3 Seeds a second from 1:00 (was 1 from 0:30); hero bounty base 480, streak 240 a kill to 1,440; tower bounties ×3
  (×4 overshot the curve after 20:00, when towers fall); Thicket
  creatures, Nest sprigs, Bell Feeders, the Roc and Embers ×4.
- **Levels:** the same quadratic with base 460 and growth 18 (was 400 and 50), so the reference's net worth lands
  within two levels of its level at every mark; the cap rises from 30 to 36. AP comes with levels up to 30 only, so
  the 32-AP total is unchanged (G25).
- **Growth per level:** max HP ×1.22 (about 7% of base), weapon damage +16% (gun carries +13%; were 3% and 4%: their
  items already carry them, and at +16% they killed tanks in half the window),
  Song power +5 (was +1), melee +6 (was +3), so gun time-to-kill falls from lane to late as the reference's does.
- **Respawn:** min(75, 4.5 + 1.5 × minutes): 33 s at 19:00 and 60 s at 37:00, as the reference shows (gap 15).
Tests that hard-coded the GDD's economy numbers now read the data, so later tuning moves one file.
**Why:** D-EP-054 and D-DIR-017. Before this, net worth was about a quarter of the reference's at every mark (2.3k
against 8k at 10:00), heroes were level 4 at 10:00 against 13, and max HP grew ×1.8 by 30:00 against ×4.8.

### D-AI-013 · 12/12/2026 — The Roc is a flock call (WP-A2, gap audit 2 #14)
**Decision:** sim/ai decides the Roc per flock (`rocCall` in src/sim/ai/index.ts). Once it wakes, a flock with at least 4 bots up, not outnumbered by two, takes it with a two-hero edge, after it has been awake 2.5 minutes, or at once to contest two or more enemy heroes seen down in the Hollow (y ≤ −2, the floor where it can be hurt; the Riverbank bridge above doesn't count). Every bot of the flock goes and fights it from a ring 10 m round it. Fights with a contesting flock happen through the ordinary fight rule, and the Embers are claimed on the way out. The flock drops the call at two bots up, or when outnumbered by two. Only finishing an open enemy base ranks above it.
**Why:** bots started the Roc only after 10 s with no enemy within 80 m of the Hollow. That almost never happened, because Riverbank crosses the Hollow, so the Roc died in 0 of 20 matches. Measured on the final economy (20 seeds): killed in 20 of 20, first kill median 22.0 min (target 22–30). Without the patience rule both flocks pounced at its wake, and the first kill median was 21.1–21.4.

### D-AI-014 · 12/12/2026 — Tower and base pacing without the 25:00 lever (WP-A2, gap audit 2 #3, D-EP-055)
**Decision:**
1. **The lever goes** (acting for Objectives, D-EP-018). D-AI-010's 25:00 Ward lift, its ×1.5 fledgling bonus and its +12%/min structure damage are removed. The Brood Ward keeps GDD §15.2's 35:00 weakening: ×0.6, fledglings +25%.
2. **Structure HP for the final economy** (WP-A1, D-DIR-017):
   | Structure | Before | After |
   |---|---|---|
   | Sentinel Hawk | 4,500 | 11,500 |
   | Stilt Heron | 9,000 | 12,000 |
   | Nest Wardens | 4,000 | 7,000 |
   | Roost Shrines | 8,000 | 12,000 |
   | Patron phase 1 | 15,000 | 20,000 |
   | Patron phase 2 | 20,000 | 25,000 |
3. **Bots:**
   - In lane, pods and last hits rank above a tower busy with the wave; the lane is a last-hit contest.
   - With no enemy hero in sight, a committed flock shoots a Warded base structure from its stand rather than waiting for its wave (GDD §11.3).
   - Base stands are searched all round the structure.
   - In a base race, the flock with more enemy Shrines down keeps attacking. It defends only inner structures, and only when behind or when its own Patron is open.
**Why:** on the final economy with the old towers, matches ran 28.3 min (median) and the first Hawk fell at 4.0 min. The tower HP was searched on WP-A1's passes 2–4 in 8- and 20-seed runs. On the final curve (20 seeds, before the base-race rule): first Hawk median 8.3 min (target 8–14), first Heron 21.0 (15–25), length median 33.8 min (33–40), 20 of 20 decided by the Patron, one match at 54.4 min. Release matches with the base-race rule (seeds 1–20): 20 of 20 decided by the Patron, length median 34.2 min (25.3–55.0), first Hawk 8.3, first Heron 21.0, one match over 50 (seed 1, 55.0 min: the second Shrine and the Patron fell 28 minutes after the base opened, against respawns and the long walk between bases); the side behind on net worth at 20:00 won 6 of 20. Even stomps stalled at a flock's last Shrine until bots learned to shoot through the Ward when no defender was in sight.

### D-ARCH-037 · 12/12/2026 — Vision buckets its proximity eyes; the objectives budget back to +0.1 ms
**Decision:** every tick, world vision puts each flock's fledgling and structure eyes on a grid whose cell
(`EYE_CELL`, 30 m) is at least the widest eye radius. An entity is then tested only against the eyes in the 3 × 3
cells around it, instead of against every eye. The answer is the same (the sim hash is unchanged:
`3bb00c4de15f4ac3`, seed 1, 3 min). The rarer invisible and fog path keeps the full scan. Cell keys are clamped
small integers, as in `core/spatial.ts`. The siege report perf test counts three minutes of match time and derives
its wave count from `WAVES`, because the 30 s pre-match had cut it to five.
**Why:** the objectives budget test had regressed to +0.30–0.35 ms. Measured on a quiet machine:
- It was not the pre-match (+0.28 without it), the towers, the Roc or the creatures. The per-system and
  per-world-part timings put the growth in vision.
- With waves off it read +0.12. WP-A1's larger waves meant more fledgling eyes, and vision scanned every one of a
  flock's eyes for each of the about 50 entities it checks each tick, creatures included.

After the change: objectives +0.106 and +0.085 ms against 0.3 ("without" 0.21–0.32), and the fledgling world test
+0.148 and +0.133 against 0.5 (it was +0.44).
### D-DIR-018 · 13/12/2026 — Fight intensity targets; tracers must read
**Decision:** for D-EP-054, gap audit 3 adds two targets from the reference's own scoreboard and frames.
- **Fights:** a median of 1.2–1.6 hero kills a minute and at least 600 hero damage a hero a minute over 20 seeded
  normal-bot matches, with D-DIR-017's pacing still met. The reference's 33-minute match had about 47 kills and about
  25k player damage a hero; PERCH bots make 0.83 kills a minute and 331 damage.
- **Tracers:** a gun's shot reads as a bright streak with a round head, 3–6 px near, 3–6 m long, on screen for
  0.1–0.15 s, with a muzzle flash and a recoil kick. This replaces the "2–4 px core" of D-DIR-014 and the style guide's
  §10.7 projectile line, which made shots too faint to see in Release 2.
**Why:** after Release 2 the economy, towers, light and map match the reference closely; what still differs most in
play is how often birds fight and kill, and how shooting feels.

### D-SYS-018 · 13/12/2026 — Updraft ownership: 4 m stretches, fledglings claim and ride them, heroes ride only their own
**Decision:** (user request; mechanics from `docs/reference/zipline-reference.md`.)
- **State (additive contract change, Architect-style):** `ObjectiveState.updrafts?: (PlayerTeam | null)[][]`, per
  `MapData.updrafts` index the owner of each `UPDRAFT_CLAIM.segmentM` (4 m) stretch from the cable's first point,
  written by world, copied into the view, hashed with `ctx.objectives`. `UnitInfo.updraft?: number | null` marks a
  fledgling riding out; `ViewFlag.OnUpdraft` now also means that for units. Pure helpers (`makeLine`, `pointOnLine`,
  `arcLengthAt` moved from physics, plus `segmentAt`, `ownedTo`, `mayRide`, `projectFlat`) live in
  `core/updrafts.ts`, for physics, world, ai and the client (ARCHITECTURE §5). On only with waves and structures; off,
  the field is absent and every cable is open to everyone, as before.
- **Start:** each flock owns its end up to its Hawk's station (the start ride's drop, D-ARCH-036); the middle is no
  one's. The start ride is unchanged.
- **Claiming:** every tick (world phase, after the fledglings) each fledgling on foot within 6 m of its lane's cable
  line claims the stretch over it at once; a stretch with both flocks under it stays as it is; the 12 m at each
  flock's end is its base hold. Heroes don't claim.
- **Heroes:** latching needs the stretch in reach to be the hero's flock's (the HUD prompt and bots follow, since
  `Motor.updraftInReach` is null elsewhere); a ride stops where the flock's run of stretches ends and sets the bird
  down as the line's end does (`controller.ts`, two small edits).
- **Fledglings ride:** a new fledgling boards at its spawn on the gate end, rides its flock's stretches at the
  reference's zipline speed (18 m/s Riverbank, 21 m/s outer lanes) to 6 m short of the front, then drops and marches;
  it walks when the ride would be under 12 m. Damage, a stun or a root drops it early. Riding, it doesn't pick targets
  and doesn't claim; it can be shot. It hangs 0.6 m over the ride line, a strap's length under the drawn cable.
- **Bots:** latch only with at least `RIDE.minM` of their own cable ahead toward the goal; the lane stand ignores
  fledglings still riding.
- **Show:** an instanced sleeve per stretch and lamp per pulley in the owner's colour (rope where no one's) and an
  instanced strap per riding fledgling: three draw calls in all. Both maps draw each flock's stretches bold over a dark
  edge with a white bar at each front.

**Assumed (the reference doesn't say):** a stretch changes hands at once; the start split; a rider is set down at the
boundary and can't latch on another flock's stretch. **Not built:** the Express Line after base guardians fall,
boosted trooper waves, nearby riders dismounting together, per-lane hero ride speeds.

**Cost:** the claim pass is about 13 µs a tick with 150 lane units on a loaded machine; a rider's step scans at most a
cable's 73 stretches.

**Why:** the user: "minions can claim the zipline of the other team by walking under a zipline part claimed by the
other team, and minions can travel down the zipline up to the point where you dont own it any more", then "the ziplines
sections should be small and there should be lots", and that minions riding "allows teams who have control of the map
to apply pressure". The reference splits each lane's line by trooper push, in nodes, and its troopers ride the lines.
### D-AUDIO-006 · 12/12/2026 — Movement sound set
**Decision:** `data/movement.ts` gives each technique its own cue (jump, airJump, wallJump, dash, dashJump, airDash, downDash, slide start, slideHop, mantle, mantleGlide, climb grip and release). Landing weight comes from the hero's downward speed on the previous frame (events carry none), 0 to 1 between 4 and 20 m/s. The wind of speed is a band-passed noise bed on the local hero's speed, from 10 to 32 m/s. Unknown actions (airDash, slideHop) are wired already and play when the Movement engineer emits them.

### D-PHYS-003 · 13/12/2026 — One movement event per technique, with direction and speed (W11, for VFX and Audio)
**Decision:** physics names each movement technique in its own `MovementAction` and puts the hero's horizontal `dir`
and `speed`, its vertical `vy` and, on touchdowns, `fallSpeed` on every hero movement event (INTERFACES §19). New:
`airDash` (was `dash`), `slideHop` and `bunnyHop` (were `jump`), `hardLand` (was `land`, from 12 m/s down),
`dashEnd`, `slideEnd`, and `carryStart`/`carryEnd` for the speed-lines state (on above 1.25 × run speed, off below
1.1 × run speed). Thresholds are data (`AIR.hardLandSpeed`, `AIR.hopWindowS`, `MOVE_FX`).
**Why:** the user wants an effect and a sound for every technique the reference shows. One event per technique lets
the client switch on the action alone, and the speed and direction size and point the effect. Additive only, at the
EP's request (acting for the Architect, D-EP-018).

### D-PHYS-001 · 13/12/2026 — Movement numbers come from the reference's own read-outs
**Decision:** the movement guide video (`FsN1rnj_VQ0`) shows a speed meter and a position/velocity overlay in hammer
units (1 hu = 0.0254 m), so the numbers in `data/movement.ts` are measured, not estimated from body heights
(`docs/reference/movement-reference.md`):
- hero gravity 20 m/s² (measured 20.1 ± 1.5; the engine's 800 hu/s²), with the jump apex kept at 1.6 m;
- ground dash 14.7 m/s for 0.68 s (10 m);
- air dash +14.7 m/s for a 0.47 s height hold;
- dash-jump 12.5 forward and 7.4 up, window 0.1–0.6 s, lockout 0.5 s;
- crouch walk 4.8 m/s;
- slide friction constant at 2.2 m/s² (`SLIDE.decayS` 2.4 s from 10 m/s), so a faster entry slides further;
- a slide never exceeds 16 m/s.
Displacements, knock-ups and units keep 25 m/s² (`DISPLACE.gravity`), so every kit's designed air time and knockback
distance is unchanged. Edits in Objectives' `fledglings.ts` and `thickets.ts` were one word each (acting, D-EP-018).
**Why:** the user said the reference's birds feel lighter and travel further. The read-outs say why: the dash lasts
3.4× as long, gravity is 20% lower, slides lose a third as much speed, and nothing cuts speed at the end of a move.

### D-PHYS-002 · 13/12/2026 — Momentum carries: no speed cut at a dash's end, an overspeed bleed on the ground
**Decision:** a ground dash ends at its own speed (`DASH.exitKeep` 1), and an air dash keeps its velocity. On the
ground, a bird faster than its target speed with the keys held along its motion sheds the excess at
`GROUND.overspeedDecel` (25 m/s², the reference's post-dash rate) instead of the 50 m/s² acceleration. Ground
acceleration from rest stays 50 m/s², although the reference measures about 25: the brief asked for snappier
starts, and halving it would feel heavier.
**Why:** a jump, slide or hop just after a dash or a landing keeps most of the speed, as in the reference. A
released key still stops at 40 m/s² (the reference: about 39 at dash speed).

### D-PHYS-004 · 13/12/2026 — The reference's dash techniques: cancel, short hop, instant air dash, gun stop
**Decision:**
- A fresh Crouch press during any dash cancels it and keeps its velocity (`dashCancel`).
- A ground jump within `DASH.shortHopWindowS` (0.1 s) after a cancel is a short hop (`shortHop`). It is a normal
  jump at the dash's speed, so it costs only the dash's pip.
- Dash and Jump pressed in the same tick on the ground (or in coyote time) leave the ground and air-dash at once
  (`instantAirDash`). The air dash adds 14.7 m/s to the carried velocity (capped at `DASH.airMaxSpeed`, 28 m/s) and
  is exempt from air drag.
- An air dash begun in the air sets air drag (`AIR.dashDrag`, 2.8 m/s² above run speed) until landing.
- A ground dash publishes `modeAllowsGun` false, so the gun stops; an air dash doesn't.
**Why:** these are the techniques the video teaches (chapters 1:17–15:53), with the same inputs. Air drag only after
an air-started air dash matches all the read-outs: a dash-jump flight at 12.8 m/s shows none, while an air dash
from rest bleeds 110 hu/s².

### D-PHYS-005 · 13/12/2026 — Ledge boosts: edge boost, corner boost, mantle boost
**Decision:** a wall jump checks the wall's top under the contact.
- **Edge boost** (`edgeBoost`): the top is 0.9–2.4 m above the feet. The bird launches at least 16 m/s along its
  keys (else along its motion, never back into the wall) and 12.5 m/s up.
- **Corner boost** (`cornerBoost`): the top is within 0.9 m. The bird gets the wall jump's push and 12.7 m/s up.
- **Mantle boost** (`mantleBoost`): Jump pressed afresh with Crouch held during a mantle launches the edge-boost
  numbers along the keys as the mantle ends.
All three count as wall jumps: the first in an airtime is free, later ones cost 0.5 pip, with fatigue. A mantle
still takes priority when the bird faces the ledge and holds Jump into it. Air control still never adds speed above
max(current, run), so there is no air-strafe gain.
**Why:** the reference's measured launches are 15–18 m/s forward and 12–16 up off any low wall, fence or ledge, with
the keys choosing the direction. The engine's contact normals at box edges proved unreliable, so the wall's height
decides corner or edge instead.

### D-PHYS-006 · 13/12/2026 — Fighting bots instant-air-dash (acting for Bot AI, D-EP-018)
**Decision:** a bot's sideways fight dash presses Dash and Jump together, an instant air dash.
**Why:** with the gun stopped during a ground dash, bots lost 0.68 s of fire per dash, and the first Pinewood trade
slipped from 56 s to 75 s (the G22 test). The reference's own advice is to instant-air-dash in fights, to keep
shooting. Measured after the change: first trades at 50, 56 and 56 s in the three lanes.
### D-ARCH-038 · 12/12/2026 — Play has the neutral objectives (hotfix)
**Decision:** `matchConfig` (Play, and through it the zipline-start matches) sets `neutrals: true`, so Thicket camps,
Nests, Feeders, Berries, runes, the Egg and the Roc spawn in Play. `onFoot` (`?scene=lane`, the replay, `?zipline=0`)
sets `neutrals: false`, because those suites measure walks, shops and sieges from the base. `__perch.state.creatures`
counts the neutral units in the view, by type, for e2e.
**Why:** the user saw no jungle camps in the release. The cause was not the pre-match clock, the vision eye grid or
the creature models: with neutrals on, every objective appears at its first time and renders without errors.
`matchConfig` had carried `neutrals: false` since W3.5, from before the Stage 4 objectives existed. Headless matches
(the CLI, release matches, the Build Lab) default neutrals to on, so every sim measure had them while Play never did.
Two tests now cover it: a Play config steps through every objective's first time, pre-match included
(`app.test.ts`), and `e2e/camps.spec.ts` checks beetles in the view at 2:40 with no page errors.

### D-RENDER-021 · 12/12/2026 — The soak's heap climb was cached structure damage stages (and an unbounded ground cache)
**Decision:**
- A structure's damage-stage arch is freed once no rig shows it. `StructureRig` counts the rigs showing each stage per
  build; at zero, the stage leaves the build's cache and the `ModelLoader`, and its geometry is disposed. A stage
  needed again is rebuilt in slices while the rig keeps its old one. Statues, rings and ruins stay cached.
- The sim's unit ground cache is a fixed direct-mapped table (2^15 slots of up to 6 surfaces), not a `Map` of every
  0.25 m cell any unit crossed. A column is a pure function of the statics, so the sim hash is unchanged.
- `tools/soak.ts` gates second-half heap growth at 0.2 MB/min (was 2), as a least-squares slope over every
  second-half sample.
These are fixes in the Technical Artist's and the Character Controller's code (D-EP-018).
**Why:**
- Two heap snapshots 12 minutes apart: +9.7 MB of ArrayBuffer data, all of it `BufferGeometry` under
  `ModelLoader.done`. The new keys were the Hawks' arch pieces for damage stages 1 and 2 (about 1 MB at LOD0).
- The sampling heap profiler also found the ground cache: about 1.4 MB of `Float64Array` in 17 minutes.
- Soak, 30 minutes, least squares: 0.67 MB/min with the ground fix alone, 0.17 MB/min with both. The last 9 minutes
  sit at 238–239 MB, and the run ends at 241 MB against 249 before.

### D-RENDER-022 · 12/12/2026 — "Render distance too low" is the sim's vision, not the renderer
**Decision:** no render change.
- Heroes keep their last level of detail without a far end, and fledglings have no cull distance.
- The far plane is at least 300 m at player height.
- At 160 m the 3v3 still draws (red outlines, teal x-ray) at 1.84× its background.
- `render/distance.test.ts` holds those limits.
**Why:** in a 12-bot match (seed 1, 3:00–13:00), enemies visible by distance from the nearest allied hero:
- Enemy heroes: 89 % within 20 m, 71 % at 20–40 m, 28 % at 40–60 m, 15–19 % at 60–100 m, about 0 % beyond 100 m
  (farthest 108 m).
- Enemy fledglings: 96 %, 83 %, 38 %, 17–21 %, then 9–19 %.

That is VISION (hero 40 m, fledgling 20 m, structure 30 m, with line of sight). The reference shows enemies and
troopers down a whole lane, well over 100 m. Widening sight is gameplay, for the EP to route.

### D-AI-015 · 13/12/2026 — Bots fight like the reference's players (WP-H, gap audit 3 gap 2)
**Decision:** in sim/ai:
1. **Aim:** smooth pursuit. The look follows 0.6 of the target's angular speed on its own (`AIM.pursuit`), before the
   smoothing, so a target moving steadily isn't trailed by the tracking lag. Difficulty still lives in the error terms.
2. **Targets:** the current target keeps its switch bonus. The bonus never applied before: the target was cleared
   before the new one was picked.
3. **Line of sight:** a fighter with no line to its target tries up to two other heroes in range (one ray each), then
   steps 3 m to the side with a clear shot (a peek), and only then walks at the target.
4. **Kills and retreat:** a target in gun range with under half the bot's own HP fraction is finished before the bot
   goes home (`FIGHT.finishRatio`). A retreating bot shoots back at a chaser in range, dashes away from an enemy hero
   within 30 m whenever a dash is ready (normal and hard bots, `FIGHT.dashEveryS`), and rides its lane's Updraft home
   when under it.
5. **Skirmishes:** a bot with at least 70% HP joins an ally fighting an enemy hero within 60 m, and trades with an enemy
   hero in its own lane with no more HP than its own (`joinable`).
6. **Sieges:** a flock pushing a Warded base structure holds its siege stand and fights the defenders and their
   fledglings while enemy heroes are in sight, instead of walking back down the lane to escort its wave (D-AI-014). The
   walk back gave the base its respawns back and caused the long tail.
7. **The combined build** (150 m sight D-ARCH-040, Menders and Salves D-SYS-019, range gate D-SYS-020, W11 movement):
   - A Warded structure stops a siege only for an enemy hero within `FIGHT.engageM` (40 m, the old sight); the same
     cap decides whether a bot with no enemy near may farm elsewhere. Counting every hero in 150 m sight would stop most sieges.
   - A retreating bot takes a Salve within 20 m before walking home.
   - A Mender is shot before the rest of its wave (`TARGET.mender`).
   - The escape dash has its own interval (`FIGHT.escapeEveryS`): a ground dash is now 10 m.
**Why:** bots made 0.83 hero kills a minute and 331 hero damage a hero a minute against the reference's 1.4 and 760.
Probes showed why: 72% of fight ticks did not fire (52% aim lag or no line of sight), about 25% of bot time was spent
walking home, and 94% of deaths came during a retreat. Pursuit is the strongest damage lever: 0.9 gave 2.2 kills a
minute and 820 damage, 0.6 gives 1.8 and 690 (20 seeds). Kills then ran high because bots that ran were chased down:
damage per death was 3.8k against the reference's about 6.5k. A higher retreat HP (0.45), a distance-weighted target
choice and a tighter finish alone moved nothing outside the noise. The escape dash with the tighter finish did: 1.50
kills a minute, 699 damage, 4.4k damage per death, matches 37.0 min (20 release seeds). The rest of the damage-per-death
gap is sustain (regeneration, heals, recall), Balance's lever.
On the combined build (integrate/w5 7332fd5, seeds 1–20, pooled), the tuning above gives 1.29 kills a minute, 516 damage,
3.7k damage per death, and a median match of 30.4 min, all 20 decided. Over the same 20 seeds, 7c9678f gave 723 damage,
and 626 after zipline ownership. Healing fell with it: 225, 192, then 156 a hero a minute. Eight more variants moved
nothing outside the noise (about ±10% on 20 seeds): pursuit 0.8, escape every 2 s, retreat HP 0.25, healed HP 0.75,
engage and retreat scores 0.7 and 0.45, and projectile aim through the muzzle line. They gave kills 1.16–1.45, damage
436–522 and medians of 27.5–30.4 min. The gap is no longer in the bots. In most matches the first Hawk falls at about
18 min. After the Roc (about 22 min) the winners take the Heron, a Shrine and the Patron within 3–8 min. Net worth runs
below the old build at 16:00 and 24:00 (9.7k and 19.7k against 11.2k and 23.7k).

### D-AI-016 · 13/12/2026 — Mirrored bots make mirrored choices (WP-H, gap audit 3 gap 6)
**Decision:** the main map mirrors Dawn's half onto Dusk's across z = 0, which swaps left and right. A bot's lane side
offset is now the same signed offset for both flocks, because the mirror maps the lane's right-of-Dawn offset onto
itself. Every sideways choice is multiplied by the flock's hand (Dawn +1, Dusk −1): the siege stand fan, the first
strafe direction, peeks, and sliding past a tower. `src/sim/ai/symmetry.test.ts` mirrors a world state (a lone Owl on
each flock, same seed and lane) and checks that the lane stand and the Shrine siege stand mirror. Both checks fail
on the old code.
**Why:** Balance & Data's side-balance study (100 seeds, Dawn 47, Dusk 48) found these two inconsistencies.
### D-RENDER-023 · 12/12/2026 — World health bars: one instanced screen-space layer, fog-of-war filtered
**Decision:** `render/bars.ts` draws health bars over other entities after the scene, before the ride overlay.
- **Fledglings, both flocks:** compact (34 × 4 px at 1080 lines) in the flock colour; they fade out at 40–55 m.
- **Thicket creatures:** 42 × 5 px, neutral colour.
- **The Roc:** 140 × 9 px, to 120 m. Its HUD boss bar was already there.
- **Every other hero:** 76 × 7 px in the flock colour, with a pale shield segment after the health, a level badge
  and the bird's name in the friend-or-foe colour; to 100 m.
- **When they show:** always, for what the local flock sees (the same fog of war as the models), never the local bird
  (the HUD has it). Nothing is drawn behind the camera or off screen. Identity rims and outlines are unchanged.
- **Cost:** every quad samples one canvas atlas (a white cell, digits, the 24 names), so the whole layer is one
  instanced draw call, and none when no bar shows.
- **Dev:** `?renderReveal` shows every entity and its bar whatever the fog of war, for captures.
**Why:** the user asked for bars over creeps, enemies and minions to make them easier to see. The reference shows a
compact bar with a small badge and the name over heroes. Bars are screen-space, so they stay crisp and the same size
at any distance; they fade out instead of shrinking.
### D-RENDER-025 · 13/12/2026 — Guns read by class; recoil never turns the aim
**Decision:** for gap audit 3 #3 and D-DIR-018:
- **Gun classes.** A bird's gun class comes from its `WeaponDef`: three or more pellets is a shotgun, 8 or more shots
  a second an automatic, 2.2 or fewer a marksman's rifle, and anything else a rifle or pistol.
- **What each class sets.** The class picks the muzzle flash, scales the tracer within D-DIR-018's band (core 3–6 px
  at 10 m, streak 3–6 m, a round head) and picks the recoil.
- **Tracer timing.** A tracer's flight is stretched or squeezed so it is on screen 0.12–0.15 s at any range.
- **Recoil.** The camera sees a shot as a drop in ammo. The kick moves the camera along its own ray, up and sideways,
  and narrows the FOV. It never rotates the camera, and it is back at rest within `RECOIL.recoverS` (0.25 s, which
  WP-L's recoil pose reads).
**Why:**
- **Recoil stays visual.** The app sends the camera's ray to the sim as the shot's sight. A rotating kick would move
  the human's shots and change TTK for the human only, which is Balance's call, not presentation's.
- **No contract change.** Ammo in the view is enough to see a shot, so the weapon data needs no recoil field.
### D-RENDER-026 · 13/12/2026 — Ability VFX: a derived signature for every ability, a spec to override it
**Decision:** for gap audit 3 #4 and the user's "unique models and vfx for all abilities":
- **A derived signature for every ability (`signatures.ts`).**
  - The bird's kit gives the colours (12 elements) and the motes (6 motifs); no two birds share a kit.
  - The ability's own effects give the form (dash, bolt, cone, shield, heal, link, summon, blast, nova, mode or buff),
    and its area gives the size.
  - The slot gives the scale, and the ultimate adds a shockwave.
- **An artist's `AbilitySpec` overrides it, stage by stage** (`abilities.ts`, `docs/vfx-abilities.md`):
  - cast, release, end and impact emits from shared emitters;
  - a beam;
  - projectile and summon models made of the effect layers' unit shapes;
  - emitters inside its areas.
- **Specs live in three batch files, one per artist.**
- **How the client finds the ability.**
  - An impact finds its ability from the projectile that was nearest it before the step.
  - A summon finds it from its kind, while each kind belongs to one bird.
**Why:**
- **Every ability reads today.** The defaults cover all 96 from data, so a batch can land in any order and still
  improve on a working base.
- **No budget or load cost.** Models built from the existing instanced shapes add no draw calls and load nothing.
- **No contract change.** Impacts and summons carry no ability id, and the client works it out instead.
### D-RENDER-027 · 13/12/2026 — An effect for every movement technique; the local bird's in screen space
**Decision:** every `MovementAction` from D-PHYS-003 and the W11 additions has an effect in the VFX mapping:
- air moves draw pale streaks and rings;
- ground and wall moves draw dust and chips;
- landings scale with `fallSpeed`, and `hardLand` adds a shockwave;
- dashes leave a trail while `Dashing`;
- carried momentum (`carryStart`/`carryEnd`) streams speed lines past other birds.
For the local bird, `render/ride.ts` draws the same screen-space lines as the Updraft ride at 0.6 of their strength,
with the sim's 1.25/1.1 × run-speed hysteresis. The local bird gets no world-space dash streaks; it keeps the camera's
dash kick.
**Why:**
- **Every technique needs its effect.** The user wants one for each technique the reference shows.
- **The local bird's streaks would be slabs.** Streaks behind the local bird trail toward the camera and read as slabs
  (G16), as `move-slow.jpg` showed before the change.

### D-SYS-019 · 13/12/2026 — Menders: a third fledgling type that drops a Salve for the flock that kills it
**Decision:** (user request: "different types of minions like deadlock eg the ones that heal"; mechanics from
`docs/reference/trooper-reference.md`.)
- **Type:** `mender` joins `UnitType` and `FledglingType` (`FLEDGLING_TYPES` lists all three in a wave's front-to-back
  order). It fights as a Slinger (same shot, range and damage) with 230 HP (the reference's medic has 350 to the
  ranged trooper's 300); bounty as a Slinger. Every wave has one, in place of a Scrapper, so wave sizes (24, 30, 36)
  stay as GDD §7.1 tuned them: 2+1+1, 2+2+1, 3+2+1. It walks at the back of the column.
- **Salve:** the reference's medic no longer heals over time (Nov 2025); it drops a pack that only the other team
  takes. A dying Mender drops a Salve (`PickupType` 'salve', `variant` the Mender's flock), handled by
  `world/salves.ts` whenever fledglings run (not only with neutrals). A hero of the other flock within 12 m (flat, in
  the pickups' height band) takes it in its 10 s; the taker's flock within 25 m heals over 4 s: each hero
  (14% missing + 150 + 2 a minute) ÷ heroes there, each fledgling that × 1.3. Radii are the reference's 18 m and
  35 m at PERCH's scale (about 0.7, as the lane ranges); the 10 s life is **assumed**.
- **Bots:** a bot below 90% health walks to a Salve it may take within 20 m; otherwise it is taken in passing.
- **Look:** placeholder Mender chick (leaf crest, sash, satchel) and Salve pouch until the creature artist's models
  (requests in STATUS); both instanced like the others.

**Not built:** the medic's extra damage against troopers and 3% a minute ramp, the shrine buff ("super troopers"),
rift troopers, the late 25 s and 20 s wave intervals.

### D-SYS-020 · 13/12/2026 — The range gate: heroes hurt Hawks and Herons only from within their range
**Decision:** (user request: "you have to be close to guardians and walkers ... to be able to attack them".)
- The reference's lane guardian "will not take any damage from the player if the player is outside the Guardian's
  range", and its walker takes damage only within its circle. PERCH: damage credited to a hero (shots, abilities,
  summons, projectiles, via `creditOf`) counts on a Hawk or a Heron only while that hero is within the tower's own
  attack range (`STRUCTURE_GATE`: Hawk 22 m, Heron 30 m), measured as the tower targets (3D, to its base). One check
  in `combat/damage.ts`, beside the neutral `damageFrom` region rule. Fledgling damage isn't gated.
- **Not gated, as in the reference:** Wardens (base guardians) and the Patron. The reference's shrine platform rule
  isn't carried over: PERCH's Shrines stand on open ground with no platform. The reference's "no enemy within 24 m"
  immunity isn't either: fledglings always attack from inside it here.
- **Cue:** the crosshair turns red with OUT OF RANGE above it while it is on an enemy Hawk or Heron the bird stands
  outside the range of (`outOfGate` in `hud-model.ts`). It reads the entity under the crosshair each frame without
  the march through the level (`crosshairPing(true)`; the march costs about 2.5 ms), so it also shows through a wall.
- **Bots:** shoot a Hawk or Heron only from inside its range; a committed siege stands 4 m inside it
  (`LANE.rangeGateM`); laning bots go in only while the tower is busy with their wave, as before. The siege-proof
  agent stands 4 m inside each Hawk's and Heron's range.

### D-SYS-021 · 13/12/2026 — The reference's waves: make-up, timing, rallied fledglings, and bounties retuned to hold the Seeds marks
**Decision:** (EP, D-EP-054 closeness first; mechanics from `docs/reference/trooper-reference.md`.)
- **Make-up:** 3 Slingers and a Mender per lane per flock to 4:59, then 2 Slingers, a Scrapper and a Mender: 24 a
  wave all match (was 24, 30, 36). The Slinger is PERCH's ranged type; no new type was needed. Columns keep Scrappers
  in front and Menders at the back.
- **Timing:** first wave 0:30, then every 30 s, every 25 s from 20:00 and every 20 s from 35:00 (`WAVES.every`).
  Fledglings spawned from 35:00 have +50% health (`WAVES.surge`).
- **Rallied fledglings** (the reference's super troopers, `RALLY`): a flock that fells an enemy Shrine spawns its
  fledglings in that Shrine's lanes rallied from then on: +60% damage, +40% health (a `mul` stat source), 15% less
  bounty (`ECONOMY.fledgling.rallied`). West Shrine (x < 0): Hedgerow and Riverbank; east: Pinewood and Riverbank.
  `UnitInfo.rallied` marks them (additive). New spawns only **(assumed)**. No client read yet (creature artist).
- **Into the base:** a fledgling targeting a Shrine or the Patron walks its lane to the end, through the gate, before it
  closes in or shoots. With mostly Slingers, waves otherwise stood in range at the gate and shot the base wall
  (`world.test.ts` breach test).
- **Bounties:** every type worth the same (the reference pays every trooper alike): 110 × min(4.75, 1 + 0.16 ×
  minutes), was Scrapper 120 / Slinger 150 × min(3, 1 + 0.1 × minutes). Fitted so the wave value spawned by 3, 10, 16,
  24 and 30 min is 95%, 105%, 97%, 99% and 101% of the old waves', which met the D-DIR-017 marks. To be measured with
  `tools/pacing.ts` when the machine is free; the knobs are `ECONOMY.fledgling.base`, `growthPerMin`, `growthCap`.

**Not built:** rift troopers (no rift event in PERCH, D-DIR-010), the medic's extra damage against troopers, the
objective damage ramp (PERCH keeps its 35:00 lever), spirit resist growth.
### D-SYS-023 · 13/12/2026 — Every lane boards from the Roost, and the lane phase holds the cable split until a tower falls
**Decision:** (the user's corrections: "ziplines should all be reachable from spawn point no walking", and "ziplines
cant be claimed in lane phase they are set until a tower in that lane is destroyed". Research is in
`docs/reference/zipline-reference.md`.)
- **Roost hub:** every lane's cable runs on from its gate into the Roost and ends at a hub 16 m up, 2 m behind the
  spawn row, clear over the Patron (`ROOST_HUB_BACK`, `ROOST_HUB_UP`, `ROOST_LIP` in map traversal data).
  - Within `UPDRAFT.hubReach` (10 m) of the hub and below it, holding Jump latches the faced lane's cable there: the
    one whose way out is nearest the facing, within 90° (`physics/updrafts.ts` `hub`, checked before the normal reach).
  - The 0:00 start ride starts from the hub.
  - Bots in the Roost face their lane's way out and hold Jump (`bot.ts` `hubYaw`).
  - The hub is no station: no mast in the spawn, and the start split and nav are unchanged.
  - The reference's lane lines all start together at the base, and heroes start on them. **Assumed**: one hub,
    boarded by facing, is how PERCH gives respawns the same reach without walking.
- **Lane-phase lock:** `ObjectiveState.updraftsOpen` holds one flag per cable, false at 0:00 (an additive contract
  field, copied into the view and hashed with the objectives).
  - While a cable's flag is false, nothing claims on it, so the D-SYS-018 start split holds.
  - When a Hawk or Heron in that lane dies, either flock's, the flag turns true. No stretch changes at that moment;
    the claiming rules apply from then on.
  - The base hold now covers each flock's Roost spur plus 12 m past its gate.
  - The reference's map keeps each team's line at its own first Guardian through the lane phase (1:40 and 6:28) and
    moves it only after a Guardian falls (10:00). **Assumed** from the user's words, since no source states it: the
    first tower down in a lane, either team's, opens that lane.
- **Shows:** no lock display. On the user's word ("you dont need to show when a lane is locked on the minimap"),
  the maps show only the ownership colours, which hold the fixed split through the lane phase. The reference has no
  announcer line for the unlock; the tower's fall is already announced.

**Why:** the user's rules, matched to the reference where the frames show it.
**Tests:**
- `world/updrafts.test.ts`: the lock holds and opens per lane; boarding at the hub from every spawn point of both
  flocks into each lane; a respawned bot boards its lane at the hub without walking off.
- `map/main.test.ts`: the spur geometry, including clearance over the Patron.
### D-ARCH-039 · 12/12/2026 — Guns are held beside the bird: muzzle = capsule radius + 0.15 m (gap-audit-3 #10)
**Decision:**
- Every `BodyPlan.muzzle.right` is the body capsule radius + `MUZZLE_CLEARANCE_M` (0.15), and `forward` is 0.15 m
  more than before. The 24 hero data files keep the numbers explicit, and a unit test holds the rule over all 24.
- Shots still go from the muzzle to the crosshair's world point, so they converge as before.
- Because the muzzle is now outside the capsule, combat pulls a muzzle that would sit inside a wall the bird hugs back
  to 5 cm short of the wall (one ray per shot from the bird's axis).
- A shape attached to its caster (Kiwi's Probe cone, and the like) now points from the caster at the aimed point,
  not along the muzzle-to-aim ray. That ray is now 0.3–0.55 m to the side and skewed short cones off target.
**Why:** from the player camera 36–95 % of each gun was drawn but only 0–19 % cleared the body. The reference
holds the weapon out to the right. Acting for the hero data owners, Combat and Ability Systems (D-EP-018).
**Tests:**
- the rule over all 24 birds;
- a wall-hugging Albatross's shot starts on its own side of the wall; this fails without the pull-back.
The mid-range falloff contract tolerance now covers the 0.5 m muzzle.

### D-ARCH-040 · 12/12/2026 — Vision matched to the reference: long line of sight in the world, 65 m on the minimap
**Research** ([deadlock.wiki/Vision](https://deadlock.wiki/Vision), mechanics reference only, D-EP-002):
- In the world, enemies are seen wherever a hero has line of sight. There is no fog in the 3D view beyond occlusion
  by walls.
- The minimap reveals an enemy within **65 m** of an allied hero's line of sight, centre to centre with no blockers.
- A reveal lasts about 2 s after the action that caused it. Weapon damage to troopers or heroes reveals the shooter,
  and so does being damaged by troopers or being inside a guardian's, walker's, shrine's or the patron's targeting
  radius.
- Troopers have no proximity sight of their own. Buildings are in plain sight.
- The wiki gives no trooper or structure sight radii.

**Decision (in data, `VISION`, and world vision):**
- **Heroes:** line of sight out to `hero` 150 m. That is what the world draws and what bots perceive (`seenBy`). An
  enemy goes on the minimap only within `heroMap` 65 m; beyond that it is seen in the world only, the new
  `EntityBase.worldOnlySeenBy`, which the view subtracts from `mapSeenBy`. A Lookout (GDD §6.8, PERCH's own) now raises
  the minimap sight to 100 m (`INTERACTABLES.lookout.sight`, was 60 m of world sight).
- **Structures** are always visible, as the map is.
- **Fledglings and structures** keep their short proximity sight (20 m and 30 m). Fledgling and tower targeting need
  it, and the fledgling part is a deliberate difference from the reference.
- **Long-range checks:** units at their stagger. Heroes as targets also every `staggerTicks`, holding the last
  world-only sight in between; their near and minimap checks still run every tick. Projectiles and areas get the
  65 m sight only.
- **Not modelled:** reveals on shooting, on being shot by troopers, and the 2 s reveal linger. Line of sight to
  150 m covers most of what those make visible.

**Why:** the user saw enemies and minions vanish at 40 m. Rendering proved the renderer draws to 160 m, and the sim's
40 m hero sight was the limit.

**Cost:** line-of-sight rays per tick in a 12-bot match rose from 9.5 to 29.5 at 150 m. They were 57.9 before
staggering the far checks and taking structures out.

### D-LEVEL-014 · 13/12/2026 — Every floor the renderer draws has a collider: the collision audit is a test
**Context:** players found floors they fell through, such as the Old Mill Bridge's paving over the Hollow (D-LEVEL-015).
The art layers draw from the prims, but they add their own decks, boards and props, and nothing checked that a hero
could stand where the art says.
**Decision:** `src/client/render/collision-audit.ts` (and `npm run collision-audit`, which writes
`out/collision-audit.json`) goes through every up-facing triangle the renderer draws that is level enough to stand
on (normal y ≥ 0.94). Its sources are the Environment meshes for each stage (tagged with their generator), the blockout
meshes for prims the Environment leaves alone, and the dressing's balcony decks and landing boards. Each triangle is
rasterised at 0.25 m and every sample is ray-cast down onto the colliders. A sample is supported when a collider top
lies within 0.2 m under it. A sample is flagged when it is:
- **unsupported**, with a fall of at least a hero's height (1.8 m);
- **uncapped**: no drawn matter from 0.1 m to crouch height above it, since anything nearer is detail on the surface
  and anything in that band means no one stands there;
- **part of a standing square** of at least 0.75 m × 0.75 m, a little under the hero's footprint;
- **part of a surface of at least 1 m²**.
Eaves, sills, copings and kerb lips fall under these limits. Lower surfaces are met side-on, so a gap there shows as
walking through, not falling. There is no clutter filter: a prop drawn on air is fixed where it is placed.
`collision-audit.test.ts` expects no hits on the main map.
**Found:**
- Candidates: about 2,100 on the first loose pass, 141 at the final square before capping, and 22 real gaps:
  - the Hollow's lane paving: 2;
  - hollow-tree crown boards: 8;
  - market-hall gallery decks: 4;
  - Pinewood nest rings floating off their trees: 4;
  - warehouse shelves: 4.
- Fixed where each surface is made:
  - lane paving only on ground;
  - Pinewood nests on their decks;
  - galleries carved where they have floors;
  - crown boards only over solid;
  - shelving at 1.7 m.
- Also tidied so they don't read as floors:
  - mortar crowns on chimneys and dished nest bowls;
  - interior furniture and lane life only on a floor;
  - stall awnings pitched so they can't be stood on.
- The audit now finds 0.
**Why:** the art and the colliders come from separate code, so the only lasting guard is a test that compares them.
### D-SYS-022 · 13/12/2026 — Category investment bonuses (the reference's spend spikes)

**Decision:** Seeds invested per category (Talon, Plumage, Song) earn cumulative bonuses at 11 thresholds
(800 to 28,800), copied from the reference (`docs/reference/investment-reference.md`, D-EP-054). Investment is derived,
not stored: the sum of the list cost of the items a hero owns in the category. Buying adds it, selling removes it, an
upgrade counts its full list cost once (the component is consumed). Bonuses go through the stat system under the key
`items:investment`: Talon is `gunDamage` add, Plumage `maxHealth` pct, Song `songPower` add (flat, as the reference's
Spirit power). Because it is a pure function of the inventory there is no new state, nothing to hash and bots get it for
free. `HeroView.investment` carries the spend; the table is `INVESTMENT` in `sim/data/investment.ts`.
**UI:** a bar per category with a tick per threshold in the shop side column, the bonus and the next threshold as text,
and a toast when a threshold is crossed (also in play, shop closed). Owned by the Items engineer in `shop.ts` and
`investment.ts`, agreed with the UI agent.
**Rejected:** a separate event for crossing (the UI diffs the view); counting Seeds ever spent (the reference loses it
on sale).
### D-RENDER-024 · 13/12/2026 — The soak plays two matches and gates the heap carried between end screens
**Decision:** `npm run soak` plays a full Play match to its end screen, then "Play again" for the same match in the
same page (`--matches`, at least 2). The gate is the end-screen heap of the last match against the first, per minute of
play between them: at most 0.2 MB/min. Frame p95 of the last match against the first is also gated.
**Why:** with zipline claiming, matches end before 30 minutes, and the old 30-minute soak's second half measured the
late game's first-time growth (damage stages, ruins, effect pools filling up to their caps), not a leak: replaying the
last minutes twice in one page added 17 MB, then 0.8 MB. A leak is growth that survives a match.
**Measured (Release 3):** end-screen heap 257.4 → 262.0 MB, 0.16 MB/min, frame p95 ×1.03, 0 page errors.

### D-RENDER-028 · 13/12/2026 — Delayed blows are timed from the cast
**Decision:** abilities whose blow lands later than any sim event (Fruit Lob, Seed Crack, Fruit Barrage, Ambush Pit)
and the Shriek's pulses (no event) time their effects from the cast: a `converge` ring shuts as the blow lands, and
`erupt` and `upheave` burst from the floor at about that moment. If a delay changes, the spec must change with it until
the sim emits events for delayed bursts and channel pulses (interface request in STATUS). Full note in STATUS.
### D-UI-009 · 13/12/2026 — Both flocks' lane fledglings always show on the maps
**Decision:** the minimap and full map draw every lane fledgling of both flocks as a large flock-colour pip with a dark rim, whether or not the local flock can see it. Enemy heroes stay fog-limited (map-visibility bits, then ghosts); neutral creatures keep their small grey dot. Towers show their health, a damage flash, a Ward ring and, once destroyed, a grey broken icon that stays on the map.

**Why:** the user wants to see both teams' minions, as the reference minimap shows troopers. `SimView.entities` already carries every entity with its visibility bits, so no sim or snapshot change was needed: the map just ignores the bits for fledglings. One batched canvas path per flock keeps it cheap with hundreds of units.

**Fairness:** the map reads only data the view already exposes. Bots run on the sim, not the view; if bots use the same fledglings-always-known information, that is within the fairness rule because it is information the human player's map now also has.
### D-PHYS-007 · 13/12/2026 — Slides end where the reference's do: the slide penalty, hop drag and proportional friction (hotfix)
**Context:** The user, on Release 3: "you can slide for way too long and you can gain too much speed from slides".
Main carried `DASH.exitKeep` 1 from D-PHYS-002 with its old 27.5 m/s dash, so a slide out of a dash started at 27.5 m/s
and lasted about 4.4 s (70 m). Every slide-hop landing also added a tick of slope gravity (+0.4 m/s, up to 16 m/s),
because the fall was counted as a slope.
**Measured** (guide video, speed meter, 3:58–4:25, with the earlier overlay readings):
- Slides out of a dash run at 11.6–12.8 m/s and end at 8.5–8.6 m/s about 2 s later (16–18 m).
- Slide friction is 1.9–2.3 m/s² at 10–12 m/s and 2.8–3.0 at 14–16, about 19% of the speed per second.
- The wiki gives 8.9 m/s to start; a plain run (7) never slides.
- A slide-hop chain after a dash goes 11.6 → 11.4 → 10.6 → 10.2 → 8.6 m/s, about three slides.
- The video's rules: a jump out of a slide straight from a dash keeps no speed and can't slide again, and a double
  crouch avoids that; holding forward in the air costs speed.
**Decision:**
- `SLIDE.minSpeed` 8.5 to start on flat, and a flat slide ends below it (downhill: any speed).
- `SLIDE.friction` 0.19 of the speed a second replaces `decayS`. A sprint slide (10 m/s) lasts 0.86 s and 7.9 m.
- **The slide penalty.** The first slide within `SLIDE.penaltyS` (1.5 s) of a ground dash starts at most at
  `penaltySpeed` (12 m/s), and a jump out of it keeps only run speed. Releasing and pressing Crouch starts a fresh slide
  without the penalty.
- **Hop drag.** After a slide hop or bunny hop, holding a key within 45° of the motion bleeds speed above run at
  `AIR.hopDrag` (2.8 m/s², the measured air drag) until landing. No keys, or a strafe, keep the speed.
- **The slope reading.** A slope must show on two grounded ticks running, so landings and the controller's ~1 cm
  settling no longer add slope gravity or start slides.
- **Main only** (hotfix 1850614): `DASH.exitKeep` 0.53, so main's old 27.5 m/s dash leaves at 14.6 m/s. The W11 dash is already 14.7 m/s, so it keeps 1 here.
**Why:**
- **The reference works this way.** Its slides are short above sprint speed, and chains run out after about three
  slides.
- **Chains no longer grow.** The tests run 10 chained slide hops and 10 release-and-press slides on flat. Neither passes
  12.8 m/s (the reference's peak), and the chains never speed up.

### D-PHYS-008 · 13/12/2026 — Rays meet a ramp's triangle-mesh twin; a Rapier panic fails loudly once
**Context:** Bot AI's seed 11 crash (60ec382, `PERCH_PU=0.8 PERCH_EE=2`, tick 66,531): `statics.castRayAndGetNormal`
threw RuntimeError "unreachable", then every later Rapier call threw "memory access out of bounds". The vision ray
(Roc hollow, mask 3) grazed the Hollow's east ramp, `ramp(6, 22, -2, 2, -10, 0, 'e')`. Cast alone in a bare world,
Rapier 0.21's convex-hull ray cast panics on that ray every time; the world was not stale (every statics change had been
stepped). Main's `rapier.ts` is the same file, so main has the same crash.
**Decision:**
- **Ramps answer rays through a twin.** Each ramp keeps its convex hull for moves, shape casts and overlaps, and gains a
  triangle mesh of the same wedge for rays. Ray queries carry only membership bit `0x8000`; other queries carry every bit
  but it. The hull's filter leaves the bit out and the twin's filter is only the bit, so each query meets one of them.
  On 20,000 random rays at the ramp, 14,177 of 14,262 hits agree to 1 mm. The rest are edge hits, up to 5 cm apart, where
  the hull's iterative cast blends the faces' normals; 3 grazing rays hit the hull and miss the mesh. Rays that start
  inside the ramp get 0 from the hull and the far face from the mesh, so they are still blocked.
- **The guard.** Every `PhysicsService` and `Space` call is wrapped. The first Rapier panic throws "physics: Rapier
  panicked in <call> at tick <t> with <args>: <message>", and every later call throws "Rapier is unusable after its panic
  in …" instead of an unrelated "memory access out of bounds".
- A hero removal now marks the statics world for a step, like a structure removal.
**Why:**
- A panic leaves Rapier's WebAssembly memory unusable, so it can't be caught and retried; the shape that panics has to be
  kept out of rays.
- Triangle meshes don't use the convex ray cast. They make poor solids for the character controller, so the hull stays
  for everything but rays.
- The test replays the crash's exact ray against the exact ramp. It fails with "unreachable" before the fix. The seed
  can't be replayed: any change to ray answers alters the match before tick 66,531.
### D-SYS-025 · 13/12/2026 — Fledglings grow over the match: spirit resist, Mender damage, siege damage; bounty retuned
**Decision:** on top of the 1.5% a minute and the +50% at 35:00, fledglings spawned later get the reference's growth
(`WAVES.growth`): Song resist 0 at the start, 20% at 25:00, 70% at 50:00 (linear between); the Mender's damage +3% a
minute; damage to structures 0% at 10:00 rising to +25% at 30:00. All fixed at spawn. To keep the D-DIR-017 marks
against sturdier fledglings the bounty is 100 × min(6.5, 1 + 0.4 a minute) (was 110 × min(4.75, 1 + 0.16 a minute)).
**Source:** deadlock.wiki Troopers page (resist, medic ramp, objective ramp, +50% at 35:00, bounty 100 + 2 a minute).
**Measured** (`tools/pacing.ts`, 8 matches, medians): net worth 1.88k / 7.37k / 13.9k / 26.3k at 3 / 10 / 16 / 24 min,
all inside ±15% of target. 30:00 had no sample: matches end at 24–29 min (a gap unchanged by this).
### D-SYS-024 · 13/12/2026 — Displacement chains: no stacking in flight, 1 s immunity after (Hotfix 3.3)
**Decision:** a hero ignores any new displace (knock-up, push, pull, along) while one is under way and for
`DISPLACE.immuneS` (1 s) after it ends (landing or knock-up timeout). One choke point: the `displace` handler in
`src/sim/physics/effects.ts`, so area pulses, zones, carrying walls, Roc flaps, thicket slams, melee heavy knockback,
bots' chained abilities and landing re-triggers all obey it. Once-per-cast-per-target is implied (a cast's second hit
lands in flight or in the immunity window).
**Source:** deadlock.wiki (Knockdown page) states no immunity, once-per-cast or pulse rule, so this is the fallback
rule. Reported by the user: area knockbacks were impossible to escape.
**Test:** controller.test.ts, spamming three sources every tick leaves a hero displaced at most 60% of any 5 s window.

### D-SYS-026 · 13/12/2026 — Pacing on the combined build: structure health and a longer trooper bounty ramp (WP-C)
**Decision:** on integrate/w5 bbcbe37 (investment bonuses, Roost hub, lane lock) the economy already met the D-DIR-017
marks but matches ran 26.6 min with the first Hawk at 14.2. Structure health is now Hawk 8 500 (was 11 500), Heron
26 000 (12 000), Warden 40 000 (7 000), Shrine 70 000 (12 000), Patron 200 000 (20 000): the first Guardian falls early
and the later structures hold, as in the reference (Walkers 6 000 rising by 3 000 as their lane-mates fall, a 35:00
fledgling surge, a Patron fight that decides the match). The fledgling bounty cap rises to 7.2 (100 × min(7.2, 1 + 0.4
a minute)) so net worth at 16:00 stays inside ±15%.
**Source:** D-DIR-017's reference marks; the wiki gives no first-tower times, so the targets are the first Guardian at
about 8–10 min and the first Walker at 20–25 min from the reference footage notes (gap-audit-3) and a 33–40 min match.
**Measured** (`tools/pacing.ts`, 20 seeds, medians, on integrate/w5 b8ecab0): net worth 2.07k, 8.4k, 14.3k, 26.3k, 35.8k at 3, 10, 16, 24, 30 min (3:00 is +22%, the rest inside 15%); match 37.3 min (29.2-45.8), 20/20 decided; first Hawk 10.5, Heron 21.0, Warden 24.3, Shrine 29.4 min.
**Open:** max HP multiple at 24:00 and 30:00 is 5.1 and 6.8 against 3.8 and 4.8, from the investment bonuses, not this change.
### D-SYS-027 · 14/12/2026 — An unshot seed pod goes to whoever killed the minion
**Decision:** the pod's share (`POD.shareOfValue`) is no longer lost when it withers unhit: it pays out to the heroes who
got the instant share (the last hitter as `lastHit`, or the in-range enemy heroes split evenly as `share`). Secure and
deny are unchanged; golden Egg pods keep the courier rule; a kill with no credited hero still loses the pod.
**Source:** the user: "the souls appear above for a chance to be denied but if left they go to the person who killed the minion".
**Note:** no `pod.resolved` is emitted on expiry (its `outcome` is `'secured' | 'denied'` and the client maps both); `seeds.gained` carries the payout.

### D-ARCH-041 · 13/12/2026 — No stuck minions: falling, ledges, levels and idle velocity (Hotfix 3.6)
**Decision:**
- **They always fall.** A fledgling standing still (`stand`), and a stunned or rooted fledgling or Thicket creature,
  still applies gravity unless physics is moving it (`physics:displaced`). A creature knocked below killY goes home.
- **They keep off drops.** `holdAtLedge` (`world/neutral.ts`) turns an on-foot step into a drop below the unit's floor
  into a full step along the edge, on whichever axis keeps it on its ground, or stops it if neither does. A
  fledgling's floor is its lane track's height at its place, less a step (0.45 m). A creature's is its camp's ground,
  less a step. Dropping from a deck above that floor to the floor, and falling, are unaffected. Units still ignore
  walls (D-CTRL-002).
- **Scrappers don't hold targets on another level.** A melee fledgling rejects a unit or hero more than its reach above
  or below it. Inside its slot ring but out of reach, it closes in on the target itself. A fledgling stopped dead at a
  drop ignores that target for 3 s (`shun`, hashed) and walks on for a retarget (0.5 s) before it picks again.
- **Idle camps stand still.** A camp going home → idle zeroes its creatures' horizontal velocity.
- **The check stays.** `tools/stuck.ts` flags a fledgling or creature that has a goal but moves under 0.5 m in 3 s, or
  that stays over 0.5 m above the ground for over 1 s without falling, riding, being displaced, or being knocked up.
  Every `npm run sim` match runs it and reports `stuck` per match and in total. `release-matches` fails on any.
  `tools/stuck.test.ts` runs 3 minutes of seed 1 (129 reports before the fix, 0 after).
**Why:** the user saw minions "stuck on objects or in the air" on main (Release 3 + Hotfix 3.1). Over seeds 1–3, 15
minutes each, the watch found 2,450 reports:
- 1,300 in the air. A ride ends on HP loss, a stun or a root with the rider at cable height (~12.6 m) and vel zeroed,
  which is correct. But a dropped rider with a target in reach called `stand`, which skipped gravity, so it hung there.
  The Scrappers under it then stood at their slots forever, out of reach.
- 143 Scrappers in the Riverbank bed (y −10). They had chased a hero off the bridge edge and could never step back up.
- Scrappers deadlocked with targets 2.6–6 m up on balconies and bridges.
- The first 20 release matches with the gate found two more cases. Each was a Scrapper stopped dead at a drop (the
  Riverbank bank by the bridge end, the rim of a 2.5 m sunken stair in a base), switching each tick between two
  targets across it. The slide and the 0.5 s re-pick delay fix both.
- 53 creatures "running on the spot": steering only runs while a camp fights or goes home.
No case came from dressing, props, steps or crowding: units ignore walls and step 0.45 m. After the fix: 0 stuck units in
the 20 release matches (seeds 1–20, each to the end).
**Amended (Hotfix 3.6, 13/12/2026):**
- **A slide follows the edge.** A unit already sliding along one axis keeps sliding that way until a full step is safe,
  or until both axes are blocked and it stops dead. It no longer re-aims at the target every tick.
- **The watch reads the unit's ground cell.** Units stand on the ground under their 0.25 m cell's centre (the physics
  cache), so "floating" counts the higher of the ground under the unit and under its cell's centre.
**Why:** main with the first pass (cf64711) still had stuck units in `npm run sim -- --matches 10`:
- **Seed 10, 12 Scrappers.** They stood on the Riverbank bridge's east edge, 5 m from a dawn fledgling on the
  diagonal east bank. Each re-aimed slide along the edge passed the target's line and turned back, so they jittered
  in place at 5 m/s for good, a fresh wave each time from 6:00 to 19:30. Now they follow the edge off the bridge end
  and along the bank to it. The match ends at 32.4 min instead of 42.5.
- **Seeds 6 and 8, one Slinger each.** It was shooting from an 8.5 m ledge by a base and stepped 7 cm past the edge,
  still in the same ground cell. It stood there with its body over the ledge and fell as soon as it moved on. This
  was the watch's false positive, not a stuck unit.
Neither case came from the knockback immunity (D-SYS-024) or the hero slide changes (D-PHYS-007). Those only changed
where the matches went. Release matches after the fix: 20 completed, all decided, 0 stuck.
**Amended (merging main into integrate/w5, 13/12/2026):**
- **A camp goes idle only once its creatures have landed** (`vel.y` is 0) as well as being home. Idle camps aren't
  stepped, so a creature still falling stayed in the air.
- **Below its floor, a unit keeps within a step of where it stands.** A unit already below its floor (in the bed, on
  a stair down) was not guarded at all. Now it may not step off more than 0.45 m below the ground it stands on.
**Why:** release matches on the merge e97967a had 1 stuck unit. In seed 19 a camp 22 toad going home walked off the
side of a cellar stair, through the wall, toward the cellar floor 1.7 m below. Its camp passed the flat-distance home
check mid-fall and went idle, so the toad hung 0.87 m up. After the fix: 20 completed, 0 crashed, all decided, 0 stuck
(23.8–34.9 min).

### D-LEVEL-015 · 13/12/2026 — The Old Mill Bridge is the lane's full 18 m; the Hollow is entered by two 3 m ramps (hotfix)
**Context:** the user, on main c7d4fcf: "the floor above midboss has no collisions". Riverbank is 18 m wide, but the
bridge was 10 m, so 4 m of paving on each side hung over the pit. Offered a paving trim (768ca54), the user chose:
"wider bridge pls id rather have smaller entrances to midboss".
**Decision:**
- **Bridge:** the deck spans x −9..9 (`RIVERBANK_HALF`), z −22..22, at y 0, so all the paving over the Hollow is
  walkable. Whole rails 1.4 m tall (`HOLLOW_RAIL`) run just outside it, rim to rim. The old rails had 4 m drop gaps.
- **Entrances:** the east and west ramps, on z = 0, so the same distance from both flocks, are the only ways down on
  foot. They narrow from 4 m to 3 m (`HOLLOW_RAMP`). Parapets 1.4 m tall wall the rest of the rim (the four diagonal
  edges and the east and west edges beside each ramp head). Before, the whole rim was open.
- **Vaults stay:** a rail or parapet is a mantle, not a wall. Mobile birds can still vault and drop in; the ramps are
  the chokepoints for everyone else. Bots that may mantle use those links (nav ranks them after walking).
- **Unchanged:** the Roc's home (0, −10, 0), its leash (radius + `ROC.hollowPadM`), `ROC.hollowMaxY`, the Hollow's
  footprint, the camps, nests and pickups around it. Nav is built from the prims, so it follows. A cover barrel stands
  on the bridge in place of the old rail stubs (the lane needs cover every 10 m).
**Why:** the user's call. Two narrow ramps make the Roc fight a hold-the-door fight, closer to the reference's pit.
**Tests:** `main.test.ts` checks every point of the deck holds a hero, and that walking the pit's boundary finds
exactly two openings, 3 m wide, at the ramp heads. `ai.test.ts` checks that walk-and-drop routes from both Home Roosts
reach the floor in both wells by a ramp, and that five bots called to the awake Roc reach the floor and hit it.

### D-LEVEL-016 · 14/12/2026 — The map rework: 440 m base to base, side lanes bowed to ±185 m, a middle band, four districts
**Context:** the map assessment (`docs/reference/map-reference.md` §5, §8) measured the reference at about 480 m base
to base (±15%), with its side lanes 0.43–0.47 of that from mid. PERCH is 292 m, with side lanes at 0.33. All four
quarters are one layout, so the map reads as derivative. The user left the scale to the EP, who approved the proposal.
**Decision:**
- **Scale:** spawns at z ±220 (440 m base to base). The mid lane (riverbank) runs straight on x = 0. The side lanes
  leave their gates at x ±48 and bow out to x ±185 at the middle, so side offset / base to base = 0.42.
- **Band:** a transitional band 50–60 m deep (56 m: z ±28) across the middle. It holds the Hollow (unchanged from
  D-LEVEL-015), two raised rune bridges, the Egg Perches, and cover. Linked lofts (teleporters) need a sim feature:
  this is requested, not built.
- **Districts:** four original bird-world places, about 165 m each, between the lanes, one per quarter. Each has its
  own landmark shapes, height profile and route pattern. Dusk's half is Dawn's mirrored in z, so each flock has one
  layout on its left hand and the other on its right, as the reference swaps its lanes. D-EP-002 applies: principles
  only, no layout, names, buildings or art from the reference.
- **Four landmarks on two layouts:** Layout A (west, the works: Kilnyard for Dawn, Ropewalk for Dusk) and Layout B
  (east, the gardens: Abbey Orchard for Dawn, Glasshouses for Dusk) are each mirrored in z, so play is fair. Each
  flock's district has its own landmark crown above anyone's reach, on the same footprint: kiln stacks or rigging
  masts, tower pinnacles or a glass canopy. They are authored in `centre`, which is not mirrored.
- **Four Dens:** the neutral Magpie Den is mirrored in x as well as z (x ±66, z ±16), so every flank has one.
- **The standing level rules (D-EP-053) on the rework:**
  - Each lane climbs onto a 3 m causeway between its Heron and Hawk.
  - Bridges at 7 m cross each lane: four over each side lane and two over mid.
  - Each side lane has a 7 m gallery along its outer edge. Its stairs are 40 m apart or less, and the outer frontage
    is set back 3.5 m to make room.
  - The mid lane's two frontages block sight. Baffles stand behind their gaps, and the stall sits in a closed recess.
    So no lane sees another except across the band and on the gate aprons (20 m).
  - rework.test.ts holds the rules on the rework's own dimensions.
- **Density** (`rework-fill.ts`): the districts were mostly open ground with scattered huts, then scattered small
  boxes. Now building blocks are packed greedily on a 1 m lattice, largest first (25, 21, 17, 13 and 9 m, with 6 m
  ranges for slivers). They keep 4 m alleys between them and 2 m from the districts' buildings, stand right up to
  hedges and low walls, and keep clear of camp clearings (9 m), room gates, every anchor and the districts' nav points.
  - **25 m blocks:** two dressed buildings (7 m, and 10 m every other time) either side of a covered passage through
    the ground floor, with a stair to the 7 m roof.
  - **13 m blocks:** every other one is a walk-through hall. The rest are dressed blocks of 7 or 10 m with a stair up
    one side.
  - **Raised walkways:** 3 m decks join 7 m roofs that face each other across an alley of 4–8 m.
  - **Streets:** one street is left open south of the gardens' first room so the crossing there keeps its length.
  - **Layout B redesigned for density:**
    - The mound's steps carry buildings: three on the lower step, two on the upper, with the ramps, Chimneys and paths
      in the alleys between.
    - The garden rooms are walled and roofed rooms you walk into: brick walls to an 8 m roof, doors under lintels where
      the gates were.
    - The orchard is one court round its camp: 7 m ranges west, north and east, the mound to the south.
    - The tower's crown, the camps, Nests and anchors are unchanged.
  - **Building cover in plan view** (anything solid above 2.5 m): 47% of Layout A, 50% of Layout B.
  - **Lane-to-lane foot routes:** 213, 207 and 145 m, against 225, 219 and 149 before the density work.
- **The band is built up:** the same fill packs blocks, halls and walkways into the band between the Hollow and the
  side lanes (|x| 30–165, |z| 8–26), clear of the Dens, the lofts' Vines and the Perches. The centre line's 16 m strip
  stays open for its sight line, with one row of crates and low walls beside it. A 6 m nav grid runs through the band's
  streets. Routes into the band are as short as before or shorter: the gardens to the east Perch is 47 m.
- **The map edge hugs the lanes:**
  - Beyond each side lane's gallery is a 10 m strip of side rooms under a 7 m roof that widens the gallery. Dividers
    every 12 m make alcoves open to the lane, and every third alcove has a front wall with a door.
  - The 16 m boundary stands behind the strip.
  - The ground outside the lens and beside the bases is a town backdrop, not a grid of squares. Each 24 m cell holds
    one, two or four unreachable buildings of 12–23 m, with gables, flat roofs or a set-back top storey.
- **No plain walls, no wall across the lane:**
  - The fill's solid blocks and both mid-lane frontages carry Building records and facade marks, so the client draws
    doors and windows on their lane faces and backs.
  - The causeways are road, like the lane, so they read as the street rising.
  - The mid causeway's ramps are 14 m long (12°).
- **Side-lane shape kept:** running the side lanes parallel to mid through the middle third (x ±185 for |z| ≤ 73) does
  not fit the travel-time limit. It makes each half of the side lane 7% longer and moves the lane 29 m out at z −100,
  which adds about 13% to the lane-to-lane crossing there.
- **Updrafts:** ride speed 18 m/s on mid and 21 on the side lanes, the reference's zipline speeds. They keep ride
  times near the reference's on the longer cables. This is the movement owner's change (per-lane `rideSpeed`), to land
  with the swap.
- **Phasing:** phase A is a greybox blockout in `data/rework.ts`, opt-in via `PERCH_MAP=rework` (Node) or
  `VITE_PERCH_MAP=rework` (client) until the swap. The default map and its tests are untouched. Steps: 1. lanes and
  band; 2. bases and structures; 3. one district at a time. Every commit plays end to end. Phase B is art and
  dressing.
- **Phase B, the swap:** the rework is the default map; `PERCH_MAP=classic` (or `VITE_PERCH_MAP=classic`) builds the
  old one for now. The old map's tests are ported to the rework's coordinates and counts. Tests whose subject the
  rework does not have are deleted (enterable buildings, rooms, ladders, Hides, Bough Springs, ivy curtains, the
  Cellar Run, jungle zones, indoor camps, Pinewood's nest platforms, the old Hedgerow traversal course).
  - **Deviations, logged:** Chimneys rise 3.5–7 m onto the sheds and terraces, not GDD §3.8's 8–14 m, and there are
    17 a half, not 6. The fronts are 5–7 m against D-EP-054's 10 m median, the side-lane frontage is plain slabs,
    and only the mid lane's west side has 8–12 m drop roofs. The frontage tests are skipped (not loosened) until a
    verticality pass raises the Chimney-carrying buildings to 2–3 storeys (STATUS, open requests). The dressing tests
    (props, wires, landing boards, nest crowns) wait for the rework's dressing pass.
  - **Fixes the old tests found:** the mid stalls' recess opened to the lane by a 5 m ramp off the causeway (it was
    reached only by a jump link), the Shrines moved to x ±12 so a breached wave walks straight to them, Vines up the
    two drop roofs that had no way up, and a few anchors and prims set right.
**Why:** closeness to the reference (the user's top priority) in scale, lane spread and district variety. 440 m, not
480: PERCH heroes run 7 m/s against the reference's faster base speeds, so the walks stay close in seconds.
**Tests:** `rework.test.ts` checks the scale, that every lane is open ground its full width with headroom, foot routes
from both spawns to every tower, shop, rune, Egg Perch and the Hollow floor, and the bounds. The collision audit runs
on the rework with `PERCH_MAP=rework`.

### D-LEVEL-017 · 14/12/2026 — The map restructure, phase 1: the ring skeleton (point symmetry, offset bases, terraces, trench)
**Context:** the user ordered a restructure after the reference study (`docs/reference/map-study.md` on docs/map-study,
11a approved by the user; widths range-sphere checked in e783eb6). Phase 1 is the skeleton only: no district contents.
**Decision:**
- **Opt-in until the districts land:** `src/sim/world/map/data/ring.ts`, built when PERCH_MAP / VITE_PERCH_MAP is
  `ring` (`loadRing()` for its own tests). The rework stays the default, so its tests, Bot AI's sweeps and the game keep
  working while phase 2 fills the districts; the ring becomes the default then.
- **Symmetry:** `MapSpec.symmetry: 'turn'` makes Dusk's half by half a turn about the centre ((x, z) → (−x, −z)), not
  the z-mirror. Each side lane's Dusk half is the other side lane's Dawn half, turned (pinewood is the +x lane,
  Dawn's left; hedgerow the −x lane). The mirror stays the default for the rework and the classic map.
- **Footprint and bases:** a play circle of 245 m radius inside a ring wall (stone); the minimap draws its ground as
  an ellipse, not a square; bases at (±35, ±220) on +17 terraces
  (62 m radius) with a 7° slope ring (24 wedges) down to the +10 plateau.
- **Lanes:** mid 19 m, sides 13 m (study §4). The mid lane is an S (x = 35 to the Heron, bending to x = 0 at the Hawk
  and over the pit). The side lanes follow the study's arcs: Dawn's left Hawk at (222, −50), its right at (−195, −55);
  the left one is its lane's widest point. Gate to gate: mid 416 m, sides 631 m (1.52x; patron to patron about 466 and
  685 m against the reference's polylines 460 and 683 m at 440 m scale; its walked paths are 3 to 8% longer).
- **Terraces (curved outlines, after the EP's review):** each terrace is an outline whose edges curve: flat rims line
  it inside, wedges fall outside along its slope edges, strips fill it. Plateau +10; lowlands +6 round the outer Hawks,
  their edges following the lane's bend (27 m slopes, 8.4°), falling to the trench's ends at 6.6°; the trench's
  wavy cliff edges set its width (48 to 80 m), its floor +3 at |x| ≥ 130 falling 6.5° to −5 at |x| ≤ 60; the pit (44 x 48 m round the Hollow's 22 m circle) at −18 with two 30° stairs; the mid
  lane dips to +6.5 and crosses the pit on an 11 m bridge. Lanes stay within 9° and 0.45 m steps (ring.test.ts).
- **Trench:** two skybridges at x ±108, deck +23, stairs from the plateau at both ends, the rune spots on them; a neutral
  Magpie Den each side ((∓60, −5, ∓16)); four teleporter pads at (±70, ±12) as stubs (prims only, no sim).
- **Phase 1 keeps:** a roost, one stall per lane behind its Hawk, warden pairs 6 m either side of the lane, shrines at
  (B.x ± 45, B.z + 15). No camps, nests, thickets or climbs yet (phase 2).
**Consequences:** collision audit 0 on the ring; ring.test.ts covers symmetry, heights, widths, slopes, travel and nav
reach. Phase 2 (districts A to D), then phase 3 (hardening, e2e, the 20-seed sweep), then the swap.
### D-CAM-004 · 14/12/2026 — Indoor camera: the boom shrinks to fit, slides to the pivot and eases in (hotfix)
**Context:** the user: "the camera is buggy when you enter a building probably to do with proximity". Reference frames
(Twitch 2923707869 t07620 and t07500): indoors the camera keeps the same over-the-shoulder offset and almost the full
boom, the hero stays whole in frame at about 3 m with walls, floor and the door frame visible around them; close walls
are cropped by the frame rather than the camera diving into the hero's back; at the door (t07500) the jamb is simply
beside the hero and the view changes steadily. No frame shows the camera inside geometry or snapping to the hero's head.
**Cause (reproduced by walking a hero through every ground door of the main map, `indoor.test.ts`):**
1. The sphere cast started at the pivot with a fixed 0.25 m radius. A hero within 0.25 m of a wall, lintel or low ceiling
   read as blocked at distance 0 and the boom collapsed to the 0.6 m floor in a single frame (a 2.3 m pop).
2. The pull was applied along the aim direction, but the cast checks the pivot-to-shoulder line, so the shoulder point
   stayed inside a wall beside the hero (0.2 m or more inside the solid, every frame, in doorways).
3. The 0.6 m floor could itself sit inside a wall; snap-in was one frame.
**Decision:** the cast sphere shrinks (down to 0.06 m) to fit a pivot that is already near a surface; the pulled camera
slides along the pivot-to-shoulder segment that was cast (so the shoulder offset shrinks with the boom, as in the
reference); pull-in moves at 40 m/s (a jamb crossing the boom takes about 3 frames, not 1; a cold start still snaps);
the minimum boom is 0.3 m. Recovery stays 6 m/s. This supersedes D-CAM-001's "along the aim ray": the look direction is
unchanged, only the camera's position differs (it is nearer the hero's centre line while pulled in).
**Tests:** `indoor.test.ts` walks a hero in and out of up to 12 doors both ways at 4 m/s and fails on a boom change
over 1 m in a frame, a settled camera closer than 0.04 m to a solid (near plane 0.05), or more than 4 frames inside one.
Before the fix it failed on 20 of 24 walks (pops of 2.3 m, camera 0.2 m inside walls).
### D-SYS-028 · 14/12/2026 — Song damage works on structures: areas and damage over time count, no Song halving
**Decision:** the user reported "song power doesnt work on towers". GDD §7 zeroed area and damage-over-time damage to
structures and halved other Song damage; that came from our GDD, not the reference. Now structures take full Song damage by
every route (direct, area, status); `COMBAT.structureSongMult` is 1. Melee stays at 0.5 (the wiki is silent on melee against
objectives; unchanged). The weak-point ×1.5 on weapon hits stays (the wiki says brazier-head hits on a Guardian count as
headshots; Base Guardians take none, which we don't model). Structure spirit resist stays 0%, as in the reference.
**Source:** deadlock.wiki/Lane_Guardian (Spirit Resist 0%; spirit damage scales only with match time; a "Damage to
Objectives" table cuts only named abilities, mostly to 50%), /Walker (Spirit Resist 0%; Stomp and fire ground are Spirit
Damage), /Base_Guardian, /Shrine, /Patron (same table; no area or DoT exemption). No source exempts area or DoT damage.
**Not done:** the per-ability objective cuts (Bebop Hyper Beam, Infernus Flame Dash, Seven Storm Cloud, Victor Aura of
Suffering and others 50%, Graves 75%, Haze 20%) are on named reference abilities we don't have. A per-Song-ability
`objectiveMult` is the route if one of ours proves too strong against towers. Sources disagree on exact numbers across
patches (objective spirit resist 50% to 40% in one patch), so none was copied.
**Tests:** `damage.test.ts` (area, status and direct Song hurt structures; melee halved; weak point).
### D-LEVEL-018 · 14/12/2026 — The backdrop floor leaves the playfield (hotfix: green ground you fall through)
**Context:** players still fell through green ground after D-LEVEL-014's audit.
**Found:** the forest backdrop's grass plane (6 km, at y -0.3, "never collides") lay under the whole map. It hid every
sunken floor (the Hollow at -10, the lane basins, the Thicket pits and ramps) under a green sheet nobody could stand on.
The audit missed it because it kept only triangles with a vertex inside the bounds, and this plane's corners are 3 km out.
About 20 surfaces over 1,000 m² in all.
**Decision:** the floor is a ring with the map's footprint cut out. The audit keeps any triangle that overlaps the bounds
and rasters only inside them. A strict pass (`auditCollisions(map, true)`, `npm run collision-audit -- --strict`) takes
grass and moss alone, with no capping filter and a 0.75 m square at 0.35 m; `collision-audit.test.ts` expects 0 from both.
**Left:** earth sett mounds and roof-ridge caps (brown, domed or 0.5 m wide) and moss strips 0.33 m over a ledge; none read as ground.

### D-LEVEL-019 · 14/12/2026 — The map restructure, phase 2: the ring's four districts, teleporters, crate value
**Context:** the user approved the ring skeleton (D-LEVEL-017) and asked for Phase 2: four unique districts on the
approved kits (map study §§6–9, 11a), every building enterable, teleporters that work, crate value held.
**Decision:** the districts are authored once each in the map's centre (`data/ring-districts.ts`), so none is a copy or
an image; `MapSpec.navWhole` builds the nav graph over the whole map. A (Dawn, +x) and B (Dusk, −x) take the plain kit,
C (Dawn, −x) and D (Dusk, +x) the rich one, so each flock owns one of each and the diagonal partners match exactly
(ring.test): plain 1 weak, 8 medium, 2 strong and 2 vault camps, 2 shops, 3 vents, 5 ropes; rich 1, 5, 4 and 4, 3
shops, 6 vents, 3 ropes; each 120 crates (20 woven, 3 keepsake) and 5 Berries. Five halls per district (1F to 3F,
stairs inside, ropes or vents to the roofs, two to five doors on at least two faces); the only solid masses are a route
wall and a sightline block each. The lane stalls go; the district shops and the two trench dens remain.
Teleporters: a hero standing on a pad for 1.5 s arrives on its pair and must step off before going back (`TELEPORT`,
`sim/world/teleporters.ts`); the ring links its four trench pads in two half-turn pairs. Bots ignore them for now.
Crates: 480 on the ring against 92 on the old map, so `MapData.nestValue` scales each sprig to 0.19: about 7,070
seed at 0:00 against the old map's 7,296.
**Left:** dressing and art for the halls; bots using teleporters; the reference's 2-storey arcades with balconies.

### D-LEVEL-020 · 14/12/2026 — The ring's districts become towns: street grids of terraced halls, about 41% built
**Context:** the EP found the Phase 2 districts read as a few small boxes on open grass: 77–83% open, 6–14% covered,
7–12% multi-storey on the study's grid (§6: about 50% open, 20% covered, 25% solid). The user forbids filler, so the
new cover has to be enterable halls. The ring-top view also showed four blue squares between the wall and the square
bounds.
**Decision:** each district is a street grid in its spec (`zStreets`, `xStreets`, 6–8 m, plus 3 m alleys), and every
block is filled with rows of halls, 1F to 3F, terraced side by side so their frontages make the streets
(`layHalls`). Each hall is fitted to the district's footprint: plateau ground clear of all lanes, the base slopes and
the skybridge stair feet. Every hall has doors on its two street faces. A 2F or 3F hall also gets stairs, and the
tallest get ropes. The kit's anchors are placed from the open ground, not by hand: strong camps in the two plazas,
vaults in the largest 1F halls, then weak and medium camps, shops, vents (by the tallest roofless halls) and Berries,
spread by farthest point. Nav runs down every street. The tallies are unchanged and still match diagonally. Built
cover is now A 43%, B 41%, C 41% and D 42% (open 55–58%, 1F 20–25%, 2F/3F 15–22%, solid 1%), and a ring test holds it
at 40–50%. A grass skirt outside each wall segment fills the corners up to the bounds.
**Left:** the reference's 20–25% solid (the user's no-filler rule keeps it at 1%); arcades and balconies; dressing.

### D-AI-020 · 15/12/2026 — Bots navigate stacked floors: layers, every floor seeded, a 3D nearest node, ropes and pads (map assessment 13.2, item 1)
**Context:** the restructured map stacks floors: the hall lane at +6.5 over the inner level at −1.5 over the arena at
−18, plus cellars, passages and deep lines, with ropes indoors, launch vents and teleporter pads. Bots knew only the
highest ground under each waypoint, never took ropes (their cost was Infinity) and had no teleporter links.
**Decision:**
1. **Layer contract (frozen).** `MapLayer = 'street' | 'under' | 'deep'` and `MapData.layerVolumes` (axis-aligned
   boxes; the first that holds a point wins; 'street' outside them all) in contracts/map.ts, and `layerAt(map, pos)` in
   src/sim/world/map/layers.ts. The Level Designer fills the volumes; the minimap and `Nav.layer(i)` read them.
2. **Every floor seeded.** Authored waypoints (`nav` hints such as the ring's lattice) and generated points (corners,
   ramp ends, lane samples) now put a node on every standable floor under them, not just the highest. Anchors keep
   their one floor. A ramp longer than two link radii gets a node every 10 m up it (the arena ramps).
3. **A 3D nearest node.** A node more than `NAV.floorDy` (2 m) above or below the point scores `NAV.otherFloorM`
   (60 m) worse, so a node through a slab never beats one on the bot's own floor (stacked floors are ≥ 3.5 m apart).
4. **Links.** Stairs, ramps, one-way drops and mantles come from the ground profile as before. Mantles stay capped at
   the controller's 2.4 m (`MANTLE.maxHeight`, measured from the last ground): the brief's 3.6 m (`REACH.jumpMantle`)
   is a height no hero can mantle. Ropes, Vines and ladders cost ×2 (a 4.5 m/s climb against a ~7 m/s run) and every
   difficulty takes them. Launch vents stay one-way Spring links to their fixed landing. Teleporter pads link to their
   pair (`NavLink.teleporter`), costed as the 1.5 s channel at 7 m/s.
5. **Bots on those links** (movement only; no decision logic changed). On a teleporter link the bot stands on the pad
   through the channel, and gives the link up after the usual stuck time. On a rope its route climbs, it faces the
   rope, because the climb runs on forward and a fight's aim would climb it backwards; it presses no Jump into a rope
   (a Jump on the grab lets go). A rope grabbed by strafing into it in a fight is let go: over five 10-minute rework
   seeds the time bots hung on ropes went 6.4 s (before) → 88.8 s (ropes on routes, no rule) → 1.9 s.
6. **Build time.** The neighbour search is bucketed, each node's neighbour distances are taken once, and `surfacesAt`
   finds the prims over a point once. The graphs are unchanged (hashes checked on classic, rework and ring). The ring's
   nav build was 269 ms before, over the 250 ms budget; it is now about 220 ms. `main.perf.test.ts` now times each
   spec against its own cached build: it compared the classic spec with the default, which is now the rework.
**Left:** the classic map (PERCH_MAP=classic) has had a 19-node graph since 22449e3. Its Roost's only way back from
the lanes was a 3 m jump onto the Patron dais, and `NAV.extraLinks` are added only after the build has pruned what
can't get back. Chimneys stay at Infinity.
### D-LEVEL-021 · 15/12/2026 — The ring's middle, stage (a): no trench; arms, hall, cistern arena, crossings (build brief 13)
**Context:** the map assessment (part 13, approved with the user's picks in 13.8) found no trench in the reference:
the middle is town ground with two sunken street arms, a hall stacking three fights over an enclosed boss arena, and
side lanes that cross at grade. The user dropped the sunken court (#28): nothing is copied for it, and its footprint
stays ordinary +10 town ground until a later pass picks one signature feature per district.
**Decision:** `ring-middle.ts` builds the band |z| < 45 by void carving (13.2 item 4, `carve.ts`): Dawn's half of the
ground (the terraces' axis-aligned boxes a void reaches, the band at +10 and +3.5, the hall's roof tiers) less one
list of voids, copy A's and their half-turn twins, merged into boxes; build.ts turns the result. Curved rims and slopes
are not carved, and the build throws if a void reaches one. Ramps, stairs, bridges and decks are added after carving.
Built as briefed: arms at +0.5 (16 m, skewed 8 m, carved in 6 m steps, so their walls jog 0.6 m), flank terraces,
stairs A and B, plazas at −1.5 and rises to covered streets at +3.5, crossings at +3.5 with the +10 walkway, two
bridges per arm at +8.5, the cross-shaped hall (lane +6.5, inner level −1.5, roof tiers to the +17.5 crown with stairs
between them), the arena (oval terraces −12/−15/−18 under a −4 roof, cistern columns as cover) and its two roofed
ramps, side vaults and their shafts (rope behind `RING_FLAGS.vaultRopes`, capped while off), and the +23 buff perches
(runes) with two ropes and two launch vents each. Eggs sit in the covered streets (±185, +3.5, ±5); the hall shops in
the hall's notches (#17). `layerVolumes` tags the arena, ramps, inner level and shafts 'under'. Districts stay off the
band. Tests port the walk test (1 m steps, mantles to 3.6 m) and checks 1 to 4, 6, 7, 10 and 13.
**Departures:** flank terraces at +7.7, not +7.5 (2.3 m up to the town is a mantle; ours cap at 2.4 m). The side
vaults at −10, not −9.5 (2 m above the rim). The hall lane's ramps run |z| 24 to 48, not 24 to 36, in an open cut, so
the mid lane stays within 9° (3.5 m over 24 m); the hall's long arms over that cut are a raised plinth. The roof rim is
+10.4 (a 0.4 m step off the +10 ground, not a 0.5 m kerb nothing can step or mantle). The crossing runs from x 190 to
the wall and z ±27 with slopes to the lowlands at ±45 (the brief's x 200 to 226 would put the side lanes' edges on the
gatehouse), and its walkway (x 190 to 232) carries no objective (we have no rift). The arms' outer ends rise by one
12 m ramp (−1.5 to +3.5). The perch ropes climb posts on the flanks (+7.7 to +23) until the flank buildings exist.
The shaft moved 2 m to (21, −32) so that it stays clear of the inner level. Lane ziplines (pick 5) already exist as
the Updraft cables, ridden only to the rider's own front (D-SYS-018, D-SYS-023), so nothing was built for them.

### D-LEVEL-022 · 15/12/2026 — The ring's middle, stage (b): cellars, Dens, teleporter pads and the walk-in passages
**Context:** build brief 13.4 #22 to #25: four cellars entered by stairs inside buildings, the Dens as neutral shops
reached by a stair and an open hatch (never a lane door), four pads paired within each half, and the walk-in passage
pattern (stairs in, rope out).
**Decision:** carved with the stage (a) voids, all at −3, rooms 4 m high and passages 5 m (the camera test piece's
sizes). Copy A holds Dawn's big cellar (a main room under the south flank, a link, and a concourse under the town with
Dawn's first pad) and Dusk's small cellar (the Den at (107, −3, 31) and Dusk's first pad); the twins give the rest.
The walk-in passage runs from a stair house in the town (x 48 to 60, z −80 to −54) down a stair, 40 m east under the
district to the concourse, and on to a 4 m shaft whose rope rises into a large hall (x 116 to 140, z −92 to −70). The big
cellar's second stair house and the Den's stair house stand on the flanks; the Den's hatch is a 4 m shaft open to the
sky with a ladder. Pads pair within each half: Dawn's (98, −76) with (−107, −49). The four stair houses are enterable
shells with doors by each stair's top; districts keep off the two in the town, and the density test counts them as
built. Tests: pads paired, the Den reached only by its stair or hatch, the big cellar sealed but for its two stairs,
layer tags 'under' for every cellar, passage, stair well and shaft.
**Departures:** one floor height (−3) for cellars and passages, not −3 and −2.5 (a 0.5 m kerb can be neither stepped
nor mantled). The concourse has no gate or side stair; the big cellar's second stair from the flank serves instead.
District D's first street moved from z 56 to z 48 so the district stays 40% built once the band is kept clear.

### D-LEVEL-023 · 15/12/2026 — The ring's middle, stage (c): shallow passages and the sealed deep lines
**Context:** build brief 13.4 #21, #26 and #27, and check 5 of 13.6; 13.8 pick 1 (deep lines sealed and sight-only,
crawl gaps behind a flag). The EP set the hero mantle cap at 2.4 m, to be kept with about 0.2 m of margin.
**Decision:** four shallow passages in copy A (eight with twins), each 4 m wide under a block of the town, floor +5.6
under a 0.2 m crust, with an open 4 m pit at each end, floor +7.8, set in a street: a 2.2 m drop in from the town and
2.2 m down to the passage, and two 2.2 m mantles out. The flank terraces move from +7.7 to +7.8 for the same margin.
Deep lines, carved with the other voids: a gallery at −15.5 (x −36 to 23, z −52 to −36) with three arches at x −16, 0
and 16 into the arena's −15 terrace, each barred by a grille (a movement-only filler and visible iron bars 0.5 m apart: sight and shots pass, heroes don't); a tube
from the gallery's east end through (51, −44) and (51, −30), rising to −3 over its last 39 m and ending 4 m short of the
big cellar; and a short tube west from the gallery, rising to −3 and ending 3 m short of the small cellar. The ends are
rock; `RING_FLAGS.crawlGaps` cuts a 0.8 m high gap through each. Layer volumes tag every deep line 'deep' (listed
first) and the shallow passages 'under'. Tests: each passage entered by either pit and left by mantles alone, roofed;
no walk or mantle reaches a deep floor with the gaps shut or open (0.8 m is no headroom for a standing hero); the bars
pass sight and stop movement.
**Departures:** the tube runs on straight legs (no diagonal) and rises over 39 m, not about 90 m; the short tube rises
to its cellar instead of staying level. The shallow passages share one height instead of the brief's −3.5 to +10
range, and sit under today's generated blocks, to be aligned when the districts are rebuilt. No crawl mechanic exists
yet, so the gaps only open sight. The arena's rim nav grid skips the arches (its points would snap through the rim).
### D-LEVEL-024 · 15/12/2026 — The ring's middle after review 1: no pits, band rewards, ramps, steps, rope houses
**Context:** map review 1 (agent findings, "Fix now" 1 to 8), as the EP ruled them: no pits anywhere; the band's
rewards in the middle; no 6 m cliff at the crossings; reach checked at the real 2.4 m mantle; the pads at the reference's
channel time.
**Decision:** the shallow passages lose their pits and become roofed ways through blocks (`SHALLOW`, copy A): three
galleries, floor +12.2 on a stone plinth over a +10 street, in by a 2.2 m mantle through an arch in either end face and
out by a 2.2 m drop (the Undercroft, x 94 to 98, z −78 to −66, through the Concourse Gate; the Pend, moved off the mid
lane to x 28 to 44, z −62 to −58, between the Lane Watch and the Toll House; the Glasshouse, x 42 to 83, z 112 to 116),
and one flank pend, floor +10, from the flank's edge (a 2.2 m mantle from +7.8) north to z 94. Districts keep 1 m off
their sides and 2 m off their ends. The band gets two weak (tier-1) camps per flock at |z| 31, beside the mid lane's
cut and beside the side lane on the crossing, and three vaults per flock (tier-3 camps in small roofed houses): on the
hall's flank (−60, −26, +10) and at the arm's two ends (162, −32 and 157, 33, +7.8); the districts' tier-1 camps go.
The flank ramps down to the crossings either side of the covered street (x 178 to 190, about 20°). Four 1.5 m step
blocks per wall of the arena's bowl (floor to ring, ring to rim). The perch ropes start on the +17 floor of a
three-floor rope house on each bank (stairs inside). The big cellar grows to x 96 to 160, z −40 to −16; the hall's cut
ends at |z| 36 (a 16° ramp; the mid lane gets a corner at its lip); four walkway pillar pairs (x 192, 207, 220, 232,
clear of the lane edges). Pads move to (96, −65) and (100, 47), each in a 7 m roofed booth, and channel for 4 s:
`Teleporter.channelS` (optional; the default stays `TELEPORT.channelS`), which the bots' path costs read too. A nav
point leads the centre's waypoints at every camp and shop.
**Tests:** an allow-list for open-sky voids; voids and passages at least half width + 2 m off every lane (the cut and
the crossing ramps excepted); each passage roofed and entered at either end by a mantle of 2.4 m or less; check 16;
the riverbank cable 15 m or more over the hall's lane; the ramps; the steps; the rope houses; a nav node within 1 m of
every camp and shop; reach walks at 2.4 m (closure walks keep 3.6 m).
**Departures:** the old district generator's density floor drops to 37% until the districts are ported (the passages'
blocks take its ground). The vaults hold no soul machines (MapData has no such kind).
### D-LEVEL-025 · 15/12/2026 — The ring's districts ported from the step plans
**Context:** map review 1, part 2: replace the detached-box districts with the paper plans (`out/reference/districts`
layout-AB and layout-CD, which pass the planners' 64 checks), ported rather than redesigned, and make the twins less
alike (overlap of each district's buildings with its twin's half-turn image under 0.5).
**Decision:** `data/ring-plans.ts` is generated from the plans (a converter outside the repo) and `ring-districts.ts`
builds it: joined roofed blocks as shells (flat, gable or steep roofs; open roofs as a slab on posts), party doors where
blocks join, stairs, ropes indoors through 2 x 2 m hatches, vents as springs with fixed landings, heals as berries,
walls, sight screens, canopies, trees, planks and ladders, and the jungle kit's hide sheds (`hide`, now with a floor
height). Four farm areas (Orchard, Granary, Rookery, Aviary), each 3 camps and 24 crates at normal pay, themed, with no
marker and no rules of their own. Where part 1's passages run through a planned building it is cut and pieces under
5 m dropped, and the passages keep district ground 2 m off their ends only (the 1 m off their sides goes: the blocks are
the passages' walls); the plans' tier-1 camps go (the band owns them). The Strongroom gets a shaft and rope down to the Den.
Twins: some of B's and D's buildings move a few metres, and D's west and middle (the Lamp Store, Signal House, Seed
Exchange, Lens Works, Glass Market and the Ironworks' east piece) are re-cut on a new grid of ten smaller joined
blocks; items stay where they were (indoors where a new block stands), the ropes and two vent landings move to the
new tall blocks, and two vent pads move to open ground. Canvases cross the streets where the changes opened a line
over 45 m. Roofed share (ground, upper floors and walkable roofs) A 53.5%, B 56.3%, C 58.7%, D 53.8%; longest
sightline 42, 43, 44, 44 m; overlap A/B 0.465, C/D 0.457.
**Tests:** `ring.test.ts` runs the district checks on the plans over the real footprints: twin counts (camps by tier,
vaults, crates, heals, stalls), roofed 50% or more, sightlines 45 m or less, buildings on their ground and clear of
the passages and houses with a door or a job, the farm counts, 6 or 7 safe-band camps per flock, overlap under 0.5.
**Departures:** round silos are built square; the plans' stairs down and soul machines are not built; four stairs of B.s
three granary buildings that fell outside their walls are dropped; seven hide sheds that had no room at their planned spot
stand up to 21 m away in the same district; the pads stay where part 1 put them.
### D-LEVEL-026 · 15/12/2026 — The ring's bases get a roofed spawn tier and launch vents; the plans' stairs down
**Context:** the last missing parts of the brief after the district port: the base was a single +17 terrace (review 1:
no +27 to +35 tier, no base vents); the plans' two stairs down and their vault kits' soul machines were not built.
**Decision:** each base is two-tier (copy A, Dawn; build.ts turns it). The Roost hall stands behind the Patron
(x 14 to 56, z −237.5 to −229.5): a ground floor on the +17 court, the spawn floor at +27 by an inner stair, a roof at
+35.4. Its spawn floor is open to the north (a 12 m arch) where the lane cables leave the hub 6 m above the floor and
cross the Patron at +33. An outer stair each side runs down to the court toward the side lanes' gates. A roofed gallery
runs from each end of the hall, rising from +27 to an open platform at +32, at (85, −195) and (−16, −195), clear of
the side lanes. Each platform has a launch vent (a Bough Spring, apex +38) with a fixed landing on its side lane past
the Wardens, at (114, −167) and (−52, −186.5). Spawns and the Roost move up to +27.
The stairs down are the plans' own: A's in the Packing House (x 92.5 to 111.5, z −73 to −69, its foot under the
Undercroft in a 3.5 m alcove) and B's in b3 (x −113 to −109, z 49 to 68), each from +10 to its concourse at −3. Both
are carved in Dawn's half. Each one's twin half a turn away is filled back in by a plug carved from the same voids, and
the stair and plug go into the district in that quadrant. The vault kits' soul machines (A and B 2 each, C and D 3
each) are carried in the plan data but not built: they wait on the user's ruling, and the vaults stay tier-3 camps.
**Tests:** spawns and the Roost on +27 under a roof; the hall and galleries roofed; a walk from the spawn to every
lane's gate and each platform with no drop over 2.4 m; each vent's pad open to the sky, its landing on ground on a side
lane, its arc clear for a hero's body; the cables clear within 70 m of the base (3 m under, 1 m over and around) and
over the Patron by 1.5 m; the Patron's footing clear. Each stair down is walked to its concourse, and its twin is
street ground. The big cellar is sealed only with all three ways in shut.
**Departures:** the round silos stay square (art pass); no soul machines yet (above). The base's +17 court and wedge ring are kept: the patron,
shrines and lane gates stay on them.
### D-LEVEL-027 · 15/12/2026 — Ring review 2: tests green, nav budget, doors, roofs, sightlines, farms, cables
**Context:** map review 2 on the opt-in ring: 49 map tests failed under PERCH_MAP=ring; the ring's nav build took
586 ms (budget 250); the Granary's yard camp stood 7 m off g2; 23 dead doors; five flat roofs off the nav; 55 to 74 m
sightlines through aligned doors and corner gaps; the Granary and the Aviary did not read as farms; smaller items.
Then the bot agent: on seed 3 a fledgling dropped off a cable onto a Dawn Warden and stuck.
**Decision:**
1. Tests: 47 of the 49 failures were rework-only tests running on the ring (they predate the districts); they now
   load the rework. The rest were fixed at the root: district fabric in the settle pass, Warden plinths, rope steps
   and hatches, a leap-out on the spawn floor, chimneys required only where a map has them, stations mounted from
   within 2.5 m below.
2. Nav: on the ring the shells' floor and roof nav grid is 10 m (the kit's 7 elsewhere); each stair gets a mid-flight
   point and a room-side point by its foot; stair ends stand 2 m off walls. 6031 nodes became about 5930; the build
   measured 210 to 221 ms on a quiet machine. Later runs were under heavy load (other agents): in runs paired
   against the pre-item-8 tree, items 8 and 9 add nothing measurable.
3. The Granary's yard camp moves to (−162, +10, 125), 14 m clear of g2, in sight of every node within 12 m.
4. ThicketAnchor gains `safe` (brief #37), set from the plans: three per district.
5. Doors: a pipeline that walks through every ground door from both sides, keeping party doors only where the
   neighbour has the twin door and its side is clear; stairs 1.5 m off doors; a gate in the Orchard wall at a8's door;
   c-m1-a gets a second door (c-g2 gives up 3 m, the alley is screened).
6. Roofs: every flat district roof has a way up and down: roof ropes on a2n, a6, a7, b2, b4, c-w1, c-e2, d-b1, d-ne2,
   d-nw7, d-t5, d-v1 and d-w3, and g3's rope split at its loft.
7. Sightlines, measured on the built prims at 1 m over the street (under the window sills), with sight-only prims
   (screens, ivy curtains) counted, from every open 2 m cell well inside a district on 72 headings: c-w3-b's stair
   moves off its centre line; wall runs reach past their ends (corners left slits); ivy curtains (GDD §6.8) hang in
   three doors (c-w1 south, d-nw2 east, d-m4 south); three screens close gaps (one each in A, C and D). Every district
   is at 45 m or less.
8. Farms: g4 and g5 become round silos (16-sided stone drums under iron caps), each with a door, so g5 is no longer
   sealed (g4 faces the threshing floor, and g3's south door into it goes); two sack stacks; a kerb round the
   threshing floor; a loading crane. The Aviary Hall's roof is a glass gable on iron ribs, ridge and eaves, over a
   flat roof with no parapet, so the facade dressing does not tile over it. MaterialTag gains 'glass' and 'canvas'
   (palette, SVG and the blockout renderer).
9. The concourse side stairs were built in D-LEVEL-026 (the review predates it). Ten hides in the band, one by each
   surface camp, all within 20 m. A flight at the flank's west end (+7.8 to +10, z −30, about 33°). C's vent lands at
   z −109. The cellars take two tier-2 camps and twelve crates per half; each district gives up one tier-2 camp and
   six twig crates (114 each), so 6 of 52 camps (12%) and 48 of 480 crates (10%) are in cellars (brief 15% and 12%).
10. Cables: Wardens stand 8 m either side of the lane line (was 6), the hedgerow pair 4 m further out; Herons stand
   5.5 m right of it and Hawks 5 m left (the outer Hawk still at its lane's widest point). Every tower is 5 m or more
   off its cable's track, every Warden 7.5 m or more.
11. Prim budget (GDD §6.12): the carve merges each piece on its own, not whole columns; the ring's half and each
   district then join boxes of one material that meet face to face, and cover each plane's boxes again (a wall's piers
   and lintels, a floor's slabs) where that takes fewer. A face with a parapet now rises to the parapet's top in one
   wall, with the roof slab inside it (the shell: the ring and the opt-in classic map; the default map builds no shells
   and is unchanged, prims and nav alike). The space filled is unchanged. Then three cuts out of sight: the terraces and
   the crossings run on under the wall to the bounds, so no rims line the wall and the 48 grass skirts go; the base
   galleries' posts stand 16 m apart (were 8); district trees are trunks only, and the renderer crowns a bare trunk
   (the blockout already did; the dressing now does too, except stilts under a deck). Solid prims fall from 4,439 to
   2,778 (of 3,000); a quarter holds 660 to 715.
12. The deep arches' movement filler is 1 m deep (was 0.5): the nav's 0.5 m samples stepped over it and put eight
   nodes in the sealed deep lines (nav.test, from item 1).
**Tests:** the ring map tests run under PERCH_MAP=ring in every check; new ones for the yard camp, roofs on nav, door
clearance (more than 200 doors), sightlines (45 m), the farms (silos 12-sided or more with a walk in, sacks,
threshing floor, crane, glass roof), cable dismounts (stations and cable ends, dropped or jumped off, land in no
structure; fledgling drops on the lane's stretch land 1 m clear of every structure, 4 m clear of Wardens and Shrines),
band hides, the flank flight and the cellar share.
**Departures:** the ring meets the 3,000 solid prims but not 600 a quarter (660 to 715), and that check still fails:
the EP moves the rest to the v2 port (D-LEVEL-028), which goes live with this map. Merging is near its limit (a 3D
cover would save about 50 more); per quarter the districts hold 360 to 430 (a 2F building with three doors is about
18 prims). The cellar share stays short of the brief. Soul machines still wait on the user's ruling. Visual checks of the silos
and the glass roof are still to be made in the client.

### D-LEVEL-028 · 15/12/2026 — Ring v2: the base as a rectangle with step-ups, the v2 district layouts, the prim budget
**Context:** the ring goes live as the default in this release. The planners redrew the ground
(out/reference/districts/v2/ground-v2) and the four district layouts (layout-AC-v2, layout-BD-v2; check-v2.mjs 0 of 80
failing). The added buildings were B 15 to 16, C 26 to 28 and D 23 to 27. The EP asked for 600 prims or fewer a quarter (GDD §6.12),
cut in this order: second storeys off buildings that are no route, farm or roof link; then merge neighbours; then cut
only where spacing makes a building redundant. Roofed 50% or more, off-lane sightlines of 45 m or less, twin counts,
twin overlap under 0.5, farm areas and the safe band could not be loosened. Three updrafts.test cases failed under
PERCH_MAP=ring.
**Decision:**
1. Ground: the slope fan is gone. The base is one +17 block, a rectangle x -22..90.5, with its front at z -147 (73 m
   ahead of the Patron), running out to the bounds. Each of the three lane entrances has a step-up: 17 to 13 over 6 m,
   a 1 m landing, then 13 to 10 over 5 m (about 34°). Lane paths break at the step edges so the path follows the
   ground. The plateau outline, the Wardens, the Patron, the shrines, the vents and the spawn tier are unchanged.
   Within 121 m of either Patron, district ground keeps 4 m off the base, the steps and the lanes. Footprints match
   ground-v2: A 11,572, B 11,544, C 18,520 and D 18,516 m².
2. updrafts.test is map-agnostic: the evenness tolerance allows for the ring's uneven lane halves, the pinewood
   crossing comes from the lane path, and riders and the hurt rider are checked against the cable and path heights.
3. Layouts: PLANS (ring-plans.ts) are the v2 `plan` entries plus the port's changes from out/probe/v2cuts.mjs:
   - 20 second storeys dropped (a2e, a6e, a10, a11, b10, b12, c-e4, c-m1-a, c-m2-a, c-m2-b, c-n1, d-e1-a, d-t4,
     d-nw1, d-nw4, d-nw5, d-w4, d-w5, d-w6, d-t6). What stood upstairs comes down. b3 and c-e5 keep theirs: they carry
     a reach and flat-roof routes.
   - 41 ivy curtains in doors (A 7, B 9, C 14, D 11). On the built map, every long ray ran through
     aligned doors.
   - One street screen in B (x -100..-94, z 90) on the 48 m street between b6, b7 and b10.
   - Five ground doors opened into another building's wall. c-e5 e -99.5 moves to -86.5, c-r2 n to -137, d-w3 n to
     17, c-m2-a e to -117.8 and c-n2 s to -37.
   - The two party doors (b7/b11 and c-e5/c-e6) stay. b7 n -77 and b11 s -60 are new, so that each side of a party
     door has a way out within 12 m (the door test).
4. Silo drums are 12-sided (were 16; 12 or more reads round) and the threshing kerb has 8 blocks (was 16).
5. Built test on the planner's open point: a11 no longer shields the Orchard's east gate (x 148.5..151.5). At eye
   height, the longest ray from the gate is 40 m (west, along the Orchard wall). Toward the pinewood lane, every ray is
   under 30 m. No screen added.
**Prims:** 2,878 solid (of 3,000), 2,946 in all. Per quarter: A 714, B 751, C 739, D 682. The districts hold 306,
340, 460 and 406; the rest (band, base, mid ground, rim) holds 408, 411, 279 and 276.
**Departure:** 600 a quarter is not reachable within the brief. A needs 114 fewer, B 151, C 139 and D 82. A storey
drop saves about 3.5 prims. Above 50% roofed, the slack left is A 227 m², B 1,426, C 2,695 and D 563. That allows about
0, 4, 8 and 3 more drops, and the 2F buildings left are mostly routes, farms or roof links. The four clean merges
(c-m1-a+c-m2-a, c-m1-b+c-m2-b, c-w1+c-w2, d-ne1+d-ne2) save about 5 each. All levers together give about 3, 14, 43 and
15 against those needs. Roofed share now: A 50.6%, B 53.2%, C 54.0%, D 50.9%. The quarter check still fails; the EP
decides.
The EP then asked for the real targets behind the proxy (D-DIR-013: ≤ 60 map draw calls at Medium, 60 FPS). Measured
in Edge at 1080p, Medium, `?scene=match&seed=1&t=300` with renderCam, alternating default and ring three times: the
ring draws 61 map meshes from a camera in B (default 45) and 57 from a base looking down the mid lane (default 52).
Frame time (rAF, vsync 60 Hz) is mean 19.4 to 20.1 ms and p95 25 ms in B (default 16.2 to 16.4 and 25), and mean
19.8 to 20.7 ms and p95 25 to 33 ms down the mid lane (default 15.4 to 16.0 and 17 to 25). Over 20 ms: 26 to 41% of
ring frames against 4 to 8% on the default map. The ring had about 53 fledglings to the default's 42 (t 300). It fails
both tests, so the 600 cap stands (no D-DIR amendment).
**Tests:** the ring suites pass under PERCH_MAP=ring except the quarter budget. These include the built-map sightline
test (no ray over 45 m), doors, floors, roofs on nav, farms and twin counts. The default suite passes.

### D-LEVEL-029 · 15/12/2026 — Ring render cost: map draw calls met, frame time not level
**Context:** D-LEVEL-028 measured the ring at 61 map draw calls and a frame mean about 20 ms against 16. The user's rule
is no performance loss. The EP asked for 50 map draw calls or fewer at Medium from every camera, and a ring frame time
level with the default map (mean, p95 and frames over 20 ms), with no change to the playable space or layout. The same
harness was used (Edge, 1080p, Medium, `?scene=match&seed=1` with renderCam, alternating maps), at t 100, where both
maps have about the same number of fledglings (default 36, ring 37).
**Decision:**
1. Blockout far LOD: each 128 m cell also builds a plain version (no bevels, trims, loops, AO rays or shadow pieces,
   8-sided columns). Beyond 90 m of the eye it replaces that cell's detailed meshes (`updateLod`, `COARSE`).
2. Environment: a room's band-0 detail is band 3 (`INTERIOR_BAND`) and draws from 20 m at Medium (30 at High, never at
   Low).
3. Pieces inside a building footprint subdivide to 8 m (`ART.shellSegment`); ramps and stairs cast as their slope.
4. Camera collision uses an XZ grid broad phase instead of scanning every solid prim each frame.
**Result** (3 alternating pairs; the default map listed first in each pair):
- Map draw calls: ring 42 (B) and 42 to 43 (base mid lane), default 26 and 36. The target (50 or fewer) is met. The
  default map also drops (it was 45 and 52).
- Frame mean: B ring 14.6 to 15.2 ms, default 11.9 to 12.4; base ring 13.8 to 14.3, default 11.8 to 12.0. p95 25 ms
  against 16.8. Over 20 ms: ring 7 to 10%, default 2 to 3%. Not level. The default map is no worse (11.85 before).
- Attribution: the main thread is saturated on both maps, so small per-frame costs move whole vsync steps. True draws,
  multi-draw sub-draws included, are level (ring 786 and 737, default 759 and 706), as is the scene graph (about
  1,550 objects each). The ring draws twice the triangles: 1,160k against 570k in B (main-pass map 324k against
  73k, environment 586k against 300k). Its render CPU per frame is 0.7 to 0.9 ms higher, spread evenly over GL
  calls, which reads as GPU back-pressure. Its sim costs 17 to 31 ms/s more (mostly nav routes in src/sim/ai, out
  of scope). The shadow pass adds only about 60k triangles; the blockout's shadow proxies are already plain, and their
  draw counts are level (55 against 56).
- The cut it would take: about half the ring's main-pass triangles. The extra triangles come from hollow, enterable,
  furnished buildings: shells drawn by the blockout, facade frames and interiors. One route is to make buildings off
  the routes solid blocks that the environment re-skins, as the default map's are. Another is to leave interiors
  unfurnished or drop more upper storeys.
- The quarter cap stays at 600 (no D-DIR amendment): the frame-time target is not met.
**Tests:** tsc, lint and `npm test` pass. The ring suites pass under PERCH_MAP=ring except the quarter budget. A new
blockout test covers the far LOD. 4 ring sims: 4 completed, 0 stuck. Frame time could not be measured again after the
camera grid: the laptop went onto battery and Edge was held at 30 Hz.

### D-LEVEL-030 · 15/12/2026 — Ring render cost, visual LOD only: base level with the default, B still heavier
**Context:** after D-LEVEL-029 the ring drew 1,155k triangles a frame in B and 1,027k at the base (renderer.info, all
passes; the default map 571k and 677k). The EP asked for about 1.3× the default with visual LOD only: no change to
collision, nav, the playable space or the look up close. Same harness (Edge, 1080p, Medium, `?scene=match&seed=1&t=100`
with renderCam).
**Decision:**
1. Blockout far LOD per 64 m cell. D-LEVEL-029 switched whole 128 m cells, and measured each cell to the bounds of its
   pieces, so a long ground slab or wall kept far cells detailed (28 detailed cells at the base). The far version is
   now built per 64 m cell and merged per 2 × 2 block. Each block mesh holds its cells in ring order with the index
   written twice, so a block draws any run of its far cells in one range. A far cell left outside the run stays
   detailed. Distance is to the cell's own square, and the reach is 40 m (`COARSE.reach = LOD.near`, was 90).
2. Environment at Medium: band 1 reaches 50 m (was 70). Rooms' band-1 detail joins band 3 (20 m at Medium, 30 at High).
**Visual check** (out/review-3/lod): fully detailed against the LOD at both cameras, and building b7 at 30, 60 and
90 m, fully detailed against fully plain. Building exteriors are the environment's facades, so the blockout's plain
version barely shows from outside. Mean pixel difference is 0.8 to 0.9 out of 255 in B and 0.3 to 0.5 at the base,
with under 1% of pixels changed by more than 16. A 90 m reach measures the same (0.93), so this is the noise of
moving units.
**Result:**
- Triangles: ring B 927k (map 107k, environment 579k), base 677k (map 97k, environment 329k). The default drops too,
  to 548k and 634k. The ratio is 1.69× in B and 1.07× at the base (1.62× and 1.00× against the old default).
- Map draw calls: ring 27 and 28, default 23 and 24.
- Frame time, 3 alternating pairs on mains power:
  - B: ring mean 13.9 to 14.2 ms against default 11.5 to 12.4. p95 25 against 16.8; over 20 ms, 6 to 9% against 2 to 3%.
    JS per frame: ring 9.1 to 10.4 ms, default 8.7 to 9.8.
  - Base: ring 12.2 to 13.8 ms against 11.0 to 11.8. p95 17 to 25 against 16.8; over 20 ms, 4 to 7% against 2%.
  - An earlier set, taken while the laptop charged from 16%, varied too much to use (ring B 15.7 to 19.1).
- Not level yet. B's camera stands among quarter B's buildings: the environment's opaque pass is 369k against 148k,
  mostly facade, objective and room detail within 50 m. That is the close look this decision keeps. Left as levers:
  - a far crown for trees (about 20k in B);
  - a far version of band-2 facades;
  - the nav route cost in src/sim/ai (another agent).
**Tests:** a blockout test checks that each 64 m cell draws once: detailed within the reach, plain beyond, and never
both. tsc, lint and `npm test` pass. The ring suites fail only the quarter budget. Under PERCH_MAP=ring the collision
audit and two structure tests also fail, with the same counts at 6c815eb. 4 ring sims: 4 completed, 0 stuck, same hashes.

### D-LEVEL-031 · 15/12/2026 — Ring frame gap: far leaves, then far facades
**Context:** after D-LEVEL-030 the ring still took 13.9 to 14.2 ms a frame in B against the default's 11.5 to 12.4. The
user chose to keep optimising, with no visible change. Each step is checked with the same pixel difference
(out/review-3/lod/diff.ps1) against shots without it, and measured with renderer.info (all passes) at the B and base
cameras.
**Steps:**
1. **Far leaves.** Band 2's leaf cards (crowns, canopy, ivy, pine tiers) now draw in full only within `BAND_REACH.leaf`
   (200 m at Medium, 300 at High). Beyond that, band 5 draws one card in three at 1.73× the size, with the art
   repeated so the leaves keep their size. Low is unchanged (cards to 60 m, no far copy).
   - 100 m showed (fewer, bigger leaves on the default's tower tree at 100 to 150 m), and so did 150 m. Without the
     repeat, leaves grew. At 200 m the trees match, and the far canopy line differs only in its speckle.
   - Pixel difference: 0.97 to 1.16 out of 255 against 0.55 to 0.94 between two shots without the change.
   - Environment triangles: ring B 579k to 539k and base 329k to 300k; default B 286k to 257k and base 311k to 276k.

2. **Ring collision audit** (the render gaps behind `PERCH_MAP=ring` collision-audit.test). Both audits now pass on both maps.
   - Ground floors are laid only over ground. Before, interiors drew a ground floor over the whole room. On the ring that
     floor ran over cellar stairs, rope hatches and the stair houses' pits: 10 hits, 1.8 to 12 m over air.
   - Ground cover lies on the terrain's top (grass and ground prims), and is skipped where there is none. Before, it lay
     at y 0, which on the ring meant buried under the +10 districts or floating in cellars (5 moss hits, 18 strict).
     The default map is unchanged: identical environment triangle count.
   - Indoor camps keep their yard inside the room and on its floor: no den, bushes or log ring where they don't fit.
     Two vault yards poked through a wall and over a stairwell.
   - A shop's floor ring is painted only on its floor. The Roost shop's 10 m zone reaches past the hall's back wall.
   - Roof items need roof under them, not a rope's roof hole.
   - The ring's crane load is 0.7 m across (was 1.2), narrower than a hero. It is decoration, and no one takes it for
     a ledge.
   - The hide's thatch cap sits 0.23 m over its roof collider (was 0.33), so feet sink less and its moss stays under
     0.35 m. This applies on both maps.
   - The audit skips shadow proxies, which draw only into the shadow map (D-LEVEL-029).
3. **Room detail only where the camera can see in** (`environment/rooms.ts`).
   - Each room's furnishings (band 3) are now their own bucket. They draw within band 3's reach only while the camera
     could see into the room. The test is conservative: it ignores occluders and the frustum.
   - A room counts as visible when any of these holds:
     - the camera is in its building, or within 1 m of it;
     - one of its doors, windows or arches faces the camera from outdoors;
     - the camera is above its roof hatch;
     - it is one step on from such a room, by an opening or a storey above or below.
   - Environment triangles: ring B camera 484k to 437k. Street level in district B 291k to 264k, beside a blank wall
     345k to 307k, indoors 335k (unchanged). The base camera is unchanged: no rooms in reach.
   - Pixel difference against the cut switched off, with the noise between two shots without it in brackets:
     - B 0.25 (0.89); street 0.56 (0.69); blank wall 0.27 (0.49); indoors 0.41 (0.62); base 0.41 (0.60).
     - The street shot looks through a door. Its amplified difference image shows only the HUD.
4. **A cheaper far form for band 2's solid pieces** (`mesher.ts`, bands 6 and 7).
   - Band 2's boxes, lathes, discs, tubes and radial trunks now go in twice: in full to band 6, and in a far form to
     band 7. Polygons and cards stay in band 2, always drawn.
   - Band 7 takes over from band 6 at 35 m on Medium and 50 m on High. Each entry's hysteresis follows its own state,
     so exactly one of the two draws. Low keeps the full form everywhere (unchanged).
   - The far form:
     - no chamfers;
     - a box drops its end faces when they are under 0.05 m² on a box at least four times as long, and its thin sides
       on strips under 3 cm;
     - round pieces keep half their sides, at least 3;
     - tubes and trunks keep every other ring, and tubes thinner than 2.5 cm go.
   - Band 7 is 54 % of band 6 on the ring (118k of 220k triangles) and 64 % on the default map. The full form is
     unchanged: the default map's environment is still 1,239,070 triangles, counting band 6 as band 2.
   - Switch distance, by pixel difference at Medium against the full form everywhere. Shot-to-shot noise is in brackets.

     | Camera | 25 m | 35 m | 50 m | Noise |
     |---|---|---|---|---|
     | B | 0.82 | 0.45 | 0.42 | (0.47) |
     | Base | 0.63 | 0.50 | 0.59 | (0.52) |
     | District B street, 35 m from a facade | 0.15 | 0.47 | 0.79 | (0.11) |

     - In the street shot's amplified difference images, only HUD markers and numbers change, at all three distances.
     - Side by side, the facade crops match.
     - The higher 25 m reading at B is a level-up banner in the HUD. The scene matched at all three distances.
     - The distance hardly changes the count (B 362k, 366k, 368k), so 35 m (High 50 m) keeps a margin.
   - Environment triangles drawn: ring B 435k to 366k, base 291k to 208k, the street shot 219k to 200k.
   - GPU timer (render time per frame at Medium, B / base cameras), in the one round with the laptop otherwise quiet:
     - default 8.76 / 9.07 ms;
     - ring 9.45 / 9.74 ms;
     - ring with the full form everywhere 9.83 / 10.07 ms.
     Two other rounds were swamped by other agents' runs.
5. **The visible option, off** (`VISIBLE_LOD`). At Medium it moves band 7 to 25 m and the far leaves to 30 m. Turn it
   on with PERCH_LOD=visible (Node) or VITE_PERCH_LOD=visible (the client).
   - Pixel difference against the defaults, with shot-to-shot noise in brackets:
     - B 1.17 (0.67) and base 2.16 (0.60): visible;
     - street level 25 and 35 m from a facade, and street B: within noise.
   - The cost is in the tree crowns. From 30 m on they draw a third of their cards at 1.73 times the size, so canopies
     in the middle distance look coarser and darker (out/review-3/lod/vis-baseMid-crop.png).
   - The facade part alone is invisible even at 25 m, but saves little over 35 m (B 362k against 366k).
   - Leaf cards drawn on the ring: B 85k to 61k, base 73k to 40k (the default map draws 55k and 56k). Environment:
     B 366k to 339k, base 208k to 175k.

### D-CAM-005 · 14/12/2026 — Camera test piece: 4 m cellars and 5 m x 4 m passages need no camera change
**Context:** brief 13.2 item 3: before any underground geometry, check the third-person camera in a cellar, a tiled passage
and a rope shaft; if it clips, raise ceilings to 4 m and passages to 5 m.
**Decision:** `PERCH_MAP=testpiece` (`VITE_PERCH_MAP=testpiece`) loads a small map (`data/testpiece.ts`): a 12 x 12 x 4 m
cellar with a pillar and crates, a 70 m passage 4 m wide and 5 m high leading from its door, and a 10 m rope shaft at the
end with a landing. It answers every `loadMap` id so the Practice Hub lands in it too. `testpiece.test.ts` drives the real
sim and camera (turning on the spot at three pitches, circling the pillar, running the passage both ways at three pitches,
leaving the cellar, climbing the rope): the camera is never inside a surface or closer than 0.04 m to one, never pops
more than 0.7 m in a frame and never loses the hero for more than the 3-frame ease-in. `e2e/camera-testpiece.spec.ts`
saves screenshots to `out/camera-test/` (walking, turning, firing, strafing, the door, the passage, the rope).
**Heights:** the camera is fine at 4 m / 5 m x 4 m and still holds at a 3 m ceiling and a 3.5 m x 3 m passage (the boom
pulls in to 0.5 to 1.3 m at dead ends). Level should build to 4 m ceilings, 5 m x 4 m passages and rope shafts 4 m between
walls with 5 m headroom; 3 m / 3.5 m x 3 m is the floor, not a target.
### D-UI-050 · 15/12/2026 — The minimap does not change with the layer you are on (user decision)
**Decision:** the user: "minimap should not change based on what level you are on." The underground minimap views built
for brief 13.2 item 2 (three views keyed to `layerAt`, surface veil, per-layer floors) were reverted. The minimap and the big
map stay one view on every layer. The layer contract (`MapLayer`, `layerVolumes`, `layerAt`) stays: bots use it.

### D-AI-021 · 15/12/2026 — Drops need a way down; the nav build twice as fast; the audio cues test on the classic map
**Context:** the Level Designer counted 245 drop links through solid ground on the ring (stage c); the ring's nav build
was 246–270 ms against its 250 ms budget, with more floors to come; e2e/audio.spec.ts failed at load on the default map.
**Decision:**
1. **A drop needs a way down.** Where a walk's level stops at a wall too tall to mantle, the highest surface in reach
   under the wall could be a cellar below the street: the profile called that a drop. A drop now needs the column at
   that sample open from the landing to a hero's height over the ledge, or there is no link. An updraft station links
   to the ground it is over (the highest surface under it), not the lane's ground under the hall's perch or a roof.
   Ring: 179 drops with no open column → 2 (both a walk down a ramp, then a short drop down an open column); spaces
   with no way in lose their nodes through the existing both-ways pruning (no node in the sealed deep lines). Classic
   and rework graphs are unchanged.
2. **Build time, same graph.** surfacesAt allocates only its answer, answers one prim without checks and orders by
   insertion; the profile walk uses plain loops; neighbour lists are Int32Arrays; grid keys are numbers. Graphs hashed
   identical on classic, rework and ring. Ring with stages (a) and (b): fastest of 20 builds 261 → 113 ms. A check that
   skipped profiles for floor-over-floor pairs from the prims was exact but cost more than it saved: dropped.
3. **The audio cue test pins the classic map.** Its room, Spring and ivy-curtain cues need hides, the Cellar Run, Dens,
   Springs and curtains; the reworked default (D-LEVEL-016) has none. The spec builds MAIN_SPEC and bundles the page's
   audio with VITE_PERCH_MAP=classic, so both see the same map. The cues still work on any map that has the feature.
   Behind that load failure, e2e/play.spec.ts's Riverbank Updraft walk still took the classic route (round the Patron's
   dais at z −122): it now walks the rework's, down the Roost's western ramp clear of the Shrine.
4. **The victory replay's other-lanes check names no tier.** On the rework the seed-1 replay ends at 23:04. The Shrines
   fall at 20:05 and 20:44; rallied Dawn fledglings (D-SYS-021) first hit the Hedgerow and Pinewood Hawks at 21:21 and
   22:06, which no one had touched before, and fell both by 23:00. That is the rule working: no Dusk bird defends. So
   e2e/result.spec.ts now checks that every Dawn structure stands and each other lane keeps a Dusk structure (their
   Herons and Wardens stand), not that a Hawk does. No bots play the replay, so nav plays no part. The dead-bird
   countdown test reads the portrait, countdown and tick in one snapshot and waits two sim seconds, not 2.2 wall
   seconds: a respawn between separate reads removed the countdown and timed the read out.
**Left:** a jump-gap walk can still pass through a wall too tall to mantle when the street resumes past it within a
dash-jump (over a cellar under the wall), and mantles are not checked for headroom over the start. No node is in the
deep lines, so the mantles past their bars that the Level Designer reported are not in the graph.
### D-AI-023 · 15/12/2026 — Farming bots shoot what they can hit: a clear shot to stand, the wall watch, the safe band (map review 2)
**Context:** map review 2 (8 ring matches) found Dusk's bots standing at about (−144, 119) aiming at building 35's west
wall, with the Granary camp (12, at (−155, 10, 117)) behind it: `farm()` stopped within 12 m flat of a camp whatever
stood between, and the fire check held fire, so they stood there aiming. 2 Granary clears in 8 matches; Dusk's farm share
7.9% against Dawn's 11.9%. The stuck watch (tools/stuck.ts) saw nothing: it watches fledglings and creatures, and the bot
stood still on purpose. Bots also almost never went underground (6 of 373 deaths).
**Decision:**
1. **A clear shot to stand.** A farming bot stops for a camp only with the line its fire check uses (`clear`: muzzle to
   the creature, `LAYERS_SOLID`) and a walk to it on the graph of at most `OBJECTIVE.farmNavM` (24 m; no graph or no
   route counts as 0). Otherwise it walks its route at the creature, firing whenever it has the line, until it has both.
   Nothing in it is map-specific; moving the Granary camp (the Level agent's) is not needed for it.
2. **The wall watch.** A bot with a target in gun range, not reloading, that has moved under `NAV.stillM` (1 m) and
   dealt no damage for `NAV.wallS` (4 s) is flagged (`debug().wallFlags`, by mode). It drops its route and its start
   node and routes on the graph only (no straight walk inside 6 m) for `NAV.unstickS` (4 s); with no goal it walks at
   the target. A goal it has is kept: a first version walked every flagged bot at its target and pinned bots under
   Nests two floors up. `damage.applied` reaches the bot as `Bot.dealt()`. tools/stuck.ts is outside the AI's files
   and is unchanged; `botsOf(ctx)[i].debug().wallFlags` holds the counts.
3. **The safe band.** `ThicketAnchor.safe` (map brief #37; the Level agent adds the same two lines). An own-half safe
   camp (the mirror is z = 0, as in D-AI-017's own-half rule on main) counts `OBJECTIVE.safeBonusM` (30 m) nearer for a
   bot under `safeHp` (60% HP), `safeLevelGap` (2) or more levels under its flock's mean, or whose lane has lost more
   towers than the enemy's. A preference, not a rule; no camp carries the flag yet, so it changes nothing until the
   Level agent's camps land.
4. **The under layer: no penalty to remove.** On the ring's graph (6,031 nodes, 680 under) the links between street and
   under are stairs (22 each way, walk ×1), drops (99 in, ×1.5: an 11 m link is a run plus a 0.6 s fall at 20 m/s²),
   ropes and ladders (6 each way, ×2: a 4.5 m/s climb against a 7 m/s run, plus the grab) and 3 mantles out (×4, as
   everywhere). Nothing is charged for being under. Two of the 52 camps are under, so little draws a bot there: reward
   placement (the Level agent's cellar camps).
**Measured:** a probe in review 2's way (out/review-2/probe.mts: Seeds and camp clears from events; a solo kill has no
assist and no ally within 40 m of killer or victim), seeds 1–6, 12 bots, up to 60 min. Before is 510fcb8 (the ring
hashes match review 2's).

| | Ring before | Ring after | Default before | Default after |
|---|---|---|---|---|
| Farm share of Seeds (Dawn / Dusk) | 9.8% (11.9 / 7.8) | 11.5% (12.5 / 10.5) | 10.0% (10.6 / 9.5) | 10.5% (10.8 / 10.1) |
| Granary clears (camp 12) | 2 (1) | 26 (10) | – | – |
| All camp clears | 195 | 233 | 288 | 269 |
| Hero kills / solo kills | 253 / 36 | 277 / 41 | 299 / 30 | 242 / 18 |
| Stuck units (tools/stuck.ts) | 0 | 0 | 0 | 0 |
| Wall-watch flags | – | 463 | – | 128 |
| Deaths under the street | 6 | 6 | 0 | 0 |
| Wins Dawn–Dusk; mean length | 3–3; 31.2 min | 4–2; 30.6 min | 3–3; 29.4 min | 3–3; 27.2 min |

**Tests:** `farm.test.ts`, default map, one bot: a wall between it and camp 25, it is on its way within 2 s and hits
the camp, with no wall-watch flag; rooted at that wall, the watch flags it and, freed, it hits the camp; weak, it takes
a safe camp 6 m farther, healthy the nearer one, and a safe camp 40 m farther never. Each failed on 510fcb8.
`npm run sim -- --matches 6` (out/telemetry/d-ai-023/, gitignored): default 6 completed, 0 stuck, 3–3; ring 6 completed, 0 stuck, 4–2.
**Left:** (1) Most of the remaining flags are lane, push and defend targets from `laneTarget`, which checks neither line
nor height: menders 3.5 m up from the ring's hall lane at (−2, 6.5, ±20), Nests through floors. The watch re-routes
those bots, but `laneTarget` should skip what can't be hit. (2) A bot on the Rookery roof at (−141, 25.4, −73) on the
ring can lose its route to a far lane goal and stand there, with or without the watch (the graph has routes off it, so
the fault is in `nodeNear` or `blocked`). On one seed it held Dawn bots there for 18 minutes. (3) A push bot reached a
cellar at (−92, −3, −52) under its lane goal 28 m up and stayed: flat arrival ignores height. (4) The merge into main
meets D-AI-017's own-half and no-seen-enemy line in the same `farm()` loop. Keep both. (5) The mantle cost (×4 over the
whole link, mean 8.1 m) over-charges a 0.35 s mantle on every map. (6) The new constants live in data/ai.ts
(OBJECTIVE.farmNavM, safeBonusM, safeHp, safeLevelGap; NAV.wallS, stillM, unstickS).
### D-AI-017 · 14/12/2026 — Bots farm first: fights need something at stake (the user's pacing note)
**Context:** the user: "i feel like i gain souls too quickly... too big focus on fighting and not playing passive and
farming to get ahead, then taking teamfights you know you can win", then "i dont want it to turn into farming simulator.
... when bots have a good amount of space and there is nothing pressing, like defending an objective or helping a
teammate in a fight they could feasibly make a difference in, or safe, like pushing an undefended objective or pushing an
objective with teammates, they will instead farm in safe areas to get ahead. i mainly just dont want bots to ignore farm
and run it down one of the lanes trying to pick fights for no reason".
**Decision:** each bot's macro choice keeps the user's order: pressing (defence, a joinable fight), then safe pushes, then
farm. A bot never goes hunting down a lane alone.
- **Starting a fight:** an enemy hero in range is fought only with something at stake: an objective within 30 m of the bot
  or its prey (a tower, Shrine, Patron, the Roc, the Egg, a rune or an Ember), or an enemy hero's hit on the bot in the
  last 3 s. Both need the usual fight score of 0.9. With only an ally within 20 m, the score must be 1.3 (a favourable
  timing: numbers, health, levels). Alone, the only fight is finishing a kill. The same rule gates lane pokes, shots
  while retreating, home defence and the walk to a siege, and chasing a lost target.
- **Joining:** a bot joins an ally's fight (an ally within 30 m of an enemy hero, either side hit in the last 3 s) only if:
  - it reaches gun range before the fight is likely over (the weaker side's effective HP over the other's DPS, at most
    12 s);
  - the fight scores at least 0.9 with it;
  - the fight scores under 3 without it (already won).
  The lane-trade join, where a bot walked up to 60 m to an enemy laner with less HP, is gone.
- **Defence:** a lone enemy hero hitting a structure now draws the nearest bot; two or more still draw the 3 nearest.
- **Farm:** camps only on the own half, with no seen enemy hero within 40 m. Lane waves and Nests are unchanged.
- **Data:** FIGHT.allyM, objectiveM, hurtS, favourScore, joinMaxS, joinWonScore and OBJECTIVE.defendSoloBots are new.
  FIGHT.joinM is gone.
**Measured:** `tools/farm-first.ts` reads sim events, on 20 all-bot seeds on main's default map. Before is main 6091be6.

| Measure | Before | After |
|---|---|---|
| Fights started alone (no ally within 20 m, no objective within 30 m) | 190 (5%, 8.5 a match) | 74 (2%, 3 a match) |
| … of those, a target the bot picked, not a finishing kill | 147 | 21 |
| Objective threats answered | 75% | 82% |
| Fights joined by heroes with nothing pressing | 35% | 39% |
| Farm share of earned Seeds at 5, 10 and 20 min (lane, camps, Nests) | 94%, 90%, 85% | 94%, 94%, 88% |
| Kills by 10:00 (median) | 11 | 12 |
| Kills a minute (median) | 1.41 | 1.39 |
| Median length (target 33–40 min) | 35.8 min | 34.1 min |

The other 53 alone engages are kills finished (19) and hits on a hero the bot wasn't aiming at (34: stray shots past a
fledgling, areas).
**Good farmer (measure only, no economy change):** passive income, every last hit and pod of a two-hero lane, and a sixth of the own
half's camps. It would hold 6,087, 16,265 and 44,690 Seeds at 5, 10 and 20 min. Bots hold 3,677, 10,527 and 30,088,
about 60–67% of it.
**Tests:** `ai.test.ts` puts a lone bot 26 m from an even enemy with no structures: no fight. With an ally beside it, it
fights. Release matches: 20/20 completed, 0 crashed, 0 stuck.
### D-UI-010 · 14/12/2026 — Stamina pips and the reload ring sit on the crosshair; Updraft boost indicator
**Decision:** the stamina pips are a row centred just under the crosshair (child of the crosshair, always shown, spent pips empty, the recharging one filling by fraction). While reloading, a ring around the crosshair fills over the reload (`HeroView.reloadProgress`, 0..1, absent otherwise; the ammo box keeps its RELOADING label). While riding an Updraft a pill above the crosshair shows the speed boost as ACTIVE (time left), READY, READY IN m:ss, or UNLOCKS IN until 6:00, with the bound key (`BOOST_BINDING`, currently `dash`) from the player's bindings; it reads the zipline agent's optional `updraftBoostReadyAt` and `updraftBoostUntil`.

**Why:** the pips were never hidden; they were parented to the health gauge, 10 px tall, 340 px from the crosshair, and read as decoration. The reload label gave no sense of time left. Placement only, no reference art (D-EP-002).

**Sim:** `WeaponState.reloadProgress` is written by combat each reload tick (magazine: elapsed/total; per-round: elapsed over the whole remaining reload) and only read while `reloading`.


### D-UI-011 · 14/12/2026 — Reload ring drains; pip tint and flash; riders' abilities dim; boost pill beside the crosshair; stun label
**Decision:** supersedes parts of D-UI-010 to follow the reference more closely, in PERCH's own palette. The reload ring replaces the crosshair centre while reloading and drains clockwise from 12 o'clock. The pips sit below the ring's edge, spend from the right with a 150 ms flash, and tint the recharging pip. While `OnUpdraft`, all four ability icons dim and grey. The boost pill sits right of the crosshair (ready, Active with time left, cooldown seconds, "unlocks in" before 6:00, with the Dash key). While stunned a label drains over the stun and the view greys briefly; it shows for any stun (a knock-off stun is a normal Stunned status).

**Why:** the coordinator's follow-up after reading the Fable spec. Combat also advances `reloadFrom` with `reloadAt` during a mantle so the ring does not jump.
### D-SYS-029 · 15/12/2026 — No gun and no casting on an Updraft; no latch while casting
**Context:** the user: "you shouldnt be able to shoot and cast abilities on a zipline", and "ive experienced firing guns
and casting abilities on a zipline so check that". The root cause: `guns.ts` `tick` had no riding check at all, and
`tryCast` had none either. A cast went off and only then dismounted the rider (the controller's `ability` handler, GDD
§3.7's "casting dismounts").
**Decision:** the two shared gates refuse while `Motor.updraft !== null`, from the latch on (the pull-up counts): the gun's
`can` in `guns.ts` `tick`, and `tryCast` in `abilities/index.ts` (not `blocked()`, so a channel isn't interrupted). All
four ability slots are blocked. `tryLatch` refuses while `abilities.casting !== null`, so a cast can't be carried onto the
cable. The controller's cast dismount is gone. Bots don't hold Fire on the cable.
**Not changed:** (amended by D-SYS-032: item actives and melee are now blocked too) reload (the press and `progressReload` run above the gate), light and heavy melee, item actives and
passives (the EP, 14/12). Parry stays off on the cable (`melee.ts`).
**Departs from the reference:** no source says the reference blocks the gun or casting on a zipline, and the wiki points
the other way. The stream shows three ability slots greyed while riding and a movement ability lit
(`out/reference/mechanics/rules.md` §3, `spec.md`). PERCH follows the user and blocks all four.
**Tests:** `tests/rules/updraft-ride.test.ts`; `controller.test.ts` (no latch mid-cast).
### D-SYS-030 · 15/12/2026 — Enemy hero damage knocks a rider off, except on the ride out of the Roost
**Context:** the user: "being shot while riding a zipline granted you arent riding it out of spawn after respawning will
knock you off or stun you". The reference: an enemy hero's damage while attaching or in the first 3 s of a ride knocks the
rider off, straight down, for 15% of max health (cut by spirit resistance), with a 2.5 s stun from landing; after 3 s the
rider can't be knocked off but takes about 54% more damage. It has no written spawn rule. No patch after March 2026
changed it (rules.md §4).
**Decision:** for the whole ride, as the user says (the EP's ruling). Enemy hero damage of any amount above 0 knocks the
rider off, unless the hit is lethal: straight down (no kept momentum), a `updraftKnock` movement action,
`UPDRAFT.knockHealthFrac` 0.15 of max health as Song damage (`via 'objective'`, `proc`, credited to the attacker), and
`STUN` at once, refreshed to `knockStunS` 2.5 s on landing. A cleansed stun isn't reapplied. `Ride.spawn` exempts a ride
boarded at a Roost hub (the reach came from `updrafts.hub`) and the 0:00 start ride, for the whole ride. The damage still
lands, and a real stun, root or grounding still drops the rider. Fledglings, towers, camps, allies and self-damage never
knock off. The 3 s latch lockout after hero damage is unchanged.
**Switch:** `UPDRAFT.knockWindowS` is `Infinity`. Setting it to 3 gives the reference's window. The reference's extra
damage after the window isn't built.
**Tests:** `tests/rules/updraft-ride.test.ts`, `controller.test.ts`.
### D-SYS-031 · 15/12/2026 — The Updraft boost is the reference's: ×1.8 for 32 s, 360 s cooldown, unlocked at 6:00
**Context:** the user: "there is a zipline speed boost mechanic on a large cooldown". This supersedes the boost numbers
carried under D-EP-039: 18 m/s for 3 s, a 12 s cooldown, and no boost for 3 s after hero damage.
**Decision:** Dash while riding (after the latch's pull-up) gives ×`boostMult` 1.8 ride speed (19.8 m/s on PERCH's 11),
ramping in over `boostRampS` 1 s, for `boostS` 32 s. The boost is a buff on the hero: it keeps running off the cable and
through death, and applies again on the next latch inside the 32 s. The next boost is ready `boostCooldownS` 360 s after
the press (the EP's ruling; the spec inferred from the end of the boost). It starts on cooldown: first ready at
`boostUnlockS` 6:00 of match time. The state lives on `Motor.updraftBoostReadyAt` and `updraftBoostUntil`, so a respawn
keeps it and bots read it. `HeroView` copies both for the HUD (D-UI-010's pill, labelled with the `dash` binding).
The damage lock on boosting is gone. Ride speed stays 11 m/s (the reference rides at 18 to 21 m/s; the EP will raise it).
**Amended by D-SYS-033:** heroes ride at the reference's 18 m/s (Riverbank) and 21 m/s (Hedgerow, Pinewood), the boost is
×1.8 of that, and it can be pressed from the latch on.
**Tests:** `controller.test.ts`, `tests/rules/updraft-ride.test.ts`.
### D-AI-018 · 15/12/2026 — Bots don't fire on the cable and boost long rides
**Superseded in part by D-AI-022:** bots no longer boost ("bots dont boost", the user, 15/12/2026).
**Decision:** a riding bot never holds Fire (D-SYS-029; `cast()` already returned while riding). In `ride()`, a bot staying
on presses Dash once the boost is ready (`Motor.updraftBoostReadyAt`, so never before 6:00) with at least `RIDE.boostMinM`
60 m left to ride. It does this at every difficulty (the GDD's §11 table gave boosting to the top tier only). There is no
new knock-off code: a bot already jumps off with an enemy hero within `RIDE.dangerM`.
**Tests:** `tests/rules/updraft-ride.test.ts` (20 s of an all-bot match before and after 6:00).
### D-SYS-032 · 15/12/2026 — Nothing usable on an Updraft: no item actives, no melee
**Context:** the user: "nothing should be usable on the zipline, no items no melee." This amends D-SYS-029's "Not changed"
(light and heavy melee and item actives were allowed on the cable).
**Decision:** from the latch on (the pull-up counts), while `Motor.updraft !== null`, the shared gates refuse everything a
rider could use: the gun and all four abilities (D-SYS-029, unchanged), item actives (`items/index.ts` `activate`, the one
path every item active goes through, so the press does nothing and the item stays ready) and light and heavy melee and
parry (`melee.ts` `tick`, which treats riding like a stun: a swing charging at the latch is dropped). Reload stays allowed.
Item passives keep working. The HUD dims the item active slots as well as the ability icons while `OnUpdraft`
(D-UI-011).
**Tests:** `tests/rules/updraft-ride.test.ts` ("nothing usable on the cable"), `src/client/ui/styles.test.ts`.
### D-SYS-033 · 15/12/2026 — The reference's ride speeds: 18 m/s on Riverbank, 21 m/s on Hedgerow and Pinewood
**Context:** the user: "match the reference zipline speed." The reference rides at 18 m/s on the middle lane and 21 m/s on
the outer lanes, whatever the hero (`docs/reference/zipline-reference.md`). D-SYS-031 kept PERCH's 11 m/s.
**Decision:** heroes ride at their lane's `UPDRAFT_CLAIM.rideSpeed` (`data/world.ts`, already the fledglings' ride speed):
18 m/s on Riverbank, 21 m/s on Hedgerow and Pinewood, with no hero or move-speed scaling. `UPDRAFT.rideSpeed` 11 is gone.
The boost stays ×1.8 of the lane speed (32.4 and 37.8 m/s). The latch, the ride's end, the knock-off and the camera need no
change at these speeds (the camera follows the interpolated position). The ride lines' boosted look now starts above
27 m/s (`RIDE.boostSpeed` in `client/render/constants.ts`). Three fixes from the release review land with it:
- The boost is accepted from the latch on, the pull-up included, as the HUD shows it ready then and Dash is not a
  movement press on the cable (amends D-SYS-031's "after the latch's pull-up").
- The knock-off's stun is "stunned until 2.5 s after landing" whatever the rider's status resist: it is a stun that
  `statusResist` doesn't shorten (`StatusDef.resisted: false`), so it can't end mid-fall, and landing always refreshes it.
  A stun cleansed in the fall isn't put back on landing (amends D-SYS-030).
- The knock's 15% of max health is cut only by the rider's Song resist. The knock's damage is marked
  `DamageEffect.unscaled`: no scaling from the source's stats (Song damage, lifesteal) and no amplification on the target
  (amends D-SYS-030). Other damage `via 'objective'` scales as before: a Bell Feeder's swing-back is amplified by the
  hero's Song amplification, and a Nest run-through keeps the hero's lifesteal. (Release fix: at first every `via
  'objective'` hit skipped scaling, which reached those two as well.)
**Tests:** `tests/rules/updraft-ride.test.ts`, `controller.test.ts`, `tests/rules/no-interact.test.ts`,
`src/client/render/ride.test.ts`.
### D-AI-022 · 15/12/2026 — Bots don't boost, and get off when the ride stops serving them
**Context:** the user: "bots dont boost." This supersedes D-AI-018's boost (`RIDE.boostMinM` is gone); bots still never
hold Fire on the cable.
**Decision:** a riding bot never presses Dash. `ride()` runs whatever the bot's goal or claim, and a riding bot jumps off
when the ride stops serving it, in any mode: an enemy hero within `RIDE.dangerM` (a retreating rider no longer stays on),
no goal, a claim to take (a rune, an Egg; a rider can't swing), the goal within `RIDE.offM`, or the goal behind it (the
ride's direction is set at the latch). A bot hit by an enemy hero doesn't try to latch for `RIDE.underFireS` 6 s. Two
fight fixes from the same review: a bot joining an ally's fight (D-AI-017) engages once the enemy is within
`FIGHT.engageM`, and a solo defence order (D-AI-017) skips bots that are retreating.
**Tests:** `tests/rules/updraft-ride.test.ts` ("bots on the cable"), `src/sim/ai/ai.test.ts`.

### D-AI-024 · 15/12/2026 — Lane targets need a line; farm-first and the farming fixes merged (D-AI-023 Left 1 and 4)
**Context:** after D-AI-023, most wall-watch flags came from `laneTarget`. It picked wave units and Nests in gun range
with no line or height check: menders a floor up from the ring's hall lane, Nests through floors. The bot then held
fire on them. Main's release (57f6401: D-AI-017 farm-first, D-AI-018/022 cable bots) also had to come into bot/farm-los.
**Decision:**
1. **Lane targets need a line.** `laneTarget` takes a wave unit (last hit or wave) or a Nest only if `clear()`, the fire
   check's own ray from the muzzle to the aim point, finds nothing solid between. The ray is cast only for a candidate
   that would beat the best so far. Pods, pokes and towers are unchanged (towers have their range gate; heroes have
   the fight's own line search).
2. **The merge.** `farm()` keeps D-AI-017's own-half and no-seen-enemy filter with D-AI-023's clear-shot stand and
   safe band. The band's own-half test went, since the filter covers it. `damage.applied` feeds both main's `hurt` map
   and `Bot.dealt()`. The updraft files take main's D-SYS-031/033 versions, whose lane speeds (18 m/s Riverbank, 21 m/s
   the sides) match D-LEVEL-016. The classic Hedgerow traversal-run test stays deleted, as on the map branch. D-AI-022's
   retreating-rider test now puts its bot a third of the way along its lane's cable, so it passes on the classic map
   and the rework.
**Measured:** seeds 1–4, the D-AI-023 probe. "D-AI-023" is the D-AI-023 commit's own runs, without farm-first.

| | Ring 510fcb8 | Ring D-AI-023 | Ring now | Default 510fcb8 | Default D-AI-023 | Default now |
|---|---|---|---|---|---|---|
| Farm share (Dawn / Dusk) | 8.9% (11.5 / 6.3) | 12.6% (12.8 / 12.4) | 12.1% (11.7 / 12.3) | 10.3% (11.0 / 9.6) | 10.4% (11.1 / 9.7) | 9.7% (9.5 / 10.0) |
| Hero kills / solo kills | 172 / 25 | 180 / 26 | 129 / 15 | 191 / 17 | 177 / 11 | 153 / 11 |
| Wall-watch flags | – | 186 | 124 | – | 89 | 27 |

`npm run sim -- --matches 4` (out/telemetry/d-ai-024/): 8 completed, 0 crashed. Default: 0 stuck, 3–1. Ring: 2–2, and 1 stuck
on seed 3, a Dusk scrapper that rode the Hedgerow cable to Dawn's end at 27:31 and got off onto the top of a Dawn Warden
(−14.2, 24, −187.9, 7 m above the Warden's base), where it stalled. That is fledgling riding and Warden placement, not the
bots. The merge commit alone plays seed 3 differently (27.8 min, 0 stuck), so the lane change only exposed it.
**Tests:** `farm.test.ts`: rooted at camp 25's wall, a bot passes over the Dawn mender 9 m off behind the wall for the
one 15 m off in the open. It failed before the change. The other three D-AI-023 tests pass on the merged code.
**Left:** (1) The fledgling that got off the cable onto a Warden: whoever owns fledgling riding (D-SYS-021) or the
ring's Warden placement (the Level agent). (2) Farm wall-watch flags went up on the ring (30 to 102, 62 of them on
seed 3) with farm-first merged in; not looked into yet. Lane flags fell from 91 to 6. (3) The Rookery roof dwell (D-AI-023
Left 2) is the Level agent's.
### D-AI-025 · 15/12/2026 — A Slinger or Mender with its shot blocked closes in (ring review 3, item 2)
**Context:** on the ring, world.test.ts's even-waves test had Riverbank at 124 alive by 10:00 (limit 72). The two fronts
parked either side of the hall cut's crest (the 12 m ramp, 6.5 to 10 m, at z ±24 to ±36). Every ranged fledgling with a
target was in reach, so it stood and fired, and 56 of 56 shot lines ended in the ramp. With crest hits ignored in a probe,
Riverbank stayed near 11 a side (68 alive in all). A 20 m ramp only moved the pile-up to the base step-up (103 alive at
15:00, 143 at 20:00), so the map was left alone.
**Decision:**
1. **A ranged fledgling needs a clear line to stand and shoot.** A Slinger or Mender whose shot line (from strike()'s
   origin to the target's aim height) to a unit or structure meets world geometry counts as out of reach. It walks
   towards the target as it would from out of range, and fires only when the line clears. It checks the line every 6
   ticks per fledgling, and at once for a new target. A hero behind cover stays covered: heroes are not checked.
2. **No closer, let it go.** A blocked fledgling that gets no closer (right over or under its target, a floor between)
   drops the target as held at a drop (shun, Hotfix 3.5). Without this, units that dropped off the Riverbank cable onto
   the hall roof stood over units on the lane under it: 12 to 50 stuck per ring match.
3. **Results.** Ring even waves: 69 alive at 10:00 and at 20:00. Ring sims, seeds 1 to 6: 0 stuck; dusk 5, dawn 1 before
   and after; mean match 29.6 → 29.9 min. The default map changes too, because blocked unit and structure shots happen
   there as well. Seeds 1 to 6: 0 stuck before and after; dawn 3 / dusk 3 → dawn 2 / dusk 4; mean match 29.4 → 27.3 min
   (range 24.1–38.9 → 23.8–37.9). Without the change, seeds 1 and 2 reproduce the old hashes, so the change alone
   accounts for the difference. The 20-seed release matches at the final gate check balance and match length on both
   maps.
4. **A rider drops only over its lane's floor** (src/sim/world/updrafts.ts). The units over the ring's hall lane had
   ridden the Riverbank cable (y 22, along x 0 from z −45 to 45) and dropped onto the roof tiers (14.4 to 17.5 m) at
   their drop point. Units have no colliders, so none had stood on another. A rider now leaves the cable, at its drop
   point or when hurt, stunned or rooted, only where it is within its lane's half-width and the ground under it is
   within 1 m of the lane's height there. Anywhere else it rides on to the next such point, never past the far end.
   Heroes are unaffected. On the default map this also stops drops onto a tower's top (the Pinewood Hawk and Heron
   under that cable) and onto the plank walkway over the Hedgerow (y 7). Default seeds 1 to 6: seeds 1 and 4 unchanged,
   0 stuck; dawn 2 / dusk 4 → 3 / 3; mean match 27.3 → 25.4 min. Ring seeds 1 to 6: 0 stuck; dusk 5 / dawn 1 → 4 / 2;
   mean match 29.9 → 32.4 min. src/sim/world/updrafts.ring.test.ts checks that a rider whose drop point is over the roof
   lands on the lane. It fails without the rule: the rider lands on the crown at 17.5.

### D-LEVEL-032 · 16/12/2026 — The ring's Bell Feeders in its vaults, its Lookouts on roofs; rats and toads indoors
**Context:** the ring becomes the default map, but it had no Bell Feeders (GDD §7.14: 8), no Lookouts (§7.15: 14) and
no rat or toad camps (§7.8). The plans carried the vault kits' soul machines unbuilt, waiting on the user's ruling
(D-LEVEL-026). The placements follow the 3D reference map's objective layer, mapped with x = −1.076 Z, z = 1.076 X. The
reference's 15 melee machines (D-DIR-010: melee machines → Bell Feeders) all stand in its 10 vault rooms. The ring has
all ten: six in the middle band (`vault` buildings within 3 m of the mapped reference vaults) and the four district
vault kits. The user approved the top-down sketch (out/review-3/feeders-lookouts/plan.png) on 16/12.
**Decision:**
1. **Feeders, 2 per quarter, in vault rooms:** one at each district vault's machine spot, the Counting House a2n
   (75, 15, −50), the Grain Exchange b6 (−110, 25, 92), the Lantern Tower c-t1 (−89, 25, −56) and the Strongroom d-v1
   (92, 10, 68), and one in each of the band's four outer vault arms, 4 m from its camp: (166, 7.8, −32) and
   (−157, 7.8, −29) in Dawn's half and their turns. The band's two vault halls by the mid lane and the plans' other
   machines stay without one, to keep the GDD's 8.
2. **The vault camps stay** beside the Feeders (EP), and **no Feeder is tied to a camp**: GDD §7.14's Granary hybrid
   becomes "Feeders stand in vault rooms", and §7.8's rat respawn no longer waits on a Feeder. The sim's tie stays for
   the classic map.
3. **Lookouts, 3 roofs per district and the 2 rune perch decks:** each district's 30 m tower, and two roofs under or
   beside the reference's high heal perches, rope tops and vent landings. The decks are where the reference's bridge
   buffs sit, 5 m from the rune. All are on roofs or decks, as D-LEVEL-027 caps street sightlines at 45 m. Each has a
   clear 50 m line in at least 5 of 8 directions at eye height, and a nav node reachable from spawn.
4. **Rats and toads:** 10 of the 11 indoor tier-2 camps, by building. A and B get 2 rats and 1 toad, C and D 1 and 1.
   C's Weigh House loft stays weasels, because C has one more indoor tier-2 camp than D.
5. **Twins match by count:** A = B and C = D for Feeders, Lookouts and families. The band's Feeders and Lookout are
   exact turns.
**Wiring:** as the rework's, plain `InteractableAnchor`s in the parts' `interactables`. The districts' are FEEDERS
and LOOKOUTS by district id in ring-districts.ts, with building and storey for the indoor Feeders. The band's are in
ring.ts's half part, turned for Dusk by build.ts.
**Tests:** the interactables Feeder and Lookout rows read the counts from both maps (ring 8 and 14, rework 4 and 4), and
twin quarters hold as many. On the ring, each Feeder is beside a tier-3 camp, the districts' 12 Lookouts are on
walkable roofs and one is on each rune deck. The Feeder mechanics and the 60 m sight rows pass on both maps.

### D-CTRL-010 · 16/12/2026 — A unit never steps into a solid; walled off, it walks back on the nav graph
**Context:** the ring's seed-4 stall (map/integrate, hash 1362fa17e60cf1d9): 3 Dawn Scrappers stuck at (−82.2, 10,
172.5), inside the Dusk base block. A unit's cheap move (D-CTRL-002) follows the ground column cache, which still held
the +10 grass buried under the +17 block. So a Scrapper chasing heroes by the Dusk switchback ramps met the stone block
under the upper ramp, kept its height and walked on inside the solid to the Warden's centre. D-AI-025's chases take
units off their lanes, where the walls are, more often.
**Decision:**
1. **No step into a solid** (physics/rapier.ts). A unit's step is refused where its body, from a step over its feet up
   to its height, would be inside a solid: a wall taller than step-up, a ramp's wedge, a low ceiling. It slides along
   the wall (the tangent, from a ray's normal) if that is free, else stops; `out.wall` is the wall's normal. A unit
   already inside a solid walks on, so it can always get out. A displaced unit is units.ts's to stop. The check looks
   only where one of the four cache cells round the point has a surface that high (one cell let a unit 0.08 m into the
   Patron's side). There it tests the point against the solids (a ramp's hull: rays meet only its hollow twin,
   D-PHYS-008), then casts one ray up.
2. **Held at a wall** (world/walkback.ts). A unit stopped by a wall, or sliding along it at under a quarter of its step,
   is held there. A fledgling chasing a target lets it go, as at a drop (Hotfix 3.5).
3. **Walking back.** Two kinds of held unit take a walking route on the nav graph (no jumps, drops, cables or teleporter
   pads):
   - a fledgling with no target, marching or on its way back to the lane, to its track 3 m ahead;
   - a camp creature, on its way home. An indoor camp's creatures don't: the room holds them, and a route out of the door
     pinned a rat at its room's wall.

   The unit starts from the first of the 4 nearest nodes in plain sight and plans at most once a second. A node it is
   pressed against within 3 m counts as passed: the graph runs through small towers' anchors. It leaves the route when
   it is held off it or picks a target. Without the route, a unit that ended up behind a Hawk, the Patron or a cliff
   stood there: once its target was gone it had no goal, and no stuck report.
4. **Results** (seeds 1 to 6 each, against map/integrate f815226). Ring: 0 stuck (4 before: seed 4's 3, seed 5's 1);
   dawn 5 / dusk 1 → 4 / 2; mean match 28.5 → 28.4 min. Rework: 0 stuck before and after; dusk 4 / dawn 2 before and
   after (seeds 2 and 3 swap winners); mean 28.4 → 31.1 min. Sim speed: ring about 290 → 490 ticks/s, rework about 660 →
   615.
**Why:** D-CTRL-002 let units ignore walls because their lanes kept them clear of walls. Off the lane, a straight chase
or walk back went through the Patron, Hawks, cliffs and buildings.

### D-DIR-019 · 16/12/2026 — EP amendment to D-DIR-013: the per-quarter prim cap follows measured render cost
**Context:** D-DIR-013 set ≤ 3,000 solid prims and ≤ 600 per quarter. With the ring as the default map, its quarters
hold 739, 714, 751 and 682 prims (2,878 solid in all), so `main.test.ts` failed the 600 cap. The rework holds 368–394.
**Decision:** the per-quarter cap is the ring's busiest quarter rounded up to the next 25: **775**. The 3,000 solid prim
total, the 2,500 nav nodes and the 60 map draw calls at Medium stand unchanged.
**Evidence:** 3 alternating rounds, mains, Medium, t=100, ring against default:
- map draw calls: ring 27–28, default 23–24 (limit 60);
- frame mean: ring 11.2–11.3 ms against default 10.5–10.8 ms, with 2.4–3.1 % of frames over 20 ms against 1.6–2.4 %;
- GPU render: ring 9.5 ms against default 9.0–9.2 ms.
**Why:** the 600 split was a proxy for the Mossmarket layout. The real targets (60 draw calls or fewer, 60 FPS) are met
with headroom.

### D-LEVEL-033 · 16/12/2026 — Release gate: spawn and camp clearance, environment generation back under its share
**Context:** the release gate on map/integrate (50bf394) failed three environment.perf items. (1) At Dawn's spawn
(42.5, −232) the camera of the 2.3 m body met a room's shelf: furniture checked only its room's blockers, not the
camera space round a spawn. (2) The tier-3 camp at (162, −32) had its −1.57 side crossed by a town-wall trunk: the
trunk skipped the keep-out only at its foot, 6 m below the camp's block top. (3) A cold generation took 6.2–6.7 s
against the 6 s share (main 57f6401, the old map: 1.6–1.7 s, alternated, on mains). The far forms cost 0.35 s of it;
3.7 s was furnish's floor test, the footprint test (two dmath calls) over every solid near each room, per sample.
**Decision:**
1. A room's furniture stays out of the camera's reach round every spawn (boom plus shoulder plus 0.5 m, up to
   CAMERA_CLEAR.height), as cards already did.
2. A town-wall trunk is tested against the keep-out every 4 m up its height, not only at its foot.
3. furnish tests a floor only against solids whose top is that floor (or ramps) and whose footprint bounds meet the
   room. The geometry is byte-identical (same hash); generation takes 3.6–3.8 s.
**Twins:** Dusk's spawn and the camp at (−162, 32) pass the same tests.
### D-LEVEL-034 · 16/12/2026 — Start-up: the bake posts `covered` before interiors and ground cover
**Context:** the quiet final e2e on map/integrate 5ba9c98 had 8 app specs time out waiting for ready. Ring time-to-ready
(lane scene, mains) was 10.9 s solo and 25–36 s with 8 workers: the main thread waited for the worker's `covered`
(generate, 3.7 s) before slicing the blockout (3.8 s). The user ruled the load time fine and chose to ship the overlap.
**Decision:**
1. generate runs the generators that add to `covered` first (buildings, props, nature, objectives, walls, lanes,
   pinewood), posts `covered`, then runs interiors, ground cover and life while the main thread builds the blockout.
   Ground cover culls lanes per 8 m cell (same output). The jungle canopy stays in nature: its leaf cards share the
   far-copy counter (FAR_LEAF.keep), and moving it changed which 1-in-3 far cards were kept. Geometry is identical
   bucket for bucket on both maps, and so are `covered` and the perches.
2. e2e specs share one READY_TIMEOUT_MS (e2e/game.ts): 90 s, about three times the 8-worker worst below.
**Results:** ring ready 8.1–8.3 s solo, 17–31 s with 8 workers. Shots at the base and two mid-lanes, before and after,
differ only by animation (out/review-3/startup/).
### D-LEVEL-035 · 18/12/2026 — Hotfix: only the town wall is dressed as the forest edge (the ring's "transparent" ground)
**Context:** on the live ring (main a0e84df) the user saw the lane ground, then "a ridiculous amount of textures",
as transparent. walls.ts dressed every stone, brick or wood box 15 m or taller as the town wall: a near-black hedge
"shade" sheet 3 cm over its whole top and down its inner face, trunks rising 14 m over its top and leaf clumps up it.
The ring's ground blocks reach down to the map's floor (the +17 bases, the +13 step-up landings, the +7.8 and −3
plinths, the hall's +6.5 supports, the cellar walls): 204 of its 252 tall boxes were taken for town walls, and the
sheet (vertex value 0.02–0.04) read as a hole to the night sky over 878 of the 5,800 nav nodes. Not LOD (band 2, drawn
at every distance), not D-LEVEL-034's order (the town wall covers nothing), not the Pages build (same on a local
`vite build --base=/perch/`; workers are inline, no request fails). The classic and rework maps are not affected.
**Decision:**
1. A tall box is the town wall only if it rises over the play space: no nav node on it, over it or within 6 m of it
   stands as high as its top less 1 m (`risesOverPlay`). Any other tall box is ground: the blockout draws it as
   before (flagstone tops, lane paving). This keeps the ring's 48 perimeter walls, the classic map's 4 and the rework's
   168 exactly as they were.
2. A nest's down feathers (featherCard) go to a cutout mesher: on the opaque pass their clear texels drew as squares.
3. Guards: environment.test.ts checks every nav node of the default map for a dark sheet over its ground and, where
   the layer covers the top, a top drawn near (band 2 or 6) and far (band 2 or 7), and that no card layer is on an
   opaque pass (both fail on a0e84df: 878 nodes, 1,572 vertices); materials.test.ts that every non-card layer is fully
   opaque and opaque materials have no blending, alpha test or back faces; smoke.spec.ts that the generated textures
   are in (texture memory over 5 MB at Medium).
**Results:** environment triangles (all bands) 4,162,713 → 4,091,305; drawn per camera at Medium −1 to −6 % (hall
480,184 → 456,562, Dawn court 446,214 → 429,344); draw calls unchanged at every camera. Shots before and after in
out/review-4/hotfix-ground/.
### D-AI-026 · 16/12/2026 — Release gate on map/integrate (50bf394): fledglings fall straight, over or under counts as held; cheaper unit moves and sight rays
**Context:** release-matches seed 11 (ring) had 9 stuck: Slingers and Menders on the hall roof's 14.4 m tier and in the
hall lane straight under them, 7.9 m apart, each chasing one below or above. world.perf failed twice on the ring: the
fledgling test saw 61 unit hits in its window (over 100 wanted), and the objectives test cost +0.31–0.34 ms (budget 0.3).
**Decision:**
1. A fledgling falling (in the air since last tick) drops straight: no steering. Off the Riverbank cable over the cut
   (z −25.4, over the lane's floor, so a drop D-SYS-018 allows), it marched on through the 8 m fall and landed 4 m on,
   past the cut's end, on the 14.4 m tier. That was the only way up: no unit rose more than a step in a tick all match.
2. A Slinger or Mender in reach with its shot blocked is held (it lets the target go, Hotfix 3.5) when it stands over or
   under the target (flat distance under their two radii), not only when it didn't move: two a floor apart chasing each
   other moved millimetres a tick round one spot, so "didn't move" never fired.
3. Pure speedups (outcome hashes unchanged: ring seeds 1–4 and rework 1–2 over 20 min, the objectives scenario, ring
   seeds 11–14 to the end). unitBlocked (D-CTRL-010) first reads a 2 m grid of the highest top a solid's footprint box
   (grown by a cell) allows there, and skips its four ground columns where that is under the body's reach: units' moves
   cost 0.19 → 0.07 ms a tick in the march. Vision's line-of-sight rays use the new PhysicsService.blocked, which stops
   at any hit instead of finding the nearest.
4. world.perf's fledgling window opens when the fronts meet (the first unit hit; at least 25 s, at most 90 s in): the
   ring's lanes meet at about 0:41, after its old window. No budget changed.
**Results:** ring seeds 11–17 to 60 min: 0 stuck (seed 11 had 9), dusk 5 / dawn 2. world.perf, 3 alternating pairs
against main 57f6401 (the classic map): fledglings +0.35–0.37 ms with 488 hits (main +0.23–0.25; bound 0.5);
objectives +0.26–0.29 ms (was +0.27–0.34; main +0.23–0.31 in the same pairs, once over; budget 0.3).
**Why:** the stall and the roof landings are AI faults the gate found. The ring's perf was over on real cost: its
units' moves cost five times the classic map's, mostly D-CTRL-010's wall check, which now costs little without changing
a result; the rest is the ring's size (165 creatures, 487 Nests and Feeders against 77 and 108).
### D-ECON-006 · 18/12/2026 — Seed income back on the reference's curve, source by source (D-EP-056 Q2)
**Context:** the user, again: "you still earn souls too quickly". On 16/12 main (a0e84df, the ring) a bot match ran 1.34×,
1.5×, 1.9× and 2.0× D-DIR-017's net worth at 3, 10, 16 and 24 min, and ended at 27.6 min (median). Income was on the
curve on 13/12; it drifted with D-SYS-027 (unshot pods paid out), farm-first bots (D-AI-017) and the ring's bigger farm.
**Measure:** `tools/pacing.ts` now splits income by source, finer than SeedReason: a payment the economy makes from its
own phase is a sprig, a pod or passive income; one made inside another event is a Feeder, an instant share or a kill.
Towers are counted from structure deaths. 20 seeded all-bot matches on the ring, medians a hero.
**Decision:** every source pays the reference's value (deadlock.wiki, D-EP-033) except passive income and the
fledglings' growth. Team totals in the reference are split six ways, because PERCH pays each hero alike; the
Rejuvenator's goes whole to the Ember's claimer.

| Source | Before | After | Reference |
|---|---|---|---|
| Fledgling (V) | 100 × (1 + 0.4 a min), cap ×7.2 | 100 × (1 + 0.15 a min), cap ×7.2 | 100 + 2 a min |
| Camp creatures | beetle 180, weasel 400, rat 240, toad 600, badger 2,240, cub 480 | 43, 85, 51, 128, 189, 85 | Haunts I 43, II 85, III 189; camps of 3 |
| Hawk, Heron, Warden, Shrine (a hero) | 900, 1,800, 750, 1,500 | 229, 612, 167, 333 | 1,375, 3,675, 1,000, 2,000 a team |
| Roc (a hero) | 1,200 + 20 a min | 250 + 4.2 a min | Mid-Boss 1,500 + 25 a min a team |
| Ember (the claimer) | 800 + 20 a min | 500 + 9 a min | Rejuvenator 500 + 9 a min |
| Egg | 400 + 70 a min | 250 + 70 a min | Soul Urn 250 + 70 a min |
| Bell Feeder (F; light, heavy, break) | 1,200 + 12 a min; 1/16, 1/8, 1/2 | 310 + 4.65 a min; 1/20, 1/10, 1/2 | Sinner's Sacrifice, the same |
| Hero bounty | 480 + 3% of the victim's worth | 300 + 4.5% | 200 + 50 a min: within 11% along the curve (was +47% at 3:00) |
| Passive | 3 a second from 1:00 | unchanged | none |
| Nest sprig (ring) | 18 + 1.4 a min (twig), 36 + 2.7 (woven) | unchanged | crates 18 + 2, 36 + 4 |

The hero bounty keeps GDD §8.3's shutdown and comeback. The fledglings' growth is the one fitted number: bots don't
break crates, farm camps before about 12:00 or hit Feeders, which reference players do between waves, so the lane
carries that income. Bot behaviour is unchanged.

Income a hero (medians, Seeds earned, purse not included):

| Source | 10:00 before → after | 16:00 | 24:00 |
|---|---|---|---|
| Fledglings: last hits, shares, pods | 9,033 → 5,066 | 18,805 → 9,724 | 30,915 → 15,956 |
| Passive | 1,623 → 1,623 | 2,703 → 2,703 | 4,143 → 4,143 |
| Camps | 36 → 2 | 3,937 → 510 | 6,103 → 865 |
| Towers | 450 → 0 | 1,350 → 172 | 4,500 → 956 |
| Hero kills and assists | 648 → 416 | 1,082 → 654 | 2,366 → 1,566 |
| Roc and Embers | 0 → 0 | 0 → 0 | 1,124 → 350 |
| Egg | 0 → 0 | 212 → 197 | 385 → 317 |
| Nests, Feeders (bots hit no Feeder) | 0 → 0 | 25 → 30 | 69 → 88 |

The curve, net worth a hero with the purse (target ±10% at 10, 16 and 24 min):

| Mark | Target | Before | After |
|---|---|---|---|
| 3:00 | 1,700 | 2,276 (+34%) | 1,987 (+17%) |
| 10:00 | 8,000 | 12,215 (+53%) | 7,976 (0%) |
| 16:00 | 15,000 | 29,114 (+94%) | 14,414 (−4%) |
| 24:00 | 25,000 | 50,003 (+100%) | 24,089 (−4%) |
| 30:00 | 33,000 | 60,993 (5 matches) | 30,802 (−7%, 16 matches) |

Levels 3, 12, 18, 26, 31 at the marks (targets 3, 13, 19, 27, 32; were 3, 16, 30, 36, 36). Match length median 31.8 min
(27.9–42.2; was 27.6, 24.5–36.0), 20 of 20 decided, Dawn 5, Dusk 15 (was 6, 14). First Hawk 11.9 min, Heron 20.4,
Warden 24.9, Shrine 26.6 (were 9.7, 17.6, 22.3, 25.3).

Farm first (`tools/farm-first.ts`, the same 20 seeds):

| Measure | Before | After |
|---|---|---|
| Fights started alone | 179 (6%, 8 a match) | 192 (6%, 9 a match, in matches 15% longer) |
| … a target the bot picked, not a finishing kill | 64 | 66 |
| Objective threats answered | 62% | 62% |
| Fights joined by heroes with nothing pressing | 61% | 56% |
| Farm share of earned Seeds at 5, 10 and 20 min | 94%, 91%, 89% | 97%, 91%, 90% |
| Kills a minute; by 10:00 (medians) | 1.20; 13.5 | 1.23; 11 |

An earlier pass with the old hero bounty had 92%, 90%, 88% farm share and 62% joins (of 378 chances), so the joins
figure moves with the match, not with a rule.

**Release matches** (`npm run release-matches`, seeds 1–20): 20 completed, 0 crashed, 0 without a winner, 0 stuck;
Dusk 15, Dawn 5; 28.4–42.7 min, median 32.3.
**Test:** `tests/rules/pacing.slow.test.ts` (`npm run slow`): seeds 1–3 to 24:00, median net worth a hero within ±20% of
D-DIR-017 at 10, 16 and 24 min. Tests that hard-coded the Feeder shares, the Roc's GDD reward and the Egg's base read
the data now.
**Open:** 3:00 sits at +17% (passive is 30% of it). Gun time-to-kill at 16:00 and 30:00 is now over feel-reference §6's
windows for most pairs, and max HP is ×5.3 at 24:00 against 3.8 (the investment bonuses, D-SYS-026's open item): both
were hidden by double net worth. `tools/wiki/stage4.ts` still prints data/world.ts's old GDD Nest, Roc and Feeder
values, which the economy doesn't read. (Fixed in release/next: it reads ECONOMY.nest, .roc and .feeder.)
### D-LEVEL-037 · 17/12/2026 — Ring spawns face their outer stair; the hub 2 m higher; the D-LEVEL-016 skips removed
*Renumbered from map/next's D-LEVEL-035 at the release/next merge: main's ground hotfix took D-LEVEL-035 first.*
**Context:** (1) Both flocks' ring spawns faced north, into the Roost hall's leap-out, whose 0.9 m sill is 2 m ahead,
so W from a fresh spawn walked into it. (2) The Patron statue was reported to clip the hub spurs. Measured on the posed
rig: the statue tops at 12.7–12.9 m over its base in phase one and 17 m with its wings up in phase two, and the wings
stand off every spur's line. The 23 m in structures.test.ts's comment is the phase-two arena light column (a translucent
effect), not the head. The spurs' ride line ran 16 m over the base (ROOST_HUB_UP 4), 2.4 m over the statue's head at
the worst, and the drawn cable (2.3 m over the ride line) ran into the hall's roof and the leap-out's lintel at
34.9 m. (3) lanes.test.ts and interiors.test.ts held 3 `it.skip` lines (12 tests) from the rework (D-LEVEL-016).
**Decision:**
1. Each spawn faces the head of the outer stair on its side of the hall, along the spawn floor; Dusk's are the turn.
   A map test walks 8 m ahead of every spawn on the floor with a hero's width clear.
2. ROOST_HUB_UP 4 → 6: the ride line runs 18 m over the Patron's base, at least 4.1 m over the posed statue in either
   phase. The hall's roof goes to +39.4 (was +35.4) and the leap-out to 11 m tall, so the drawn cable and its pulley
   leave under the lintel; the cable test checks the drawn cable's column, and a rider's feet over 17.5 m near the
   statue. Lowering or scaling the statue was not needed, and ROOST_HUB_UP 24 would put the hub 26 m over the spawn
   floor, out of the hall.
3. The 12 skipped tests are removed on purpose, one line each in the files: they measured the rework (its band, base
   and 0 m ground) or its dressing pass; the ring's frontage needs a reference-first sketch first.
**Not done:** a respawn keeps the hero's yaw at death (the controller's reseat, SIM's area); the ring's one landing
board (c-t1's upper door, district C) sits half inside c-t2's parapet.
### D-LEVEL-036 · 18/12/2026 — Ring back deck at +31 (D-LEVEL-028 phase B); lane cables at the reference's height, per map
**Context:** the study approved on 17/12 (review-4 next-study, sketch-top, sketch-profile) maps the reference's base: a
high deck behind the Patron with the spawn row 53 to 55 m back and the shop 73 m back and 14 m aside, the lane cables
held high off the base and 15 m over the lanes. The ring's spawn tier sat at +27 just 12 m behind the Patron, the bounds
stopped at z ±249, and the cables ran 12 m over the floor everywhere (UPDRAFT_HEIGHT), so the hub was at +35 and a
cable could not be reached from more than 14 m below (UPDRAFT.reachAboveMax).
**Decision:**
1. Back deck: the base-edge walls go out to z −301 (a bay x −22..90.5, walls 4 to 12 m thick behind it), the bounds to
   z ±305. A +31 deck: a back band z −261..−301 and wings forward to −232. Ways down: rear steps +17→+23 (x 19..51,
   z −229..−241), a +23 landing, twin stairs to +31 (x 21..27 and 43..49, z −247..−261), a 30° wing stair per side
   lane (x −10..−4 and 74..80, z −232..−208) and the +32 vent platforms, whose galleries now start at the wing fronts.
   The spawn hall (x 18..52, z −296..−266) is roofed at +40, open to the north for the cables, with a door each side.
   The spawn row is at z −274 (54 m behind the Patron), facing its side's twin stair; the Roost shop is at (24, 31,
   −291), its ring 26 m so it takes in the spawn row and stays inside the hall. The +27 tier, the Roost hall, its outer
   stairs and the old galleries are gone. Dusk's base is the half-turn.
2. Cable height per map: MapSpec.updraft (a CableSpec) sets a map's height over the lane, hub lift and an optional hold.
   The ring's: the hub at +37 (6 m over the deck), held at +37 out to each base front (its step-up edge), eased down to
   15 m over the lane floor within 40 m, then 15 m over the plan corners to the centre (measured: median 15.0 to 16.8,
   lowest 14.2, highest 23.4 over a dip). The rework and classic maps keep UPDRAFT_HEIGHT 12 and ROOST_HUB_UP 6
   (unchanged bytes; the rework Updraft test passes as it was). The gate stations of a held cable move to the base
   front: at the gate, 20 m up, a jump off toward home landed on the Patron.
3. UPDRAFT.reachAboveMax 14 → 24, so a 15 to 20 m cable latches from the lane (the reference's pull-up of 0.5 to 0.8 s);
   the boarding hint reads the same reach. Mast feet come from the lane floor under each station (stationFoot), not
   12 m under the line.
4. Prims (D-DIR-019 cap 775 a quarter, not raised): quarters A 692, B 745, C 729, D 688 (were 714, 739, 751, 682);
   2,846 solid. Nav: 5,922 nodes and 26,892 links (were 5,800 and 26,404); every lane's gate and both vent platforms are
   walked to from the spawn by stairs alone, and still with the rear steps or the wing stairs shut.
5. Tests changed with it: the ring's round test allows the bays; the base tests read the deck; the ownership evenness
   bound is `< skew + 2` (each end rounds up a stretch); the D-SYS-023 crossing claim reads the stretch at the
   fledgling's own z; the 36-ride spawn boarding test has a 60 s timeout; the crumbs test waits out a crumb picked up
   while breaking the Nests (seeded, so it moved with the map).
**Not done:** the minimap still stretches the bounds (now 498 × 610) over its frame with the ground ellipse filling it,
so the ring draws about 18% short of the ellipse north to south (UI's area). The backdrop's floor hole and tree rings
follow the bounds out to the bays (behind the 60 m wall). structures.test.ts comments still say 12 m (ART's area).

### D-UI-051 · 18/12/2026 — The minimap and big map keep 1 m the same on both axes
**Context:** D-LEVEL-036's "not done": the map projection stretched the bounds over the frame on each axis. The ring's
bounds are 498 × 610 m against the 260:300 frame, so it drew 6% wider than tall (the rework 3%), with its ground ellipse
filling the frame and the ring about 18% short of it north to south.
**Decision:** `mapPoint`/`mapWorld` (src/client/ui/model.ts) use one scale, `mapScale`: the bounds fit inside the frame,
centred, with a letterbox margin on the shorter axis (the ring: 7 px each side on the minimap, the classic map none). The
frames are unchanged (the minimap's 236 × 272 px inside its 360 px circle, the big map at 260:300). The ground ellipse is the
one inside the bounds; building, lane and cable widths use the same scale. Pings, hero and unit dots, objective icons, the
camera cone and click-to-ping all go through `mapPoint`/`mapWorld`, so they agree. On the ring the ellipse covers the play
circle and the bays but for the bays' outer corners. Test: minimap.test.ts, a 100 m world circle draws round within 1% on
the ring, rework and classic bounds in both frames (the old projection was 6.3% and 3.1% off), and a click maps back.

### D-AI-027 · 17/12/2026 — A bot's line check looks from the muzzle it will shoot from
**Context:** `clear()` in `bot.ts` (the line check of D-AI-023 and D-AI-024) cast its ray from `muzzlePoint` at the
bot's current yaw. The muzzle sits on the right shoulder (the Owl's is 0.51 m right and 0.55 m forward), so a bot facing
away from a candidate judged the line from the wrong side of its body: a target round a corner could be refused, or one
behind a wall taken, until the bot happened to turn.
**Decision:** `clear(e, p, yaw)` checks from the muzzle at the yaw the shot will leave at. Target picks (lane targets, the
fight's line search, the farm stand and the ally heal pick) use the yaw facing `p`. The fire gate (`lineOfSight`) passes
`aim.yaw`, the yaw the command sets this tick and the gun fires along. No extra rays.
**Tests:** `farm.test.ts` "D-AI-027": a bot rooted and held facing away from a mender picks it and fires on it. From the
muzzle it has while facing away, a wall blocks the line; turned to the mender, the shot is clear. The pick fails on the
old check, and the shot fails with the fire gate alone left on the current facing.
**Measured:** the release gate (20 ring seeds, 60 min, 12 bots): 20 decided, 0 crashed, 0 stuck, Dawn 10 and Dusk 10,
25.5–42.8 min. Seed hashes move from main's (seeds 1 and 2 at 10:00: `f4edb67037f0066e` and `fd8557b0e69aba30` become
`2a183e70c3bdf656` and `4c9396076183a7b1`). This change alone moves them: with D-SYS-034 reverted the hashes are the
same, as no bot is stunned mid-parry in those 10 minutes. The cost is one `atan2` a check: the AI's share of the step is
22% before and after in a paired `ai.perf` run (the machine was loaded, so the absolute times aren't comparable).
### D-SYS-034 · 17/12/2026 — A stun that drops a parry leaves it on cooldown
**Context:** a stun during a parry's window dropped the parry with no cooldown (`melee.ts`), so a parrier could parry
again as soon as the stun ended. In the reference the parry goes on cooldown when it is used, and only a successful
parry against a hero refunds it (deadlock.wiki, Parry and Mechanics pages, checked 17/12). A parry cut short by a stun
is not a success.
**Decision:** a stun that drops an open parry (riding or not) sets `parryReady` to the window's planned close plus
`COMBAT.parry.cooldownS`, as a whiff does. There is no whiff lockout and no whiff event: the stun is the recovery.
GDD §5.8 says so.
**Not changed:** PERCH's parry numbers differ from the reference's. PERCH has a 0.6 s window, a 5 s cooldown from the
window's close and a 2 s stun on the attacker. The reference has 0.75 s of a 1 s animation, 4.5 s after a miss, and a
2.75 s stun with +25% damage taken. These are left for the EP.
**Tests:** `melee.test.ts` "a stun that drops a parry still puts it on the 5 s cooldown". It fails without the change.
### D-SYS-035 · 17/12/2026 — Checked against the reference, unchanged: the knock-off window, reloading on an Updraft
- **Knock-off window (D-SYS-030).** The reference knocks a rider off only while attaching and in the first 3 s of a
  ride. After that the rider can't be knocked off but takes about 54% more damage. It has no spawn rule
  (deadlock.wiki Ziplines page, checked 17/12). PERCH knocks off for the whole ride, with the hub and start-ride
  exemptions. That is the user's own ruling (D-SYS-030, 15/12), later and more specific than D-EP-054, so it stays.
  `UPDRAFT.knockWindowS = 3` switches to the reference's window; the extra damage after it isn't built. This is for
  the EP to decide.
- **Reloading while riding (D-SYS-029, D-SYS-032).** No source says the reference stops a reload on a zipline; riders
  shoot and reload there as far as the sources show (`out/reference/mechanics/rules.md` §3; the wiki's Ziplines page is
  silent). PERCH blocks the gun on the cable but the reload runs on: in `guns.ts` the press and `progressReload` run
  above the riding gate. That matches the reference. `tests/rules/updraft-ride.test.ts` ("reloading still runs on the cable")
  covers it.
### D-SYS-036 · 17/12/2026 — The Murmuration: the reference's bridge capture event, on the ring's side-lane walkways
**Context:** the user approved the next-step study on 17/12/2026 (`out/review-4/next/`: "add it"). It puts the
reference's side-lane capture event on the ring's Hedgerow and Pinewood walkways at (−212, 10, 0) and (212, 10, 0),
each a 21.5 m circle. This supersedes D-DIR-010's "Not adopted: … the rift capture event", with the user's approval
of 17/12/2026, and D-SYS-021's "Not built: rift troopers". The name is PERCH's own (a flock of starlings).
**Decision:** the rules are the reference's (deadlock.wiki, Unstable Rift and Teleporter pages, checked 17/12), in
`MURMURATION` (`data/world.ts`) and `sim/world/murmuration.ts`. GDD §7.16 has the table.
- **Timing:** first stirs 10:00–12:00 (seeded); called on the HUD, map and announcer 60 s later; opens 20 s after
  that. The next stirs 6–8 minutes after the last one stirred, on a random bridge, and never before the last one ends.
- **Capture:** a living hero on foot within 21.5 m flat and 8 m in height is in it. A flock alone fills in 12 s
  whatever its numbers; both fill while present but only one alone takes it; progress stays while nobody is in it.
  Comeback: a trailing flock fills in down to 6 s, the leader in up to 18 s, linear to a 20% net-worth deficit.
- **Contest:** 60 s in all with both flocks in it scatters it into 13 neutral seed pods worth the bounty.
- **Reward:** 1,482 + 222 a minute from 13:00, split equally among the flock at once. A reward wave of 5 Scrappers
  (+9 for a trailing flock, linear to 20%) walks the bridge's lane from the taker's gate, one every 0.5 s, at
  ×(2 + 0.2 per earlier take, to ×2.6) health and damage and 30% Song resist (+5% each, to 45%). They give no Seeds.
- **Seen:** a hero in the open circle shows on the enemy minimap.
- **Bots:** from the call, the 2 bots of each flock nearest the bridge and within 120 m go and hold the circle (it
  counts as a stake, so they fight there). Bots farther off keep farming (farm-first pacing).
- **Client:** an objective-strip line (time to open, then each flock's %; "scattering" from 50 s), a circle on the
  minimap from the call (filled once open), a "MURMURATION n m" label over the bridge from the stir, announcer lines
  and a feed line.
**Assumptions (the wiki is silent or unclear):** "6–8 minutes after the previous" is read from the last stir, held
back to the last one's end. The contest clock is cumulative. The reward units are Scrappers. They spawn at the gate
and ride out like a wave. Scatter pods use the standard pod life.
**Not built:** the reference's 25% melee resist on its rift troopers (PERCH has no melee resist stat) and its comeback
extra souls (no numbers published). Reward-unit art: `UnitInfo.murmuration` marks them, with no view field yet.
**Tests:** `world/murmuration.test.ts` (timing, 12 s capture with bounty split and reward call, who counts, map reveal,
contest and scatter, comeback rate and extra units, the reward caps, the reward wave's spawn, stats and no bounty);
`ai/murmuration.test.ts` (a near bot goes and takes it, a far one doesn't); `map/ring-middle.test.ts` (the spots);
`ui/hud-model.test.ts` and `ui/minimap.test.ts` (strip line, map circle). Each fails without its piece.
**Measured:** the release gate (20 ring seeds, 60 min, 12 bots, with D-SYS-037 and D-SYS-038): 20 decided, 0 crashed,
0 stuck, Dawn 9 and Dusk 11, 26.0–42.8 min, median 28.8 (mean 29.6). The same gate on the parent commit f7e418a: Dawn
10 and Dusk 10, 25.5–42.8 min, median 29.4 (mean 30.8). Both medians sit under the 30–40 min target; this change
doesn't cause that. The Murmuration opened 58 times and was taken 43 times (Dawn 19, Dusk 24), at least twice in
every match, first at 11.6–14.4 min. It never scattered. The other 15 were still open when the match ended. The flock
that took the first one won 12 of 20. Seed hashes move (seeds 1 and 2 at 10:00: `2a183e70c3bdf656` and
`4c9396076183a7b1` become `9373f2d9ec2da0e5` and `794130fcf0eec940`): its state and RNG stream are hashed, and
respawn yaw and the teleporter status change play. **Cost:** none measurable. Paired runs
against f7e418a, alternated: a 12-bot match from 12:00 to 12:50, round the first capture, median 0.80 ms a step new
against 0.81 base; the world perf's no-neutrals match 0.150 against 0.150; `ai.perf` 0.18 ms against 0.17–0.21. The
Murmuration does nothing until it opens and then loops the heroes once a tick; its bot rule is one distance check a
decision.
### D-SYS-037 · 17/12/2026 — Teleporters as the reference: +3 m/s for 5 s on arrival; the Golden Egg carrier can't use them
**Context:** the same study ("keep 4 s, add both"). The reference's teleporter gives a short speed boost on arrival
and won't take the Urn courier (deadlock.wiki Teleporter page, checked 17/12). The ring's pads keep their 4 s channel.
**Decision:** arrival applies the 'Teleported' status (+3 m/s move speed, 5 s; `TELEPORT.arrival`). A hero with the
`eggCarrier` condition never starts a channel. Bot carriers route round the pads (`Nav.pads` added to their avoided
links), and a carrier bot never stands on a pad waiting.
**Tests:** `world/teleporters.test.ts` "give +3 m/s move speed for 5 s on arrival" and "won't take the Golden Egg
carrier". Both fail on the old code. `ai/nav.test.ts` "lists the pad links" covers the set the carrier avoids.
### D-SYS-038 · 17/12/2026 — A respawned hero faces its spawn point's way
**Context:** the Level agent turned the ring's spawns to face their outer stairs; a respawned hero kept the yaw it died
with, so it could come back facing a wall. The study asked for the reset (approved 17/12/2026).
**Decision:** a respawn at the Roost (not a Rekindle revive where the hero fell) sets the hero's yaw and its latched
command yaw to its spawn's yaw. The client already reseats its look on `hero.respawned`. A bot adopts the yaw into its
aim on the same event.
**Tests:** `combat/damage.test.ts` "a respawned hero faces its spawn's way" and `ai/respawn.test.ts` (a bot's first
command back keeps that yaw). Each fails without its change.
### D-SYS-039 · 18/12/2026 — The reference's knock-off window: 3 s, then 53.6% more damage instead
**Context:** on 17/12/2026 the user chose "Match the reference" for the Updraft knock-off. This supersedes D-SYS-030's
whole-ride knock-off and D-SYS-035's "it stays". The reference (deadlock.wiki Zipline page, checked 18/12): enemy hero
damage while attaching or in the first three seconds of a ride knocks the rider off. After three seconds the rider
can't be knocked off, and "damage taken will apply an additional 53.6% of damage" as knock-off damage, which spirit
resist reduces (the wiki derives it from a 35% amp compounded on itself).
**Decision:** `UPDRAFT.knockWindowS` is 3. A knock-off (D-SYS-030's straight drop, 15% of max health and stun,
unchanged) happens only from the latch until 3 s after the attach ends (`Ride.safeAt`; the pull-up counts as
attaching). Rides boarded at a Roost hub and the 0:00 start ride keep their exemption from it (the user). Past the
window, on any ride, each non-lethal enemy hero hit adds `UPDRAFT.rideDamageFrac` 0.536 of its damage (the amount
`damage.applied` reports) as Song damage, `unscaled` like the knock: cut only by the rider's Song resist, with no source
scaling or lifesteal and no amplification on the rider. It is credited to the attacker, `via 'objective'`, and as the
cable's own damage it never adds to itself.
**Assumptions (the wiki doesn't say):** "damage taken" is read as enemy hero damage, the trigger of the knock-off it
replaces, so fledglings, towers and allies add nothing. The hub and start-ride exemption covers the knock-off only, so
past 3 s those rides take the extra too. DoT ticks each add theirs.
**Bots:** unchanged. Target picks (`fightTarget`) have no rider rule, so bots shoot riders in the window and past it
alike, and past it their hits do 53.6% more, so no shot is wasted. A riding bot still gets off with an enemy hero
within `RIDE.dangerM` (D-AI-018). Only the `ride()` comment changed.
**Not built:** the reference's blue effect on a rider past its 3 s (the view has no field for it yet).
**Tests:** `tests/rules/updraft-ride.test.ts` "past 3 s no knock-off: each enemy hero hit adds 53.6%…" fails on the old
code. "2.5 s into a mid-lane ride" (it was 10 s) keeps the knock-off inside the window.
**Measured:** 4 ring seeds (1–4), 20 min, 12 bots: 4 completed, 0 crashed, 0 stuck. Seed hashes at 10:00 move (seed 1
`9373f2d9ec2da0e5` to `1155421268ae7eac`, seed 2 `794130fcf0eec940` to `f1f7c1765515532c`; the old pair re-run on
f8438f2), as riders now stay on past 3 s and take the extra.
### D-SYS-040 · 18/12/2026 — `ViewFlag.Murmuration` on the Murmuration's reward fledglings
**Context:** D-SYS-036 marked reward fledglings with `UnitInfo.murmuration` but gave the client no way to see it, so
ART can't style them.
**Decision:** core's view sets `ViewFlag.Murmuration` (0x10000000) on a unit with `UnitInfo.murmuration`. It is view
only: no new sim state, nothing hashed, and the renderer doesn't use it yet.
**Tests:** `world/murmuration.test.ts` (the reward wave test): a reward fledgling carries the flag and a plain Scrapper
doesn't. It fails without the view change.

### D-ART-017 · 18/12/2026 — Murmuration reward fledglings: a gold-white crest, 1.15× and a flock rim, in the Scrappers' instances
**Context:** D-SYS-040 put `ViewFlag.Murmuration` on the reward Scrappers (D-SYS-036) for ART. The reference draws its
boosted units visibly stronger; PERCH matches the intent with its own bird look.
**Decision:** a reward Scrapper is drawn 1.15× larger, under a crown of five glowing gold-white plumes (three past
30 m), with a faint fresnel rim in its flock colour. It stays in the plain Scrappers' instanced meshes, so it adds no
draw call:
- The crest is built into every Scrapper's two levels as a variant part (finish glow from `VARIANT_GLOW`, 10). The
  instance glow, 0 on fledglings until now, is 1 on a reward unit; while it is 0 the shader collapses those vertices,
  and a shadow material (`variantDepthMaterial`) does the same in the shadow pass, so a plain Scrapper casts no crest.
- The rim is the glow material's new `uStateRim` term, scaled by the state. Fledglings have one material per flock on
  the one program for its colour; creatures, props and structures keep a black rim.
- All of it is opaque: no transparency anywhere.
**Cost:** every Scrapper carries the crest's triangles, 670 to 690 near and 240 to 249 far (+3.0 % and +3.75 %, inside
the 700 / 250 caps). One more shader program, for the fledglings' shadow pass.
**Seen:** `out/review-4/murmuration/` (`?scene=sandbox&modelWave=8&modelMurmuration`; the Scrappers of every other row
from the front are rewards). At 15 m the crest is a small pale spiky tuft and its gold mostly washes out to cream; the
rim (amber on Dawn, lilac on Dusk) and the size are what pick a reward unit out of its wave. Close up the crest reads
as a gold crown.
**Tests:** `models/models.test.ts`: a reward Scrapper's instance has glow 1 and 1.15× the scale of a plain one in the
same mesh, which has the shadow material (fails on the old rig); only the Scrapper's levels carry variant triangles,
within 10 %; the glow material hides variant parts after `begin_vertex` while the state is off and rims the state in
the flock colour, and the shadow material hides them too.
### D-EP-056 · 17/12/2026 — Stage 5 approved; the user's answers to the Stage 5 and 6 reassessment
**Context:** the reassessment (`out/roadmap/stage5-6-reassessment.md`, 16/12/2026, with its EP verification block) asked
twelve questions. The user answered on 17/12/2026. This supersedes "Stage 5 does not start after Stage 4" (the user,
21/11/2026): Stage 5 is approved.
**Decision:**
1. **Q1:** matches last 30–40 minutes (not 25–40, and not the accepted 29). N1 must lengthen matches from about 29.
2. **Q2:** Seed income goes back to the D-DIR-017 curve.
3. **Q3:** the placeholder remainder stays in Stage 4 as one small release. Projectiles do not count as placeholders.
   Seed pods get a model.
4. **Q4:** the 60 FPS yardstick is the dev laptop iGPU, Medium, 1080p, on mean and p95.
5. **Q5:** full mechanical ability reworks are allowed without per-ability approval.
6. **Q6:** a small camera impulse on heavy melee, parry and boss slams only, none on gunfire, with a slider. The user sees
   it before it merges.
7. **Q7:** the offline single file stays as a tested fallback. GitHub Pages is the documented way to play.
8. **Q8:** the repo and the Pages site are public.
9. **Q9:** easy, normal and hard bots in the menu.
10. **Q10:** per-ability telemetry for all 96; ablation only for the flagged.
11. **Q11:** Build Lab cores per bird on decided matches, then wired into the game.
12. **Q12:** order: the queued release, then the Stage 4 remainder, then Stage 5 wave A, which may overlap the remainder.
**Why:** the answers take the reassessment's recommendations, with a longer match window (Q1), a wider rework licence (Q5)
and a public repo (Q8). STATUS.md carries the resulting Stage 5 and Stage 6 plan.

### D-ENV-007 · 18/12/2026 — The camera fade never cuts a standing surface; ceilings and undersides lit like walls
**Context:** review-4 (`out/review-4/release-next/sweep`). Looking down in the Dawn spawn hall, the D-ENV-006 camera fade
cut a dithered disc out of the hall's flagstone floor and the blockout's smaller, darker tiles showed through (the
"transparent ground" kind of defect). Interior ceilings and roof undersides drew near-black: at blue hour (D-EP-055) a
face pointing down gets only the hemisphere's ground colour (0x262c3a), about a fifth of what a wall gets, so the spawn
hall's open front read as a void.
**Decision:**
- The fade (environment `FADE_FRAG`) keeps every fragment of a triangle the camera sees from above whose world normal
  (from screen derivatives, so the triangle's own) is within the sim's walkable slope, `cos(GROUND.maxSlope)` less
  0.02: floors, treads, rugs, tiles, flat litter and feathers. Steeper dressing (walls, leaf cards, whose |y| stays
  under 0.65) between the camera and the hero still fades. A flat awning top above the hero no longer fades.
- The mesher stores a level shading normal for down-facing faces (its level part, or turned from the key light when
  it faces straight down), so the hemisphere lights a ceiling, soffit or eave underside as it lights a wall and the
  key never does; the winding still faces down and the baked underside shade (30 %) keeps it darker than the walls.
- Every room under a solid prim gets a ceiling sheet just under its roof (plaster in stone buildings, boards in the
  rest), holes and stairwells left open, in band 2 so it shows from across a court. The spawn hall's ceiling is a
  blockout prim the layer does not cover; the sheet hides it.
- Cost: 992 more triangles in the always-drawn band (4,101,135 to 4,102,127 over all bands), no new batch entries,
  draw calls unchanged.
**Not changed:** the grey bar over the hall in `hall-front-from-lane-cut` and `hall-sunk-court-inner-level` is the
Roc's world health bar (bars.ts, 140 px at 1080 lines, neutral grey) at about (0, −13, 0) in the cistern under the hall:
bars draw over the scene with no depth test, and the Roc counts as seen. That is the bars layer's call, not this one's.
**Tests:** `environment.test.ts`: each batch's compiled fade guards its discard with the walkable-normal test; a box's
bottom face winds down but stores no down-pointing normal; each spawn hall has a band-2 down-facing ceiling over its
spawn. All three fail on the old code.

## D-RENDER-031: the world never waits forever for shaders to link (hotfix, 18/12/2026)

**Problem:** the user saw "everything see-through" on the live game: on a real GPU only birds, Wardens and a few props drew, with no ground, buildings or trees. The cause was relink() (render/index.ts), which held draws and the sliced scenery build until three's compileAsync resolved. On Intel Arc with ANGLE D3D11, KHR_parallel_shader_compile never reports a program complete, so it never resolved. Every check runs on headless software GL, which has no such extension, so they all passed.

**Decision:**
- The wait is capped at 1.5 s (LINK_WAIT_MS); after that, programs link on first use (a hitch at worst).
- The grade writes alpha 1, so the frame is opaque (from fix/env-far, D-LEVEL-038).
- The camera fade never cuts a standing surface (D-ENV-007, cherry-picked).

**Guard:** a new e2e/smoke.spec.ts test fakes a driver whose parallel compile never completes and requires the overview to draw more than 100k triangles. It fails without the cap (checked) and passes with it.

**Lesson:** visual checks must include a real-GPU capture: headless Edge with --use-angle=d3d11 --enable-gpu, at DPR 1 and 2.
