import { Color, InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ViewFlag } from '../../sim/core/contracts';
import type { EntityView, ObjectiveState, PlayerTeam, SimView } from '../../sim/core/contracts';
import type { Frame } from '../app/contracts';
import { arcLengthAt, makeLine, segmentCount } from '../../sim/core/updrafts';
import { loadMap } from '../../sim/world/map';
import { ENV_COLOURS, TEAM_COLOURS } from '../app/palette';
import { UPDRAFT_CLAIM } from '../../sim/data/world';
import { RIDE } from './rigs/ride';
import { createUpdraftOwners, ownerColour } from './updraft-owners';

const map = loadMap('main');
const counts = map.updrafts.map((u) => segmentCount(makeLine(u.points).length));
const timers = { nextWaveAt: null, eggAt: null, runesAt: null, rocAt: null };
const frameOf = (objectives: ObjectiveState, entities: EntityView[] = []): Frame => {
  const view = { objectives, entities } as unknown as SimView;
  return { prev: view, curr: view, alpha: 1, dt: 0 };
};
const hexAt = (mesh: InstancedMesh, i: number): number => {
  const c = new Color();
  mesh.getColorAt(i, c);
  return c.getHex();
};

describe('Updraft ownership on the cables (D-SYS-018)', () => {
  const owners = createUpdraftOwners(map);
  const [sleeves, lamps, straps] = owners.root.children as InstancedMesh[];

  it('draws every stretch of every cable in one instanced mesh, every pulley lamp in another, rider straps in a third', () => {
    expect(owners.root.children).toHaveLength(3);
    expect(sleeves!.count).toBe(counts.reduce((a, b) => a + b, 0));
    expect(lamps!.count).toBe(map.updrafts.reduce((a, u) => a + u.stations.length, 0));
    // The first stretch runs along the drawn cable, RIDE.cableAbove over the ride line, from the cable's first point.
    const m = new Matrix4();
    sleeves!.getMatrixAt(0, m);
    const at = new Vector3().setFromMatrixPosition(m);
    const p0 = map.updrafts[0]!.points[0]!;
    expect(at.distanceTo(new Vector3(p0.x, p0.y + RIDE.cableAbove, p0.z))).toBeLessThan(0.1);
  });

  it('shows the rope with no ownership, then each stretch and pulley in its owner\'s colour', () => {
    expect(hexAt(sleeves!, 0)).toBe(ENV_COLOURS.rope);
    const updrafts = counts.map((n) => Array<PlayerTeam | null>(n).fill(null));
    const lane = updrafts[0]!;
    // Dusk's from the stretch under its gate station on (its Roost spur beyond, D-SYS-023).
    const gate = Math.floor(arcLengthAt(makeLine(map.updrafts[0]!.points), map.updrafts[0]!.stations.at(-1)!) / UPDRAFT_CLAIM.segmentM);
    lane.fill('dawn', 0, lane.length / 2);
    lane.fill('dusk', gate);
    owners.update(frameOf({ ...timers, updrafts }));
    expect(hexAt(sleeves!, 0)).toBe(TEAM_COLOURS.dawn.primary);
    expect(hexAt(sleeves!, lane.length - 1)).toBe(TEAM_COLOURS.dusk.primary);
    expect(hexAt(sleeves!, gate - 1), 'no one\'s').toBe(ownerColour(null));
    expect(hexAt(sleeves!, lane.length), 'the next cable is untouched').toBe(ENV_COLOURS.rope);
    // The first station stands at the cable's Dawn end, the last at its Dusk end.
    const stations = map.updrafts[0]!.stations.length;
    expect(hexAt(lamps!, 0)).toBe(TEAM_COLOURS.dawn.primary);
    expect(hexAt(lamps!, stations - 1)).toBe(TEAM_COLOURS.dusk.primary);
    lane.fill('dusk');
    owners.update(frameOf({ ...timers, updrafts }));
    expect(hexAt(sleeves!, 0), 'reclaimed').toBe(TEAM_COLOURS.dusk.primary);
    expect(hexAt(lamps!, 0)).toBe(TEAM_COLOURS.dusk.primary);
  });

  it('hangs each riding fledgling from the cable by a strap, and no one else', () => {
    const unit = (id: number, flags: number): EntityView => ({ id, kind: 'unit', type: 'scrapper', team: 'dawn', pos: { x: 0, y: 12.6, z: id }, flags } as unknown as EntityView);
    owners.update(frameOf({ ...timers }, [unit(1, ViewFlag.OnUpdraft), unit(2, 0), unit(3, ViewFlag.OnUpdraft | ViewFlag.Attacking)]));
    expect(straps!.count).toBe(2);
    const m = new Matrix4();
    straps!.getMatrixAt(1, m);
    const top = new Vector3(0, 1, 0).applyMatrix4(m);
    expect(top.y, 'up to the drawn cable').toBeCloseTo(12.6 - UPDRAFT_CLAIM.hangAboveM + RIDE.cableAbove, 5);
    expect(top.z).toBeCloseTo(3, 5);
    owners.update(frameOf({ ...timers }));
    expect(straps!.count, 'landed').toBe(0);
  });
});
