/**
 * Nearest-segment search on long polylines (the ring's lanes run to 128 segments), with the full loop's exact answer.
 * Segments go in chunks of CHUNK, each with its XZ box. `limit` is a squared distance from the nearest point of the
 * chunk whose box is nearest; a caller runs its own loop, in order, over only the chunks whose box comes within it. A
 * skipped segment is further than that point (so than the nearest segment) by at least a millimetre, far more than any
 * rounding, so it could never have been the full loop's pick, and the pick (first of equals included) is the same.
 */
export const CHUNK = 8;
/** Fewer chunks than this: the boxes cost more than they save. */
const MIN_CHUNKS = 3;
/** limit()'s margin: this much of the distance, plus SLACK_M, wider than any rounding of a segment's point. */
const REL = 1e-6;
const SLACK_M = 1e-3;

export interface Chunks {
  readonly count: number;
  /** Squared distance from (px, pz) to chunk c's box. */
  dist2(c: number, px: number, pz: number): number;
  /** Chunks whose dist2 is above this hold no segment that can be nearest to (px, pz). */
  limit(px: number, pz: number): number;
}

/** Chunk c holds segments c·CHUNK … c·CHUNK + CHUNK − 1, where segment k joins point k to point k + 1. */
export function chunked(x: readonly number[], z: readonly number[]): Chunks {
  const segments = Math.max(0, x.length - 1);
  const count = Math.ceil(segments / CHUNK);
  // Each chunk's box over its points.
  const minX = new Float64Array(count).fill(Infinity);
  const maxX = new Float64Array(count).fill(-Infinity);
  const minZ = new Float64Array(count).fill(Infinity);
  const maxZ = new Float64Array(count).fill(-Infinity);
  for (let c = 0; c < count; c++) {
    for (let i = c * CHUNK; i <= Math.min(segments, c * CHUNK + CHUNK); i++) {
      minX[c] = Math.min(minX[c]!, x[i]!);
      maxX[c] = Math.max(maxX[c]!, x[i]!);
      minZ[c] = Math.min(minZ[c]!, z[i]!);
      maxZ[c] = Math.max(maxZ[c]!, z[i]!);
    }
  }
  const dist2 = (c: number, px: number, pz: number): number => {
    const gx = Math.max(minX[c]! - px, 0, px - maxX[c]!);
    const gz = Math.max(minZ[c]! - pz, 0, pz - maxZ[c]!);
    return gx * gx + gz * gz;
  };
  return {
    count,
    dist2,
    limit(px, pz) {
      if (count < MIN_CHUNKS) return Infinity;
      let near = -1;
      let nearD = Infinity;
      for (let c = 0; c < count; c++) {
        const d = dist2(c, px, pz);
        if (d < nearD) {
          nearD = d;
          near = c;
        }
      }
      if (near < 0) return Infinity;
      // The nearest of that chunk's points: a point is on a segment, so no nearest segment is further than it.
      let u = Infinity;
      for (let i = near * CHUNK; i <= Math.min(segments, near * CHUNK + CHUNK); i++) {
        u = Math.min(u, (x[i]! - px) ** 2 + (z[i]! - pz) ** 2);
      }
      const r = Math.sqrt(u) * (1 + REL) + SLACK_M;
      return r * r;
    },
  };
}
