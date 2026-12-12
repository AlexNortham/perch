# Wave 10 · closing the gaps to the reference (D-EP-054) · wave 1: gameplay and functionality

Read W5-common.md first, then `docs/reference/gap-audit-2.md` (§1, §4 and §5) and D-DIR-017, which gives the pacing
targets. Your package's row in §5 lists your gaps, the paths you own and your model. Do every gap in your package to the
acceptance test written in §4.

**The rules:**
- The D-EP-002 boundary holds: match mechanics, pacing and feel, and copy no names, characters, art, sounds or layout.
- Stay inside your package's paths. Contracts (`src/sim/core/contracts/`) change only through the Architect, who also
  runs WP-B. Send contract requests to the EP and they'll be routed.
- Keep the sim deterministic (D-ARCH-021).
- Run targeted tests while you work and one `npm run check -- --release` at the end. The machine is shared.
- Commit each gap separately. STATUS entry with every acceptance result. Reply in at most 150 words.

**Wave 1 (now):**

| Package | Agent | Notes |
|---|---|---|
| **WP-A1 Economy and power curve** | Balance & Data (Opus) | Publish `tools/pacing.ts` first (net worth, level and HP medians at the D-DIR-017 marks over 20 seeded matches) and tell the EP. WP-A2 tunes against it. Net worth includes the starting purse. |
| **WP-A2 Objectives, bots and the end** | Bot AI (Opus) | Tower and match pacing to D-DIR-017: 33–40 min, decided by the Patron. Remove D-AI-010's 25:00 lever once the curve carries the end (EP decision). |
| **WP-B Match start** | Architect (Opus) | Fix the zipline start, which currently carries a hands-off player to the enemy Heron to die at about 0:20. Add the pre-match phase in which to spend the 600 Seeds, and its `SimView` clock for WP-D. Your contract lands first. |
| **WP-C1 Map geometry** | Level Designer (Opus) | Taller lane frontage, roof drops, less lawn. Keep the bridges, height and isolation from W8-lanes, plus every anchor, nav and budget. |
| **WP-D UI/HUD** | UI & Controls (Sonnet) | Shop, item grid and badges, minimap content, the pre-match countdown and recap (against WP-B's contract), and the other §5 items. Net worth on the top bar includes the starting purse (EP decision). |
| **WP-G Camera** | Camera & Input (Sonnet) | Framing and the other §5 items. |

**Wave 2 (after wave 1 merges):** WP-C2 lane dressing, WP-E light and effects (blue hour, D-EP-055) and WP-F characters.
