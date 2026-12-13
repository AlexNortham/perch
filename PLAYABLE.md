# What you can do in PERCH, stage by stage

Each stage below is written when its milestone gate passes, after the Executive Producer has launched that build and
checked it. The newest stage is at the top.

**How to launch (every stage):** in this folder, run `npm install` once, then `npm start`. It builds the game, serves it
at <http://localhost:4173> and opens your browser on the main menu. Stop it with Ctrl+C in the terminal.

---

## Stage 4 (M3 — Release 4, the gameplay update) · reached 14/12/2026

**How to get in:** run `npm start` as before. **Play** is still the full 6v6 with eleven bots. This release brings the
match's rules, movement and pacing closer to the reference, and everything from Hotfixes 3.1 to 3.7 is in it.

**Getting to the lanes.**
- Every lane's Updraft now runs to a hub over your Roost's spawn platform. Face the lane you want and **hold Jump** to
  latch its cable, at the 0:00 start or after a respawn. The bots do the same.
- In the lane phase the cable split is **locked**: fledglings claim no stretch of a lane's cable until a tower in that
  lane falls, on either side. After that, claiming works as in Release 3.

**Movement.** Built from the reference's own numbers:
- momentum carries out of a dash, and bleeds off on the ground only above running speed;
- the reference's dash techniques: dash cancel, short hop, instant air dash and gun stop;
- ledge boosts: edge boost, corner boost and mantle boost;
- slides follow the reference's rules (Hotfix 3.2), and every technique has its own effect.

**Fledglings.**
- Waves have the reference's make-up and timing: two **Slingers**, a **Scrapper** and a **Mender**, which drops a
  **Salve** for the flock that kills it.
- Fledglings grow over the match: more spirit resist from 25:00, Menders hit harder each minute, and they do up to 25%
  more damage to structures between 10:00 and 30:00. Their bounty grows with the clock.
- Destroying an enemy **Shrine** rallies your fledglings: +60% damage and +40% health.
- Both flocks' fledglings always show on the minimap and the full map.

**Investment bonuses.** Seeds you put into each item category (Talon, Plumage, Song) earn a growing bonus at 11
thresholds, from 800 to 28,800 Seeds, as in the reference: weapon damage up to +115% (with a jump at 4,800), spirit power
up to +100, and health up to +66%. The shop shows a bar for each category with a tick at every threshold, your current
bonus and the next one, and a message when you cross one. Selling an item takes its share back.

**Structures and pacing.**
- Hawks and Herons can only be hurt from within their own range (22 m and 30 m), as in the reference.
- Tower icons on both maps show each tower's health, and a destroyed tower is unmistakable.
- Structure health is raised: a match now runs about 37 minutes (29 to 46 over 20 test matches), the first Hawk falls at
  about 10:30 and the first Heron at about 21:00.

**Seeing the match.**
- Vision follows the reference: you see as far as your line of sight reaches in the world, and 65 m round each ally on
  the minimap.
- Guns are held beside the bird, so shots leave from the gun, not your chest.
- Every ability has its own effect, and delayed blows land in time with the cast.

**Fixes.** 22 floors that were drawn without anything to stand on now hold you: paving over the Hollow, the hollow-tree
crowns, the market-hall galleries, the pine-wood nest rings and the warehouse shelves. A collision check now fails the
build if any drawn floor has nothing under it.

---

## Stage 4 (M3 — Release 3, the zipline update) · reached 13/12/2026

**Hotfix 3.1:** firing no longer judders the camera. Each shot used to push, lift and sway the view and punch the field
of view for a frame; now the view stays steady while you fire, as in the reference, and the gun model, tracers and
crosshair carry the recoil.

**Hotfix 3.2:** slides no longer run on and on or snowball into ever more speed. A slide now slows like the
reference's (a share of its speed each second, so a fast entry still carries but fades), landing adds no speed, and a
dash carries only about half its speed into a slide.

**Hotfix 3.3:** area attacks can no longer juggle you. While a knockback, knock-up or pull is moving you, no new one
can take hold, and for 1 s after it ends you can't be displaced again, so you always get a moment to act.

