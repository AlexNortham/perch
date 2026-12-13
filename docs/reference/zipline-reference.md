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
  (D-ARCH-036); the middle between the Hawks is no one's until fledglings walk it. **Assumed**: the reference does not
  say where the line starts the match.
- **Claiming.** A fledgling on foot within 6 m of the cable's line on the ground claims the stretch over it for its
  flock at once. A stretch with both flocks' fledglings under it stays as it is. The 12 m at each flock's end of the
  cable is its base hold: the other flock can't claim it. Heroes don't claim.
- **Heroes ride** only their own flock's stretches: they can't latch elsewhere (and the HUD prompt doesn't show), and a
  ride ends where the flock's stretches end, setting the bird down as the start ride does. Their speed stays PERCH's
  11 m/s (boost 18, D-EP-039, movement's data); aligning it with the reference's is the movement owner's call.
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
  too" rule; the reference's knock-off and boost numbers (PERCH keeps its own, D-EP-039).

## Sources

- The reference wiki: Ziplines, Lanes, Troopers and Trooper/Update history pages (deadlock.wiki).
- Zipline patch history: deadlog.io/mechanic/ziplines (44 changes, May 2024 – May 2026).
- A zipline guide: guides-factory.com/guides/deadlock-zipline-guide.
- Reference frames: `out/reference/HP8-yBieQK8/burst-start.jpg`, `out/reference/HP8-yBieQK8/t1020.jpg` (the map),
  `out/reference/7zjBAwpUeBU/burst-zip.jpg`. The `twitch-2923707869` frames are 360p and too small to read the map.
