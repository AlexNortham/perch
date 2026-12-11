# Gap audit 2 · Game Director (#2) · tag DIR

Read W5-common.md first, then D-EP-002 (originality), D-EP-046 (as close as possible to the reference), D-EP-047,
D-EP-048 and D-EP-053. Then read `docs/reference/feel-reference.md` (G01–G30) and `docs/art/style-guide.md`.

**The user's priority now (11/12/2026):** "make it as close to deadlock as you can that is the priority, in aesthetics
gameplay and functionality".

**The boundary still holds (D-EP-002).** Match the reference game's mechanics, systems, pacing, feel and production
quality as closely as possible. Never copy its names, characters, art, music, sounds, UI art or exact map layout. PERCH's
look stays its own bird world; "close in aesthetics" means the same quality bar, readability, mood, lighting craft,
density and polish, not the same assets or designs.

## The job

Audit the current build against the reference and write `docs/reference/gap-audit-2.md`.

1. **Play the current build.** It's `integrate/w5` at a0396f5 or later. Use `npm run shots` and the scenes, and look at
   every image you capture. The build has:
   - lanes with bridges, height change and isolation;
   - the zipline start;
   - 21 sculpted birds;
   - new structures.
2. **Study the reference frames** in `C:\Users\AlexNortham\Documents\game\out\reference\<video id>\` (read-only, never
   commit them), area by area:
   - moment-to-moment gunplay and hit feedback, movement and traversal, melee, the camera;
   - laning, last hits and denies, the economy and its pacing, shop flow, items;
   - objectives and the jungle, the map's structure and sightlines, bases and sieges;
   - match length and the comeback shape;
   - the HUD and UI flow, audio cues, VFX readability;
   - lighting and mood, environment density, character readability and finish.
3. **Mark every G01–G30 gap** as done, partial or open, with evidence (an image path or a test).
4. **Find new gaps** the first audit missed.
5. **Rank the top 20 gaps** by how much closing each one makes PERCH play, feel and look like the reference, within the
   boundary. For each gap give:
   - the owner area;
   - the concrete change;
   - a measurable acceptance test;
   - size (S, M or L);
   - whether it's gameplay, functionality or aesthetics.
6. **Group them into work packages** that separate agents can do in parallel without touching the same files, and
   suggest a model per package (Opus for core systems and art, Sonnet for UI, audio and data).

**Budget:** you're the only agent on the machine apart from a background release check, so keep your own load light: a
few targeted scenes, not the whole test suite. Don't change source code in this round.

**Done means:**
- the audit committed on your branch;
- a STATUS entry;
- a reply in at most 250 words with the top 10 gaps and the proposed packages.
