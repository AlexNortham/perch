# Lane troopers and objective damage range in the reference game · mechanics summary (W12, SYS)

A mechanics reference only (D-EP-002, D-EP-033): no names, art or wording carried into PERCH. Researched 13/12/2026
from the reference wiki and patch-note coverage (sources at the end). Anything marked **assumed** is not stated by a
source and is PERCH's best reading.

## Trooper types

| Question | Finding | Source |
|---|---|---|
| Types | Three in every wave: **ranged** (a gun, switches to melee when an enemy is close), **melee** (a 3 m hit) and **medic** (a banner carrier). Later variants: the shrine buff makes every allied trooper stronger after an enemy shrine falls (+60 % damage, +40 % health, 15 % less bounty); rift troopers (big, no souls) belong to a mode PERCH doesn't have. | wiki Troopers page |
| Stats | Health 300 / 400 / 350 (ranged / melee / medic). Damage 25 a hit ranged and medic (30.8 DPS), 80 a hit melee. Range 25 m / 3 m / 36 m. Move 6.3 / 8.1 / 6.3 m/s. Bounty 100 + 2 a minute, one soul orb each. The medic's damage rises 3 % a minute and it hits troopers harder (45 DPS). | wiki Troopers page |
| Wave make-up | "3 ranged and 1 medic" at first; from 5:00 "2 ranged, 1 melee and 1 medic". Four a wave throughout. | wiki Troopers page |
| Timing | A wave every 30 s to 20:00, every 25 s to 35:00, every 20 s after. +50 % health for all troopers at 35:00. | wiki Troopers page |
| How the medic heals | Since Nov 2025 it no longer heals over time. When it dies it drops a **medic pack** that only the **other** team can collect (the soul orb's 18 m pickup range, growing to 30 m by 18:00). Collecting it heals the collector's allied heroes and troopers within 35 m: each hero gets (14 % of its missing health + 150 + 2 a minute) ÷ the number of heroes nearby; troopers get the same × 1.3. The heal is given over 4 s. | wiki Troopers page; patch coverage Nov 2025 to May 2026 |
| Before Nov 2025 | Medics gave a pulsing heal to allies near them. Not current. | patch coverage Nov 21 2025 |

## Damage range on objectives

| Objective | Rule | Source |
|---|---|---|
| Lane guardian (PERCH: Hawk) | "Will not take any damage from the player if the player is outside the Guardian's range"; with no enemy trooper or player within 24 m it can't be damaged at all. No backdoor protection. | wiki Lane Guardian page |
| Walker (PERCH: Heron) | "Immune to all damage when no enemies are within 22m"; the larger ground circle marks its range "to take damage and to use their fireballs". Earlier patches set the distance a player must be within to attack it (30 m, then 32 m, Aug 2024). | wiki Walker page; patch coverage Aug 2024 |
| How it shows | Ground circles round the walker, replaced by a "dynamic walker attack and stomp range indicator that appears as you get close". | wiki Walker page |
| Base guardians (PERCH: Wardens) | No range rule; fewer resists the more enemy heroes are near. | wiki Base Guardian page |
| Shrines | Can't be damaged from outside their platform, from any source; invulnerable until a pair of base guardians falls. | wiki Shrines page |
| Patron | No range rule. | wiki Shrines page |

## What PERCH builds from it

- **Menders (D-SYS-019).** A third fledgling type, PERCH's own: a chick with a leaf crest and a salve satchel. It
  fights like a Slinger (same shot and range) with a little more health (230 against 200: the reference's medic has
  350 against 300). One Mender in every wave. When it dies it drops a **Salve** that only the other flock can take, within 12 m (the
  reference's 18 m, at PERCH's scale), for 10 s (**assumed**: the reference gives the soul orb's duration, not a
  number). Taking it heals the taker's flock within 25 m (35 m at PERCH's scale): heroes get (14 % of missing health +
  150 + 2 a minute) ÷ the heroes there, over 4 s; fledglings get that × 1.3.
