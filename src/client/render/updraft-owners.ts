/**
 * Updraft ownership on the cables (D-SYS-018): a sleeve over each stretch of cable in its flock's colour (amber,
 * violet) or the rope's own where no one owns it, and a lamp in each pulley in the colour of the stretch it stands on.
 * Fledglings riding out hang from the cable by a strap. Three instanced meshes for every cable and rider on the map,
 * so three draw calls however many stretches; the colours are rewritten only when the view's ownership changes.
 * Sleeves follow the drawn cable, RIDE.cableAbove over the ride line.
 */
import { Color, CylinderGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { ViewFlag } from '../../sim/core/contracts';
import type { MapData, ObjectiveState, PlayerTeam } from '../../sim/core/contracts';
import { arcLengthAt, makeLine, pointOnLine, segmentAt, segmentCount } from '../../sim/core/updrafts';
import { UPDRAFT_CLAIM } from '../../sim/data/world';
import type { Frame } from '../app/contracts';
import { interpolate } from '../app/loop';
import { ENV_COLOURS, TEAM_COLOURS } from '../app/palette';
import { RIDE } from './rigs/ride';

/** The sleeve is a little thicker than the cable it covers (STATION_ART.cable 0.05); the lamp sits in the pulley's hub. */
export const OWNER_ART = {
  sleeve: 0.08,
  sides: 6,
  lamp: 0.2,
  lampDetail: 8,
  /** The pulley's hub over the drawn cable (the environment's Updraft masts). */
  lampUp: 0.4,
  /** Sleeves at segment joins overlap by this much, so no rope shows between two stretches of one colour. */
  overlap: 0.02,
  /** A riding fledgling's strap: from this high on the chick up to the drawn cable, this share of the sleeve's width. */
  strapFrom: 0.7,
  strapWidth: 0.35,
  strapColour: 0x5a3a22,
  /** Straps drawn at most; a wave is up to 36 riders (6 tracks × 6), and waves rarely overlap on the cables. */
  riders: 96,
} as const;

/** The colour a stretch shows: its flock's, or the rope's where no one owns it. */
export const ownerColour = (owner: PlayerTeam | null): number => (owner ? TEAM_COLOURS[owner].primary : ENV_COLOURS.rope);

export interface UpdraftOwners {
  readonly root: Group;
  /** Recolour from the view's ownership (cheap when nothing changed) and hang this frame's riding fledglings. */
  update(frame: Frame): void;
  dispose(): void;
}

interface Cable {
  /** First sleeve instance, stretch count, and per station the instance and stretch it stands on. */
  readonly first: number;
  readonly n: number;
  readonly lamps: readonly { readonly index: number; readonly k: number }[];
  /** The owners last drawn. */
  readonly shown: (PlayerTeam | null | undefined)[];
}

export function createUpdraftOwners(map: MapData): UpdraftOwners {
  const root = new Group();
  root.name = 'updraft-owners';
  root.userData['budget'] = 'map';
  const lines = map.updrafts.map((u) => makeLine(u.points));
  const total = lines.reduce((sum, l) => sum + segmentCount(l.length), 0);
  const lampCount = map.updrafts.reduce((sum, u) => sum + u.stations.length, 0);
  const material = new MeshBasicMaterial({ fog: true });
  const sleeveGeo = new CylinderGeometry(OWNER_ART.sleeve, OWNER_ART.sleeve, 1, OWNER_ART.sides, 1, true).translate(0, 1 / 2, 0);
  const lampGeo = new SphereGeometry(OWNER_ART.lamp, OWNER_ART.lampDetail, OWNER_ART.lampDetail / 2);
  const sleeves = new InstancedMesh(sleeveGeo, material, Math.max(1, total));
  const lamps = new InstancedMesh(lampGeo, material, Math.max(1, lampCount));
  const straps = new InstancedMesh(sleeveGeo, material, OWNER_ART.riders);
  straps.name = 'updraft-straps';
  straps.count = 0;
  straps.frustumCulled = false;
  sleeves.name = 'updraft-sleeves';
  lamps.name = 'updraft-lamps';
  sleeves.count = total;
  lamps.count = lampCount;
  root.add(sleeves, lamps, straps);

  const P = new Vector3();
  const T = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const up = new Vector3(0, 1, 0);
  const q = new Quaternion();
  const m = new Matrix4();
  const one = new Vector3(1, 1, 1);
  const colour = new Color();
  const at = (line: (typeof lines)[number], s: number, out: Vector3): Vector3 => {
    pointOnLine(line, s, P, T);
    return out.set(P.x, P.y + RIDE.cableAbove, P.z);
  };

  let next = 0;
  let nextLamp = 0;
  const cables: Cable[] = lines.map((line, i) => {
    const n = segmentCount(line.length);
    const first = next;
    for (let k = 0; k < n; k++) {
      // A chord over the stretch, nudged past both ends so neighbours meet without a gap.
      at(line, Math.max(0, k * UPDRAFT_CLAIM.segmentM - OWNER_ART.overlap), a);
      at(line, Math.min(line.length, (k + 1) * UPDRAFT_CLAIM.segmentM + OWNER_ART.overlap), b);
      const dir = b.clone().sub(a);
      q.setFromUnitVectors(up, dir.clone().normalize());
      m.compose(a, q, new Vector3(1, dir.length(), 1));
      sleeves.setMatrixAt(next++, m);
    }
    const stretches = Array<null>(n).fill(null);
    const stations = (map.updrafts[i]?.stations ?? []).map((s) => {
      const index = nextLamp++;
      m.compose(new Vector3(s.x, s.y + RIDE.cableAbove + OWNER_ART.lampUp, s.z), q.identity(), one);
      lamps.setMatrixAt(index, m);
      return { index, k: segmentAt(stretches, arcLengthAt(line, s)) };
    });
    return { first, n, lamps: stations, shown: Array<PlayerTeam | null | undefined>(n).fill(undefined) };
  });
  for (let i = 0; i < OWNER_ART.riders; i++) straps.setColorAt(i, colour.setHex(OWNER_ART.strapColour));
  sleeves.computeBoundingSphere();
  lamps.computeBoundingSphere();

  const recolour = (objectives: Readonly<ObjectiveState>): void => {
    let changed = false;
    cables.forEach((c, i) => {
      // No ownership (or a map the sim's cables don't match): every stretch shows the rope.
      const raw = objectives.updrafts?.[i];
      const owners = raw && raw.length === c.n ? raw : null;
      let mine = false;
      for (let k = 0; k < c.n; k++) {
        const o = owners ? (owners[k] ?? null) : null;
        if (c.shown[k] === o) continue;
        c.shown[k] = o;
        sleeves.setColorAt(c.first + k, colour.setHex(ownerColour(o)));
        mine = true;
      }
      if (!mine) return;
      changed = true;
      for (const l of c.lamps) lamps.setColorAt(l.index, colour.setHex(ownerColour(c.shown[l.k] ?? null)));
    });
    if (!changed) return;
    if (sleeves.instanceColor) sleeves.instanceColor.needsUpdate = true;
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  };
  recolour({ nextWaveAt: null, eggAt: null, runesAt: null, rocAt: null });

  // A riding fledgling's feet are UPDRAFT_CLAIM.hangAboveM over the ride line; the drawn cable is RIDE.cableAbove over it.
  const strapLength = RIDE.cableAbove - UPDRAFT_CLAIM.hangAboveM - OWNER_ART.strapFrom;
  const strapScale = new Vector3(OWNER_ART.strapWidth, strapLength, OWNER_ART.strapWidth);
  const hang = (frame: Frame): void => {
    let n = 0;
    for (const e of frame.curr.entities) {
      if (e.kind !== 'unit' || (e.flags & ViewFlag.OnUpdraft) === 0) continue;
      // ponytail: riders past OWNER_ART.riders go strapless; raise it if waves ever overlap on the cables.
      if (n >= OWNER_ART.riders) break;
      const p = interpolate(frame, e).pos;
      m.compose(a.set(p.x, p.y + OWNER_ART.strapFrom, p.z), q.identity(), strapScale);
      straps.setMatrixAt(n++, m);
    }
    if (n === 0 && straps.count === 0) return;
    straps.count = n;
    straps.instanceMatrix.needsUpdate = true;
  };

  return {
    root,
    update(frame) {
      recolour(frame.curr.objectives);
      hang(frame);
    },
    dispose() {
      sleeveGeo.dispose();
      lampGeo.dispose();
      material.dispose();
      sleeves.dispose();
      lamps.dispose();
      straps.dispose();
    },
  };
}