**Hotfix 3.4:** the camera follows the mouse. A filter meant to stop the camera snapping was also throwing away real
fast flicks; it is gone, and the game now reads the mouse raw (no Windows pointer acceleration), which avoids the
browser glitch that caused the snap. After a respawn the view is yours at once instead of drifting for half a second,
and the stalls on your first dash and your first mantle are gone.

**Hotfix 3.5:** a rare crash is fixed. A line-of-sight check grazing a ramp into the Roc's pit could crash the physics
engine and freeze the match.

**Hotfix 3.6:** fledglings and creatures no longer get stuck. Fledglings knocked off a cable fall instead of hanging in
the air, Scrappers no longer walk into the river bed, stall under raised targets or jitter along a bridge edge, and idle
creatures stop moving.

**Hotfix 3.7:** the Old Mill Bridge over the Roc's pit spans the whole lane, rail to rail, so everything that looks like
floor is floor. The pit is now entered only by two narrow ramps, east and west; low walls close the rest of the rim, and
you can still vault them.

**How to get in:** run `npm start` as before. **Play** is still the full 6v6 with eleven bots. This release is about
the Updraft cables: who owns them now decides how fast each flock can push. The wiki now describes this release:
the Updraft ownership rules, the map key and the health bars each have a page section.

**Claiming the Updrafts.**
- Each lane cable is split into short **4 m stretches**. Fledglings walking under a stretch claim it for their flock.
  The 12 m at each end, by each base, can never be claimed.
- **New fledgling waves ride their own stretches** (18 m/s on Riverbank, 21 m/s on the outer lanes), drop off 6 m short
  of the front and walk the rest. Damage, a stun or a root knocks a rider off early. A flock that holds a lane gets its
  waves to the front sooner, which is how map control turns into pressure.
- **You can only ride as far as your flock owns.** The bots know this.
- **Both maps colour every stretch by its owner** (amber Dawn, violet Dusk), with a white bar where ownership changes.

**Reading the game.**
- **Health bars over units:** flock-coloured bars over fledglings, neutral ones over Thicket creatures and a larger one
  over the Roc, and bars with a shield segment, level badge and name over other birds. Only what your flock can see,
  never your own bird, fading with distance.
- **The map shows camps by tier** (green circle, one pip; amber diamond, two; red square, three; hollow with a timer
  ring while waiting), and pickups have their own icons: Berry bush, Feather rune, keepsake, Egg and Ember. The Home
  Roost, Magpie stalls, the Magpie Den and Updraft stations are on the map, and the full map (**M**) has a key.
- **Thicket camp yards are clear,** so Weasels and Badgers are no longer hidden under brambles and logs.
- **Scoreboard, wallet and shop:** a fuller scoreboard, a Seeds wallet, a grey screen while dead, a stat sheet, queue
  and build browser in the shop, and a short hold on the victory moment before the end screen.

**Feel.**
- **Guns:** tracers, muzzle flashes and recoil per gun class, with clearer hit and beak-shot effects, and weightier gun
  and hit sounds.
- **Abilities:** every ability has its own cast and impact effect; eight birds (Shrike, Albatross, Kingfisher,
  Lyrebird, Owl, Pelican, Secretarybird and Starling) have fully bespoke effects so far.
- **Movement** has effects and sounds for dashes, slides, jumps, landings and mantles.
- **Voice:** an announcer and short barks for every bird.
- **Animation:** birds lean into runs, kick on each shot and snap on hits; the Patron has a second phase.
- **The Roc** has ember wings, a glowing breast and a flame crown; Pinewood is fully dressed.

**Pacing.** In 20 seeded bot matches all 20 were decided by the Patron, 10 each way, in **25 to 38 minutes, median
about 31** (Release 2: about 35). Faster pushes along owned cables shorten matches; this will be tuned next.

**Stability.** Two full release checks passed on a quiet machine, and memory use levels off instead of climbing all
match.

---

## Stage 4 (M3 — Release 2, closer to the reference) · reached 13/12/2026

