/**
 * Economy tuning (GDD §8). Owner: Economy & Items (Balance & Data from W7).
 * Units: metres, seconds; fractions where 0.5 means 50%.
 * D-BAL-007 (WP-A1): Seed income is about four times the GDD's (fledglings ×3 at 0:00, growing 10% a minute to triple by
 * 20:00; passive ×3 from 1:00; the rest ×4), so
 * a bot match follows the reference's net-worth curve (D-DIR-017). `npx tsx tools/pacing.ts` measures it.
 */
export const ECONOMY = {
  /**
   * GDD §8.1: Seeds a hero starts with (SimOptions.startSeeds overrides it). 800 buys one tier-1 item in the pre-match,
   * as the reference does (D-BAL-007; was 600, G23); net worth at 3:00 then lands near the reference's 1.7k.
   */
  startSeeds: 800,
  /** GDD §8.4: passive income, Seeds per second per hero from `passiveFromS` (D-BAL-007: ×3 for the reference's curve). */
  passivePerSecond: 3,
  passiveFromS: 60,
  secondsPerMinute: 60,
  /**
   * Level L needs baseCost × (L − 1) + costGrowth × (L − 1) × (L − 2) earned Seeds (D-BAL-007: about levels 3, 13, 19,
   * 27 and 32 at the reference's 3:00 to 30:00 net worth). AP comes with every level up to `apUntil` (one, two on each
   * tenth), so the 32-AP total is unchanged; later levels add Molts only.
   */
  levels: { max: 36, baseCost: 460, costGrowth: 18, apUntil: 30, doubleApEvery: 10, ultimate: 6, ultimateSlot: 3 },
  bounty: {
    base: 480, worthFraction: 0.03, freeKills: 2, perStreakKill: 240, streakCap: 1440,
    comebackRate: 2, comebackCap: 0.5, shareRange: 40,
  },
  /** Tower bounties ×3 (D-BAL-007): at ×4 the curve overshot the reference after 20:00, when towers fall. */
  objective: { hawk: 900, heron: 1800, warden: 750, shrine: 1500 },
  flexAwards: { hawk: 2, heron: 1, warden: 0, shrine: 1 },
  fledgling: {
    /**
     * GDD §8.2: base value by type; V = base × min(growthCap, 1 + growthPerMin × minutes). D-SYS-021: one value for all
     * three, as the reference pays every trooper alike, growing faster and further so the reference's smaller waves earn
     * what the old ones did at the D-DIR-017 marks (was Scrapper 120, Slinger 150, +10% a minute to ×3).
     */
    base: { scrapper: 110, slinger: 110, mender: 110 },
    growthPerMin: 0.16,
    growthCap: 4.75,
    /** A rallied fledgling (RALLY, D-SYS-021) is worth this fraction of V: the reference's 15% less. */
    rallied: 0.85,
    /** Fraction of V paid at once to the last hitter (or split among enemy heroes in range). */
    instantShare: 0.5,
    /** Enemy heroes within this range share a kill no hero landed. */
    shareRange: 25,
  },
  /** GDD §7.8: seeds per creature at the base, × (1 + perMinute × minutes), split with allies who hit it in the last windowS. */
  thicket: { perCreature: { beetle: 180, weasel: 400, rat: 240, toad: 600, badger: 2240, cub: 480 } as Readonly<Record<string, number>>, perMinute: 0.015, windowS: 5 },
  /** GDD §7.9: seed sprigs from a broken Nest (twig: a chance of a small one; woven: always a bigger one). */
  nest: { twig: { chance: 0.6, base: 96, perMinute: 7.2 }, woven: { chance: 1, base: 192, perMinute: 14.4 }, pickupRadius: 1.5, sprigLifeS: 60 },
  /** GDD §7.14: F = base + perMinute × minutes, set at the first hit. */
  feeder: { base: 1200, perMinute: 12, lightShare: 1 / 16, heavyShare: 1 / 8, breakShare: 1 / 2, windowS: 5 },
  /** GDD §7.11: the Egg hatches into this many golden pods; the courier splits a securer's pod; a denier gets denyFraction. */
  egg: { pods: 6, courierSplit: 0.5, denyFraction: 0.25, ringM: 2.5 },
  /** GDD §7.12: the Roc's kill reward (every hero of the killing flock) and each Ember claim (the claimer). */
  roc: { base: 1200, perMinute: 20 },
  ember: { base: 800, perMinute: 20 },
  pod: {
    /** Fraction of V held by the pod; the securer gets all of it. */
    shareOfValue: 0.5,
    /** The denier gets this fraction of the pod's value (25% V). */
    denyFraction: 0.5,
    /** Rises this far over `riseS`, unhittable meanwhile; then hangs ripe for `ripeS`. */
    riseM: 1.6,
    riseS: 0.6,
    ripeS: 1.4,
    /**
     * Hit sphere radius (m; the GDD gives none): the drawn orb's size (the VFX POD.radius is 0.24). Combat's aim ray
     * stops on pods (D-SYS-005), so the bullet converges on the orb under the crosshair and needs no extra reach.
     * Spawn height is a fraction of the dead unit's height (the chest).
     */
    radius: 0.25,
    chestFraction: 0.75,
  },
} as const;
