# Ability VFX specs (WP-I)

Every one of the 96 abilities gets its own read. This is the API the three batch artists write against. Owner:
Rendering & VFX (WP-I). Code: `src/client/vfx/abilities.ts` (types and resolution), `src/client/vfx/data/emitters.ts`
(shared emitters), `src/client/vfx/signatures.ts` (defaults and lookup), `src/client/vfx/data/abilities/batch1..3.ts`
(the specs).

## Who writes what

| File | Birds |
|---|---|
| `data/abilities/batch1.ts` | Shrike, Albatross, Kingfisher, Lyrebird, Owl, Pelican, Secretarybird, Starling |
| `data/abilities/batch2.ts` | Hornbill, Flamingo, Penguin, Puffin, Peacock, Vulture, Swift, Hummingbird |
| `data/abilities/batch3.ts` | Cassowary, Toucan, Woodpecker, Nightjar, Frigatebird, Cockatoo, Swan, Kiwi |

Edit only your batch file. If you need a new emitter, add it to `data/emitters.ts` in its own commit and say so in
STATUS. Shared emitters are append-only: never change an existing one's numbers.

## How a spec plays

An ability without a spec still reads: `signatures.ts` derives a default from its data (form from its effects, the
bird's kit element and motif, a slot scale, a shockwave on the ultimate). A spec replaces each stage it defines.

| Spec field | When | Where |
|---|---|---|
| `cast` | `ability` event, stage `start` (wind-up; instant casts play it with `release`) | sites below |
| `release` | stage `land` (the effects apply) | sites below |
| `end` | stage `end` or `interrupted` (a channel finishes) | sites below |
| `impact` | each `projectile.impact` of this ability's projectiles | `point` = the hit, `aim` axis = the surface normal |
| `beam` | on `release`, caster's chest to the target's chest (`{ width, life?, ink? }`) | |
| `projectile` | every frame, for each of its projectiles: a model facing the flight | replaces the default orb |
| `summon` | every frame, for each summon of its kind (trap, wall, turret): a model facing the summon's yaw | walls keep their rimmed pane; others get a thin friend-or-foe ring |
| `area` | every `AREA_EMIT_EVERY` (0.25 s), at a random point inside each of its areas (on the ring of a ring area), up to 15 m radius | over the friend-or-foe footprint, which stays |
| `palette` | overrides the kit's `core`, `glow` and `accent` colours | |

Sites (`at`): `caster` (chest), `feet`, `point` (the event's point: the target's feet, the ground point, the caster's
feet for self casts, the aim point for direction casts), `target` (the point at chest height). Axes: `up`, `down`,
`aim` (caster's chest toward the point; the facing for self casts), `back` (the opposite of aim).

## Emits

```ts
{ fx: 'shockwave', at: 'point', axis: 'up', ink: 'glow', size: 1.2, count: 3, life: 0.8, reach: true }
```

`fx` names a shared emitter: `flash`, `bloom`, `ring`, `shockwave`, `implode`, `streaks`, `trail`, `fan`, `pillar`,
`shell`, `vortex`, `motes`, `sparks`, `shards`, `feathers`, `puff`, `rise`. `ink` is a palette role (`core`, `glow`,
`accent`) or a hex; without it each part keeps its own role. `size` scales sizes, lengths, speeds and scatter; `life`
scales lifetimes; `count` replaces the part count; `reach` also scales the end size by the ability's area or self
range (clamped 0.6–1.6 × at 6 m).

## Models

A model is a list of pieces in the entity's own frame: x right, y up, z forward (a projectile's travel, a summon's
facing). Shapes are the effect layers' unit shapes, so a model adds no draw calls and loads nothing:

| Shape | Unit |
|---|---|
| `sphere` | radius 1 |
| `box` | 1 m cube |
| `cone` | apex at the origin, base radius 1 at z = 1 (`flip: true` points it back) |
| `ring`, `band` | radius 1, flat about y (`face: 'forward'` stands it up facing z) |
| `cylinder` | radius 1, height 1 along y |

```ts
projectile: { pieces: [
  { shape: 'cone', size: [0.08, 0.08, 0.5], at: [0, 0, 0.25], flip: true, ink: 'core', gain: 1.6 },
  { shape: 'ring', size: [0.18, 0.18, 0.18], face: 'forward', spin: 12, pulse: 0.2 },
], trail: true }
```

`gain` is brightness (additive: above 1 it blooms), `spin` turns the piece about the model's z in rad/s (an offset
piece orbits, so a few spun pieces make a swarm), `pulse` swells it at
`MODEL_PULSE_HZ`. Enemy projectiles with a model also get a faint red shell, so friend or foe still reads.

## Rules

- PERCH's own art (D-EP-002): match what the ability does and the bird it belongs to; never copy a reference effect.
- Readability (style guide §10.7, G16, G17): no slabs or wide shafts, no fill over a street; areas keep their
  friend-or-foe footprint and rim; flashes under 0.2 s; keep the big pieces of a cast under about 4 m unless it is an
  ultimate.
- Budget: the transient ring holds 1,024 records and drops the oldest. A cast should spawn at most about 60 records,
  an area emit about 6, an impact about 25.
- Tests (`signatures.test.ts`, `abilities.test.ts`): every spec id is a real ability in one batch only; every ability
  maps to its own recipe; something at least 1 m (4 m for an ultimate) shows within 0.3 s of every cast.
- Check your batch in the practice range with `?vfxslow=0.15` (dev builds: effects age at that fraction of real time),
  e.g. `scene=practice&hero=shrike&vfxslow=0.15`, then once at full speed.