**Hotfix 2.1:** Play now has its jungle camps, the Roc and its Embers, Feather runes, the Golden Egg, Nests and the
other objectives. An old setting had switched them all off in Play, although bot-only test matches had them.

**Hotfix 2.2:** the camera no longer snaps to another direction. Some browsers report one huge fake mouse movement when
the pointer is captured again (after the upgrade hold, or when the window regains focus); the game now ignores it,
while fast real flicks still pass through.

**How to get in:** run `npm start` as before. **Play** is still the full 6v6 with eleven bots. This release is about
matching the reference game more closely in pacing, look and feel. The wiki (`wiki/index.html`) is regenerated.

**The start of a match.**
- **A 30-second pre-match in your Roost.** The clock starts at -0:30 with a countdown. Nobody can move, but you can
  shop: press **B**. The purse is now **800 Seeds**, enough for one first-tier item. The bots shop too.
- **At 0:00 everyone launches by zipline** to the front of their own lane and rides the cable to the station by their
  own Sentinel Hawk. A bird you leave alone ends up alive behind its own Hawk, in its own half, by about 1:00.
- A bird that dies can **shop while dead**.

**Pacing.** Income is about four times what it was, and levels, items and fights keep up.
- In 20 seeded bot matches the median bird has about 7,000 Seeds of net worth and is level 11 at 10:00, about 13,000
  and level 17 at 16:00, and about 33,500 and level 32 at 30:00. The reference game's numbers were 8,000 and 13, 15,000
  and 19, and 33,000 and 32.
- Respawn time grows with the match, from about 5 s to a cap of **75 s**.
- Matches ran **about 26 to 55 minutes, median about 35**, and all 20 were decided by the Patron. The old 25:00 lift on
  the Brood Ward, fledglings and damage is gone; towers and Patrons now have more health and the economy does the work.
- A flock now takes the Roc together once it has an edge, or contests it when enemies are down in the Hollow.

**The map.**
- **Taller lane fronts:** buildings beside the lanes are about 10 to 12 m high on all three lanes, with roofs you can
  drop from onto the street.
- The ground between the side lanes, the centre strip and the cutting are paved, not lawn.
- Lanes and bridges are dressed with bunting, hanging feeders, lanterns, baskets and birds.

**The look.**
- **Blue hour:** the light is now deep dusk, with warm lanterns and lit windows, so birds and effects stand out.
- **All 24 birds are on the sculpted models.** Fledglings, creatures, the Roc, Phoenix Embers, Nests, Bell Feeders and
  pickups now have their own models, not plain shapes.
- Gun tracers are a thin flying core with a dim trail. Ability areas are a flat footprint with a thin friend-or-foe rim.
  Hit flashes are small.

