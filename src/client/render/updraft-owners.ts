/**
 * Updraft ownership on the cables (D-SYS-018): a sleeve over each stretch of cable in its flock's colour (amber,
 * violet) or the rope's own where no one owns it, and a lamp in each pulley in the colour of the stretch it stands on.
 * Two instanced meshes for every cable on the map, so two draw calls however many stretches; the colours are
 * rewritten only when the view's ownership changes. Sleeves follow the drawn cable, RIDE.cableAbove over the ride line.
 */
import { Color, CylinderGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import type { MapData, ObjectiveState, PlayerTeam } from '../../sim/core/contracts';
import { arcLengthAt, makeLine, pointOnLine, segmentAt, segmentCount } from '../../sim/core/updrafts';
import { UPDRAFT_CLAIM } from '../../sim/data/world';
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
} as const;

/** The colour a stretch shows: its flock's, or the rope's where no one owns it. */
export const ownerColour = (owner: PlayerTeam | null): number => (owner ? TEAM_COLOURS[owner].primary : ENV_COLOURS.rope);

export interface UpdraftOwners {
  readonly root: Group;
  /** Recolour from the view's ownership; cheap when nothing changed. */
  update(objectives: Readonly<ObjectiveState>): void;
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
  sleeves.name = 'updraft-sleeves';
  lamps.name = 'updraft-lamps';
  sleeves.count = total;
  lamps.count = lampCount;
  root.add(sleeves, lamps);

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

  return {
    root,
    update: recolour,
    dispose() {
      sleeveGeo.dispose();
      lampGeo.dispose();
      material.dispose();
      sleeves.dispose();
      lamps.dispose();
    },
  };
}
