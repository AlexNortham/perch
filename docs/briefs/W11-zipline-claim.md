# Zipline ownership and claiming · Systems engineer · tag SYS

Read W5-common.md first, then GDD §3.7 (Updrafts), §6 (lanes and stations), D-ARCH-036 (WP-B's zipline start) and
D-ART-015 (the ride hang pose).

**The user, 13/12/2026:** "introduce the idea of claiming the zipline. minions can claim the zipline of the other team by
walking under a zipline part claimed by the other team, and minions can travel down the zipline up to the point where
you dont own it any more. investigate fully how deadlocks ziplines work to understand more."

## 1. Research first

Read how the reference game's lane ziplines work, as a mechanics reference only (D-EP-033 allows deadlock.wiki for
mechanics). Start at https://deadlock.wiki and its zipline page, the lane and trooper pages, and the patch notes it
links. Check against the reference video frames in `C:\Users\AlexNortham\Documents\game\out\reference\` where cables
show team colour. Find out:
- how ownership is split along the cable;
- what claims it: troopers or minions walking under it, and anything else;
- how fast it changes;
- what happens to a rider who reaches the boundary or the enemy's part;
- boosts and cooldowns;
- how ownership shows to players (cable colour, minimap);
- how the match-start ride relates to ownership;
- any exceptions near bases or guardians.

Write a short mechanics summary in `docs/reference/zipline-reference.md`, with sources. Copy no names or art (D-EP-002).

## 2. Build it in PERCH

- **Ownership in segments** along each lane's Updraft cable, held in sim state and exposed in the view (an additive
  contract change; record a D-ARCH-style decision).
- **Claiming:** fledglings walking under a segment the other flock owns claim it for their flock, as in the reference.
  Use its rate and rules.
- **Riding:** heroes ride only through their own flock's part. At the boundary they're set down, or follow whatever
  the reference does. The match-start launch drops each hero at its own flock's boundary, or the reference's
  equivalent. Apply the user's "minions can travel down the zipline" line if the reference has units riding;
  otherwise note that it applies to heroes.
- **Show it:** the cable segments and pulley show flock colour (amber or violet), and the minimap shows ownership. The
  cable visuals are in `src/client/render/blockout.ts` and `environment/data/objectives.ts`, and the cable is drawn
  `RIDE.cableAbove` over the ride line.
- **Bots** use ownership when they choose to ride (`src/sim/ai/**`; Bot AI is working there too, so keep your change
  small and tell the EP).

## 3. Keep everything working

- Determinism (D-ARCH-021).
- The hold-Jump latch and the ride pose.
- The release matches: 20/20 decided.
- Tests: claiming by fledglings, the rider boundary, the start drop, and the view and render of ownership.
- One `npm run check -- --release`.

**Others in parallel:** movement (`controller.ts`, `movement.ts`), an urgent objectives fix, a collision audit, bots,
VFX, UI and animation. Stay out of their files except where this brief says.

**Reply** in at most 150 words.