**The screen.**
- **A tabbed shop:** **Recommended** (the bird's starting build) beside Talon, Plumage and Song, with item icons and a
  grid of your items with stat badges. Abilities and items have pictograms.
- Net worth on the top bar now includes your starting purse.
- The minimap shows building outlines and camp timers.
- A **buff ledger** lists your active boosts, **markers at the screen edge** point to allies off screen, and the edge of
  the screen **pulses** when you are hit.
- A **death recap** shows what hurt you in the last 10 seconds, biggest first.
- Damage numbers merge over 0.3 s, size by amount, and at most 8 show at once.
- A **loading card** names your bird after you pick it, and loading no longer freezes the page.
- For testing, `?t=N` in the address starts a match at match-clock second N, with the pre-match run on top.

**What to try.** Buy in the pre-match, ride out, and check the Hawk stop. Note your level at 10:00. Open the Recommended
tab, die and read the recap, and take the Roc after 20:00.

**Known limits.**
- **The Roc and Pinewood score 2.5 out of 4 on the art checks.** The Roc, Phoenix Embers, Nests, Feeders, pickups and
  the Badger and cub are all at 2.5. Pinewood's fronts have little bunting or street life.
- **Dawn won 14 of the last 20 seeded matches and Dusk 6.** That could be chance (p about 0.12) and is being watched.
- **Bot builds still use the designer's starter scores**, and bots play at one difficulty.
- In a 30-minute soak the page's memory grew about 0.65 MB a minute. It is not a problem yet, but is being watched.

---

## Stage 4 (M3 — Full 6v6) · Release 1, functionality · reached 21/11/2026

**How to get in:** run `npm start` as before. The menu has **Play**, **Practice Hub** and **Options**. **Play** is now
the full match: you, five allies and six enemies, every other bird a bot. The wiki (`wiki/index.html`) is rewritten for
this stage and lists every bird, item, objective and building.

**This is the first of two Stage 4 releases.** It is the whole game working; the visual upgrade comes in the second.
See "Known limits" below before you judge how it looks.

**Update 1.1 (21/11/2026):** Swap bird in the Practice Hub now shows the new bird's model; before, you kept the old
bird's look.

**Play: a 6v6 match.**
- Pick any of the **24 birds**. You start in the Dawn base with a **600-Seed** purse, enough to shop straight away at
  the Home Roost.
- The other eleven birds are **bots**. They lane with the fledglings, retreat and heal, shop for builds that fit their
  bird, farm Thickets, take the Egg, runes, Embers and the Roc, and group up to siege towers and then your Patron.
  They only react to what their flock can see.
- Matches now **end**: 20 seeded bot-only test matches all finished with a winner, between about 35 and 55 minutes.
  Concede is still in the pause menu from 15:00.

- **Buildings you can enter** (54 of the 110 buildings: terrace houses, taverns, granaries, warehouses, bell towers,
  mills, hides and more; the rest are not enterable). Each one has at least two ways in on the ground. Many have
  **stairs, upper floors, ladders and flat roofs**, reached from inside or by Chimney, Vine and ledge. Bots path
  through them too.
- **The Cellar Run:** a tunnel under the Riverbank lane in each half, reached from the Tavern cellars and lane stairs. Halfway along
  is a **Magpie Den**, a shop **both flocks** can use.
- **The jungle:** the blocks and woods between the lanes, with **24 Thicket camps** in three tiers: Beetles, then
  Weasels, Rats and Toads, then Badgers. Camps sleep until you come within 30 m, and are worth more Seeds as the match
  goes on.
- **100 breakable Nests** in streets, rooms, cellars and the Hollow. Twig Nests break to anything and may drop a Seed
  sprig or a crumb that boosts you for 60 s; **Woven Nests** are solid and need a heavy melee hit; Keepsake Nests give
  small permanent boosts.
- **Feather runes:** from 5:00, every 5:00, a rune appears on each rune bridge (Swift, Fierce, Sage or Stout). A heavy
  melee hit claims one for 150 s; it gets stronger later in the match.
- **The Golden Egg:** from 10:00, then every 5:00, an Egg is lowered onto one of two perches. **Hit it with melee to
  pick it up**, then carry it to the other perch, the Hatching Stone. The carrier can't shoot or cast and is revealed;
  delivery is automatic and hatches into Seed pods for the flock.
- **The Roc and its Embers:** at 20:00 the Roc wakes in the Hollow under the Old Mill Bridge. Only a bird down in the
  Hollow can hurt it, and it hits back hard. When it falls, three **Phoenix Embers** drop: a heavy melee hit claims
  one for a full heal, Seeds and a Rekindle charge (a revive) for that flock.
- **Bell Feeders** (from 8:00), **Berry bushes** that heal, **Hides** that hide you and speed stamina recovery,
  **Lookouts** that widen your sight, and **Bough Springs** that launch you.

**Controls that changed.**
- **Hold Left Alt to upgrade abilities.** Aiming pauses and a cursor appears; click an ability icon or press 1 to 4;
  hover for the next tier. Let go and you aim again at once. There is no separate panel.
- **No Interact key.** To ride an **Updraft**, hold **Jump** near the cable. The Egg is picked up by melee; runes,
  Embers and Woven Nests take a heavy melee hit.
- **The scoreboard is always on**, as the top bar: timer and Seeds in the middle, six birds a side with health bars,
  Seeds and respawn timers. There is no Tab scoreboard.
- **Practice Hub: Swap bird.** Use the pause menu or the on-screen button to pick another bird without leaving; you
  respawn as it with a fresh 32 AP.

**The 64 items.** The Magpie's Hoard stocks 64 items in three families (Talon 21, Plumage 21, Song 22) across four
tiers, 15 of them with actives.

**What to try.**
1. **Play** as any bird, check the top bar, and spend your 600 Seeds. Does the bot lane look sensible?
2. Walk into a building, climb to the roof, and drop down into a cellar. Follow the Cellar Run to the Magpie Den.
3. Clear a Beetle Thicket early. Break Nests as you go.
4. At 5:00 claim a rune with a heavy melee hit (Q held). At 10:00 try the Egg.
5. Hold Alt, upgrade an ability, then let go and keep shooting.
6. Hold Jump under a lane cable to ride it. Use the **Practice Hub** and **Swap bird** to try the new birds.
7. If a match reaches 20:00, take a team into the Hollow for the Roc.

**Known limits.**
- **The visual upgrade is still to come.** Release 2 covers the rest of the art.
- **Only 8 of the 24 birds are on the new sculpted models** (Peacock, Swift, Cassowary, Shrike, Kingfisher, Owl, Pelican
  and Penguin). 12 are on older models, and **Frigatebird, Cockatoo, Swan and Kiwi use a default bird**.
- **Towers, Patrons, fledglings and creatures are still simple shapes.**
- **The map art is on its second of three passes.**
- **Matches run long**, up to about 55 minutes.
- **Bot builds use the designer's starter scores** until the Build Lab has converged, so bots of one bird may build
  alike.
- **Balance has not been tuned yet:** some birds will be too strong or too weak.

---

## Stage 3 (M2 — The loop) · reached 19/11/2026

**How to get in:** run `npm start`. The menu now has **Play**, **Practice Hub** and **Options**. The game also has its
own wiki: open `wiki/index.html` (double-click it) for every bird, ability, item and mechanic, with pictures.

**Play: a full match you can win.** Pick one of **12 birds** and you start in the gold Dawn base on Old Mossmarket.
There are no enemy birds yet (bots arrive in Stage 4), but the whole Dusk base fights back.
- Push a lane with your fledglings and take down the Dusk **Sentinel Hawks**, then the **Stilt Herons** (watch for the
  stomp and the beam), the paired **Nest Wardens** and the **Roost Shrines**. Hawks switch to you if you hurt an
  allied bird near them.
- **Brood Ward:** towers take far less damage unless your fledglings are with you, so siege with your wave.
- Bring down the **Great Owl**, Dusk's Patron, in two phases: in phase 2 it gets new attacks and a weak point to hit.
  That ends the match on a **Victory** screen with stats.
- From 15:00 you can **Concede** in the pause menu, which goes to the **Defeat** screen.
- Your own base heals you (the Home Roost), and you respawn there if you die.

**The loop.**
- Earn **Seeds** from last hits, seed pods (shoot them to secure, or deny your own), towers and over time.
- Seeds raise your **level**; each level adds stats and **ability points**. Your ultimate unlocks at level 6.
- Spend ability points in the **Ability Upgrades** panel: tap **Left Alt**. The mouse is freed; hover a skill to see
  what its next tier does, then click to buy it.
- Shop at the **Magpie's Hoard** (press **B** in a shop zone): 16 items across Talon, Plumage and Song, with
  component upgrades and actives on Z / X / N / V. Selling refunds Seeds. Destroying objectives unlocks extra
  **flex slots** for your whole flock.

**The HUD.** Flock scores and the match timer; both Patrons' health and phase; tower health; a north-up minimap
(**M** for the big map); pings (middle mouse); the scoreboard (**Tab**); a kill feed; damage numbers; level, AP and
Seeds; item slots.

**Sound.** Every gun and hit, beak shots, pods, a call for each bird, tower and Patron alarms, and music that shifts
with the fight. The volume sliders in Options work.

**Movement and melee, deeper:** an air jump and an air dash, wall jumps, a crouch down-dash, a timed dash-jump (the
HUD shows the window), and sprint. **Q**: tap for a light swing, hold for a charged lunge. **F** parries. Melee and
parry can be bound to the side mouse buttons in Options.

**Ctrl to crouch while running (Chrome and Edge):** the game goes fullscreen with a keyboard lock when you click in,
so Ctrl works as crouch even while you hold W. Please check it yourself:
1. Play any bird; the game goes fullscreen.
2. In Options, set Crouch to **Left Ctrl** if it isn't already.
3. Hold **W** and press **Ctrl**: the bird slides and the tab stays open.
4. One **Esc** pauses; holding **Esc** leaves fullscreen.

In Firefox the keyboard lock doesn't exist, so crouch stays on **C** there.

**Practice Hub** (main menu): pick a bird, then shoot the **Enemy dummy** and heal the **Ally dummy**; both reset so
you can repeat. You get 32 ability points to try every upgrade.

**The 12 birds:**
- Gun carry: Pelican, Hornbill
- Tank / initiator: Albatross, Penguin
- Support: Lyrebird, Flamingo
- Area control: Shrike, Puffin
- Spirit burst: Starling
- Assassin: Kingfisher
- Long-range poke: Owl
- Mobility skirmisher: Secretarybird

Every bird now holds its gun properly in every animation. Each one's full kit is on its wiki page.

**Not in yet:**
- **Enemy birds** (bots): Stage 4.
- **The rest of the game:** the other 12 birds, the remaining 48 of 64 items, the Golden Egg, the Roc, jungle
  Thicket camps, Feather runes and breakable Nests all arrive in Stage 4, along with a far more detailed map with
  enterable buildings and a recommended build for every bird.
- **Balance, juice** (hitstop, shake) **and performance tuning**: Stage 5.
- **Known rough edges:**
  - Some art polish is still to come: Shrike's gun reads as a pole, the Albatross's gun blends into its wings, the
    Owl holds its rifle high, and the Albatross's tail looks like a spike.
  - Every ability cast uses one generic pose in play.

**Next, Stage 4 (M3 — Full 6v6):** 1 + 11 bots with all 24 birds and 64 items, the Golden Egg, the Roc and Phoenix
Ember, the jungle, Nests and runes, enterable buildings with things to do inside, and learned recommended builds.

---

## Stage 2 (M1 — One bird in a lane) · reached 19/11/2026

**How to get in:** run `npm start`, click **Play**, and pick one of the four birds whose cards say **Pick** (the other 20
say "Coming soon"). You start a **practice match**: you alone on the Dawn flock in the gold base, on the full map, with
fledgling waves on all three lanes and all four of your abilities unlocked. To skip the menus, open
<http://localhost:4173/?scene=lane&hero=shrike> (or `albatross`, `kingfisher`, `lyrebird`).

**The birds:**

| Bird | Role | Gun | Abilities (1, 2, 3, ultimate 4) |
|---|---|---|---|
| Shrike | Area control | Barb Rifle | Thorn Larder, Briar Patch, Impaling Bolt, Butcher's Ring |
| Albatross | Tank / initiator | Gale Blunderbuss | Gale Shield, Wing Slam, Salt Hide, Tempest Dive |
| Kingfisher | Assassin | Dart Pistol | Plunge, Glint, Spear Bill, Riverstrike |
| Lyrebird | Support | Echo Lute | Mended Song, Echo Double, Discord, Grand Chorus |

**Controls** (all rebindable in **Options**):

| Action | Key |
|---|---|
| Lock the mouse / shoot | click / left mouse |
| Move / look | WASD / mouse |
| Jump (also leaves an Updraft or Vine) | Space |
| Dash (uses a stamina pip) | Left Shift |
| Crouch; slide if you crouch while moving | Left Ctrl |
| Abilities | 1 2 3 4 |
| Reload / melee (hold for a heavy) / parry | R / Q / F |
| Mount an Updraft at a station | E |
| Swap shoulder | G |
| Ping | middle mouse |
| Pause (Options and Quit are in the pause menu) | Esc |

**What you can do:**
- **Move like the full game:** run, dash, dash-jump, slide, mantle onto ledges, climb Chimneys and Vines, and ride the
  Updraft cables strung above each lane (mount at a station with E, jump to drop off).
- **Shoot:** each bird's own gun, with spread, falloff, reloads and reload-cancel. Hits on the head are **beak shots**:
  more damage and a gold hit marker.
- **Use all four abilities** from the first second (levels arrive in Stage 3, so the practice match unlocks everything).
- **Fight fledglings:** waves leave both bases every 30 seconds on all three lanes. Dawn and Dusk fledglings march, meet
  and fight each other, and they fight you.
- **Seed pods:** when a fledgling dies, a seed pod pops up. Shoot an enemy fledgling's pod while it's ripe to
  **secure** its Seeds; shoot one of your own fledglings' pods to **deny** it to the other side. The HUD shows SECURED or
  DENIED, and your Seeds go up.
- **Options** (from the main menu or the pause menu): rebind any key (a key already in use swaps with it; Esc cancels;
  reset one or all), mouse sensitivity, field of view, graphics quality, volumes. **Settings survive closing the
  browser.**

**Not in yet:**
- **No enemy birds.** Bots arrive in Stage 4; until then the practice match is you against fledglings.
- **No towers or bases to attack.** Fledglings stop at the enemy base and wait; the Hawks, Herons, Wardens, Shrines and
  the Patron arrive in Stage 3.
- **Seeds don't buy anything yet:** levels, ability upgrades (Alt+1–4 needs ability points from levels) and the shop
  arrive in Stage 3.
- **No sound** (volumes are saved for when it arrives in Stage 3), no minimap, scoreboard or kill feed.
- **20 birds are still "coming soon"**; they arrive in batches of four through Stages 3 and 4.
- Rough edges: fledglings can clip through walls when they chase off the lane; Lyrebird's Echo Double upgrades (two
  decoys, the burst) are untested in play.

