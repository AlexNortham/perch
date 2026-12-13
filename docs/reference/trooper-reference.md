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
  350 against 300). One Mender in every wave from the first, in place of a Scrapper, so the wave sizes and the GDD
  §7.1 pacing stay put. When it dies it drops a **Salve** that only the other flock can take, within 12 m (the
  reference's 18 m, at PERCH's scale), for 10 s (**assumed**: the reference gives the soul orb's duration, not a
  number). Taking it heals the taker's flock within 25 m (35 m at PERCH's scale): heroes get (14 % of missing health +
  150 + 2 a minute) ÷ the heroes there, over 4 s; fledglings get that × 1.3.
- **Range gate (D-SYS-020).** A hero's damage to a Hawk or a Heron (its shots, abilities and summons) counts only
  while the hero stands within that tower's own attack range (22 m and 30 m), as the reference's guardian takes no
  damage from a player outside its range. Fledgling damage isn't gated, as in the reference, whose troopers always
  close in. The crosshair says OUT OF RANGE while it is on a Hawk or Heron the bird is too far from.
- **Not carried over:** the "no enemy within 24 m" immunity (fledglings always attack from inside it in PERCH),
  the Shrine platform rule (PERCH's Shrines stand on open ground with no platform), the shrine buff, rift troopers,
  the 25 s and 20 s late wave intervals, and the medic's extra damage against fledglings. Queued for the EP if wanted.

## Sources

- deadlock.wiki: Troopers (https://deadlock.wiki/Troopers), Lane Guardian (https://deadlock.wiki/Lane_Guardian),
  Walker (https://deadlock.wiki/Walker), Base Guardian (https://deadlock.wiki/Base_Guardian), Shrines
  (https://deadlock.wiki/Shrines), Objectives (https://deadlock.wiki/Objectives).
- Medic pack changes: https://www.pcgamesn.com/deadlock/update-medic-pack-healing,
  https://widgets.sportskeeda.com/esports/deadlock-patch-notes-november-28-2025-medic-pack-changes-walker-buffs,
  https://liquipedia.net/deadlock/Gameplay_Update_2026-05-22.
- Walker attack distance, Aug 2024: https://www.shacknews.com/article/141236/deadlock-patch-notes-2024-08-29.