- **Range gate (D-SYS-020).** A hero's damage to a Hawk or a Heron (its shots, abilities and summons) counts only
  while the hero stands within that tower's own attack range (22 m and 30 m), as the reference's guardian takes no
  damage from a player outside its range. Fledgling damage isn't gated, as in the reference, whose troopers always
  close in. The crosshair says OUT OF RANGE while it is on a Hawk or Heron the bird is too far from.
- **Waves (D-SYS-021, EP: match the reference).** The reference's make-up and timing: 3 Slingers and a Mender, from
  5:00 2 Slingers, a Scrapper and a Mender; a wave every 30 s, 25 s from 20:00, 20 s from 35:00; +50% health for
  fledglings spawned from 35:00. The Slinger is the ranged type and needed no new one. Every type is worth the same, as
  in the reference; the value grows faster and further (110 × min(4.75, 1 + 0.16 a minute)) so the smaller waves still
  earn what the old ones did at the D-DIR-017 marks (modelled; `tools/pacing.ts` to confirm).
- **Rallied fledglings (D-SYS-021).** The reference's super troopers: once an enemy Shrine is destroyed, allied
  troopers from that Shrine's lane get +60% damage and +40% health for the rest of the match and yield 15% less
  bounty. Each Shrine belongs to a side lane; the middle lane upgrades when either falls (wiki Troopers page; the
  Shrines page records the March 2026 patch making it "either" and notes a possible undocumented revert to "both").
  PERCH: the western Shrine rallies Hedgerow and Riverbank, the eastern Pinewood and Riverbank. The wiki doesn't say
  whether troopers already alive change; PERCH rallies new spawns only (**assumed**).
- **Not carried over:** the "no enemy within 24 m" immunity (fledglings always attack from inside it in PERCH),
  the Shrine platform rule (PERCH's Shrines stand on open ground with no platform), the medic's extra damage against
  fledglings and its 3% a minute damage ramp, the objective damage ramp (0% at 10:00 to 25% at 30:00; PERCH has its
  own 35:00 lever), late spirit resist, and **rift troopers**: capturing an Unstable Rift spawns at least 5 big
  troopers for the winner (up to 14 for a trailing team; +100% health and damage, rising 20% a rift; no souls). PERCH
  has no rift event (D-DIR-010 left the king-of-the-hill rift out), so there is nothing to hang them on.

## Sources

- deadlock.wiki: Troopers (https://deadlock.wiki/Troopers), Lane Guardian (https://deadlock.wiki/Lane_Guardian),
  Walker (https://deadlock.wiki/Walker), Base Guardian (https://deadlock.wiki/Base_Guardian), Shrines
  (https://deadlock.wiki/Shrines), Objectives (https://deadlock.wiki/Objectives).
- Medic pack changes: https://www.pcgamesn.com/deadlock/update-medic-pack-healing,
  https://widgets.sportskeeda.com/esports/deadlock-patch-notes-november-28-2025-medic-pack-changes-walker-buffs,
  https://liquipedia.net/deadlock/Gameplay_Update_2026-05-22.
- Walker attack distance, Aug 2024: https://www.shacknews.com/article/141236/deadlock-patch-notes-2024-08-29.

## Scaling over the match (D-SYS-025)
Strength depends on **both** time and, per lane, Shrines destroyed; not on Guardians or Walkers (deadlock.wiki Troopers and
Shrine pages). Shrines: "Once an enemy Shrine has been destroyed, allied Troopers from that Shrine's lane" become Super
Troopers (+60% damage, +40% health, 15% less bounty); already in PERCH as the rally (D-SYS-021). Time: spirit resist 20%
at 25:00 and 70% at 50:00, +50% health at 35:00, the medic's +3% damage a minute, objective damage 0% at 10:00 to +25%
at 30:00 (all team-wide). Not carried over: the 35% damage resistance near the enemy base.