**Next, Stage 3 (M2 — The loop):** levels and ability points, the Magpie's Hoard shop, Sentinel Hawks, Stilt Herons,
Nest Wardens, Roost Shrines and the two-phase Patron, so a match can be won by hand; a full HUD with minimap, kill feed
and scoreboard; sound; and eight more birds.

---

## Stage 1 (M0 — Foundations) · reached 19/11/2026

**What you see:** the main menu, floating over the real map, "Old Mossmarket": a city built inside an old forest, lit
by a low sun with soft shadows, distance fog and a sky that warms toward the Dawn base and cools toward the Dusk base.

**What you can do:**
- Look at the whole map from above. With `npm start` running, open these in the browser:
  - <http://localhost:4173/?scene=blockout&cam=overview> — the map from behind the Dawn base.
  - <http://localhost:4173/?scene=blockout&cam=top> — straight down, like a minimap.
  - Add `&quality=low` or `&quality=high` to any address to compare the graphics presets.
- Pick out the layout: the Dawn base (gold) in front and the Dusk base (violet) at the far end; the three lanes,
  Hedgerow, Riverbank and Pinewood; the Updraft cables strung above each lane; Chimneys and Vines on the buildings;
  shops; and placeholder markers where the Sentinel Hawks, Stilt Herons, Nest Wardens and Roost Shrines will stand.

**Not in yet:**
- Nothing to play. **Play** leads to an unfinished match screen with the camera parked inside your base, and there is
  no hero to control. Birds, controls and the HUD arrive in Stage 2.
- Behind the scenes the systems exist but have nothing to drive them: movement with real physics (run, dash, slide,
  mantle, Updrafts, climbing), guns with beak shots and the full damage pipeline, melee and parry, status effects, and
  the ability framework. They are proven by about 300 automated tests and a deterministic headless simulation
  (`npm run sim -- --seed 1 --minutes 3 --bots 12`), not yet by anything you can steer.

**Next, Stage 2 (M1 — One bird in a lane):** pick Shrike, Albatross, Kingfisher or Lyrebird, drop into a lane, run,
dash, slide, mantle and ride Updrafts, shoot with beak shots, use four abilities, watch fledgling waves march and fight,
and secure or deny seed pods.
