# Lane ziplines in the reference game · mechanics summary (W11, SYS)

A mechanics reference only (D-EP-002, D-EP-033): no names, art or wording carried into PERCH. Researched 12/12/2026
from the reference wiki and patch-note trackers (sources at the end) and the reference frames in `out/reference/`.
Anything marked **assumed** is not stated by a source and is PERCH's best reading.

## What the sources say

| Question | Finding | Source |
|---|---|---|
| How ownership is split | One cable per lane, base to base, overhead. How far a team can ride it "is determined by how far allied Troopers have pushed up" the lane, so each lane's cable is split into the part each team has pushed. Killing enemy troopers lets allied troopers advance, which "extends the Zipline available" to that team. | wiki Lanes page |
| Granularity | The cable is held in **nodes** ("zipline nodes"); patch notes add nodes to the outer lanes and move the "last active defending zipline node". | patch history (May 2024, Oct 2024, May 2025) |
| What claims it | Troopers pushing the lane. Nothing in the sources says heroes claim it. | wiki Lanes and Troopers pages; guides |
| Base exceptions | "Uncapturable zipline nodes near your base" (extended by 2 nodes, May 2024); a "minimum always captured zipline distance in your base" (reduced a little, Mar 2026); the zipline "can now be captured a little bit more forward towards the enemy base" (Mar 2026). | patch history |
| Guardian exceptions | "When Walker is contested, the last active defending zipline node is now behind the Walker instead of right on top of it" (May 2025). A lane whose base guardians fall gets a permanent speed bonus (+140 % today) on its cable for the attackers ("Express Line"); killing a pair of base guardians also sends a zipline-boosted trooper wave (Mar 2026). | patch history; wiki Ziplines page |
| Units riding | Yes. Troopers "enter lanes by riding Ziplines in a vessel, which can be shot down to force them to drop early"; shooting a trooper on the zipline also dismounts the troopers near it (Dec 2024). | wiki Troopers page and its update history |
| How fast it changes | Not stated. The line follows the troopers' push node by node: **assumed** a node changes hands as soon as the other team's troopers stand under it. | (assumed) |
| A rider at the boundary | Not stated in the sources. **Assumed**: the rider is dropped where its team's part ends, keeping its momentum as a manual drop does, and cannot latch on the other team's part. | (assumed) |
| Riding numbers | 18 m/s inner lane, 21 m/s outer lanes, whatever the hero's speed. Riding refreshes air dash and double jump. A down press drops the rider, keeping momentum for 2 s. | wiki Ziplines page |
| Boost and cooldowns | Boost: +80 % speed for 32 s, 360 s cooldown, unlocked 6 min in. Damage from an enemy hero or enemy objective blocks attaching for 3 s (trooper and neutral damage do not). An enemy hero's damage while attaching or in the first 3 s of a ride knocks the rider off (15 % max health, a 2.5 s stun on landing); after 3 s the rider can't be knocked off but takes extra damage. | wiki Ziplines page; patch history |
| How it shows | The cable is drawn in the lane's colour; each team's part shows how far the lane is pushed. "The Ziplines on the map will show how far a lane is pushed towards the enemy base" (the minimap). Custom UI colours include an "enemy zipline colour". In the frames the rider's own cable glows bright cyan (`HP8-yBieQK8/burst-start.jpg`, 0:16–0:18). | wiki Lanes page; guide; frames |
| Match start | Every hero starts riding its lane's cable out of the base, and that cable wears a halo in the base. Heroes are on foot in their own half by 0:20, before any contact (gap audit 2, V1 `burst-start`). | wiki Ziplines page; guide; gap-audit-2.md |

## What PERCH builds from it (D-SYS-018)

- **Stretches.** Each Updraft cable is owned in 4 m stretches (the user: small, and lots), held in
  `ObjectiveState.updrafts`. A stretch is Dawn's, Dusk's or no one's.
- **Start.** Each flock owns its end of the cable up to its Hawk's station, where the start ride already drops it
  (D-ARCH-036); the middle between the Hawks is no one's. The reference's map shows the same split through the lane
  phase (see the W12 section below), and it holds until a tower in the lane falls (D-SYS-023).
- **Claiming.** Once the lane phase ends on a cable (D-SYS-023), a fledgling on foot within 6 m of the cable's line on
  the ground claims the stretch over it for its flock at once. A stretch with both flocks' fledglings under it stays as
  it is. Each flock's Roost spur and the 12 m past its gate are its base hold: the other flock can't claim them. Heroes
  don't claim.
