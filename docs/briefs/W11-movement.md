# Movement feel · Physics & Movement engineer · tag PHYS

Read W5-common.md first, then GDD §3 (movement), `src/sim/data/movement.ts`, `src/sim/physics/controller.ts`, and the
movement rows of `docs/reference/feel-reference.md` and `docs/reference/gap-audit-2.md`.

**The user, 13/12/2026:** "the movement doesnt feel as good as deadlock… in general deadlock characters seem to feel
lighter and can move further". A new reference, mostly about movement, is https://youtu.be/FsN1rnj_VQ0. Use it with
the other five videos and the Twitch frames in `C:\Users\AlexNortham\Documents\game\out\reference\`.

## 1. Measure the reference

Capture frames the way the earlier audits did: open timestamped links in a browser window and capture inside it.
Never download the video file. Save the frames under `out/reference/FsN1rnj_VQ0/` (git-ignored, never committed).

Measure in body heights per second, and in metres using a hero height near 1.8 m, from one-second bursts:
- run speed and acceleration to full speed;
- the dash: distance, duration, cooldown and charges;
- dash-jump and slide-jump distance and height;
- slide: speed, how long it carries, and the downhill gain;
- jump height and hang time (gravity);
- double jump, wall jump and mantle;
- air control: how much a player can steer mid-air;
- stamina use and recovery;
- how momentum carries between moves, for example a dash into a jump into a slide.

Write a measured table in `docs/reference/movement-reference.md`, with frame references and an error estimate.

## 2. Compare and tune

Measure PERCH the same way, using the sandbox and the shots tool. Then tune the movement data and the controller so
PERCH feels lighter and travels further, as in the reference:
- lower effective gravity or a longer apex hang;
- more air control;
- longer dash and dash-jump carry;
- momentum kept between chained moves;
- a slide that carries;
- snappier acceleration.

Data first. Change the controller only where data can't express the feel. Copy no names or assets; this is mechanics
only (D-EP-002).

## 3. Keep everything else working

- **Determinism (D-ARCH-021).** The sim hash may change, but runs must stay deterministic.
- **The map's traversal and bots.** Jump gaps, ledges, Updraft dismounts and bot nav links were sized for the old
  movement. Check that every authored link still works, and fix the map or nav data with its owner's rules (act for
  the owner, D-EP-018) if the new movement breaks or trivialises something.
- **Hero kits that move the hero:** dashes, leaps and ability motion stay correct.
- `npm run release-matches`: 20/20 decided, no crashes.
- `npm run check -- --release`.

**Prove it:**
- a before and after table against the reference;
- tests for the key numbers;
- a short note on how a chain (dash, jump, slide) now carries;
- a STATUS entry and D-PHYS decisions;
- a reply in at most 150 words.