- **Heroes ride** only their own flock's stretches: they can't latch elsewhere (and the HUD prompt doesn't show), and a
  ride ends where the flock's stretches end, setting the bird down as the start ride does. They ride at the reference's
  zipline speed, whatever the hero (D-SYS-033, the user 15/12/2026: "match the reference zipline speed"): 18 m/s on
  Riverbank and 21 m/s on Hedgerow and Pinewood, the fledglings' speeds.
- **While riding** (D-SYS-029, D-SYS-032, the user: "nothing should be usable on the zipline, no items no melee"): from
  the latch on, no gun, no ability casts, no item actives and no light or heavy melee (or parry); no latch while casting.
  Reload and item passives go on. The HUD dims the ability icons and the item actives. The reference allows shooting and
  casting as far as the sources show.
- **Knock-off** (D-SYS-030, D-SYS-033, the user): enemy hero damage at any point of a ride drops the rider straight down
  for 15% of max health (Song, cut only by Song resist) and a stun lasting until 2.5 s after landing, the reference's
  numbers, which status resist doesn't shorten. A ride boarded at a Roost hub, and the 0:00 start ride, are never knocked
  off. The reference only knocks off in the first 3 s, then makes the rider immune for about 54% more damage taken;
  `UPDRAFT.knockWindowS` (now `Infinity`) switches to its window.
- **Boost** (D-SYS-031, D-SYS-033, the reference's): Dash while riding, from the latch on, ×1.8 of the lane's ride speed
  (32.4 m/s on Riverbank, 37.8 m/s on the outer lanes) over a 1 s ramp, for 32 s on or off the cable, 360 s cooldown
  from the press, first ready at 6:00. Bots don't boost (D-AI-022, the user: "bots dont boost").
- **Fledglings ride.** A new fledgling boards the cable at its gate and rides its flock's stretches at the reference's
  zipline speed (18 m/s on Riverbank, 21 m/s on the outer lanes) to 6 m short of the front, then drops and marches.
  Damage, a stun or a root drops it early. It hangs from the cable by a strap while riding.
- **Shows.** The cable carries a sleeve coloured per stretch (amber, violet, or the rope's own colour for no one's),
  and each pulley a lamp in its stretch's colour. The minimap and the big map draw each flock's stretches bold down its
  lanes over a dark edge, with a white bar across the lane at each front. The reference's map shows the same with thin
  lines: own lanes in their colour, the enemy's pushed part in red (`HP8-yBieQK8/t1020.jpg`, 17:20).
- **Bots** ride only when their flock owns at least `RIDE.minM` of cable ahead of them toward their goal, and judge
  the wave's front from fledglings on foot.
- **Not built:** the Express Line and boosted trooper waves after base guardians fall; the "nearby troopers dismount
  too" rule; the reference's 3 s knock-off window and its extra damage after it.

## Spawn access and the lane-phase lock (W12, D-SYS-023)

The user's rules: every zipline is reachable from the spawn point with no walking, and ziplines can't be claimed in the
lane phase; they stay set until a tower in that lane is destroyed. Researched 13/12/2026.

| Question | Finding | Source |
|---|---|---|
| How the base reaches every lane | Each lane's line runs out from the base: on the map all lane lines start together at the spawn end of the base (17:20). Heroes start the match on their lane's zipline, and in the base the starting lane's zipline wears a halo. The wiki says nothing of launch pads, and nothing on respawn. **Assumed**: a respawned hero boards any lane's line at the base from where it stands, as the user says. | wiki Ziplines page; `HP8-yBieQK8/t1020.jpg` |
| What each team owns at the start | On the map at 1:40 and again at 6:28, each team's line runs from its base to its own first lane Guardian in every lane, and the stretch between the two Guardians is bare. It hasn't moved between the two frames, though waves met in the lane all that time. | `HP8-yBieQK8/t0100.jpg`, `t0390.jpg` (minimap) |
| What unlocks claiming | At 10:00 one lane's enemy Guardian is down, and the team's line now runs past where it stood, up to the enemy Walker. The other two lanes still show the 1:40 split. No source names the rule. **Assumed**, from the user's words: the first tower to fall in a lane, either team's, opens that lane. | `HP8-yBieQK8/t0600.jpg`; the user |
| What ownership does then | Not stated. The frames show the line moving with the push after the unlock, with no jump at the moment of the fall. **Assumed**: nothing changes at once; troopers claim from then on. | (assumed) |
| A ping or announcer line | None found for the unlock itself; the tower's fall is already announced. | (none) |

What PERCH builds:

- **Roost hub.** Every lane's cable runs on from its gate into the Roost and ends 16 m up, 2 m behind the spawn row
  against the back wall, clear over the Patron. On the spawn platform (within 10 m of the hub), holding Jump latches
  the faced lane's cable, the one whose way out is nearest the facing, within 90°. That covers every spawn point at
  0:00 and on respawn. The 0:00 start ride starts there too. Bots face their lane's way out and hold Jump.
- **Lane-phase lock.** `ObjectiveState.updraftsOpen` holds one flag per cable, all false at 0:00. While a flag is
  false, nothing claims on that cable. When a Hawk or Heron in that lane dies, either flock's, the flag turns true and
  the D-SYS-018 rules apply from then on.
- **Shows.** No lock display (the user): the maps' ownership colours show the fixed split through the lane phase.

## Sources

- The reference wiki: Ziplines, Lanes, Troopers and Trooper/Update history pages (deadlock.wiki).
- Zipline patch history: deadlog.io/mechanic/ziplines (44 changes, May 2024 – May 2026).
- A zipline guide: guides-factory.com/guides/deadlock-zipline-guide.
- Reference frames: `out/reference/HP8-yBieQK8/burst-start.jpg`, `out/reference/HP8-yBieQK8/t1020.jpg` (the map; also
  `t0100`, `t0390`, `t0600` for the lane-phase split),
  `out/reference/7zjBAwpUeBU/burst-zip.jpg`. The `twitch-2923707869` frames are 360p and too small to read the map.
