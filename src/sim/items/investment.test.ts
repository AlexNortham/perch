import { expect, it } from 'vitest';
import { ITEMS } from '../data/items';
import { INVESTMENT, investmentBonus, investmentSpend } from '../data/investment';
import { createSandbox } from '../../../tests/helpers/sandbox';

const talon = ITEMS.filter((i) => i.category === 'talon');
const tier = (n: number) => talon.filter((i) => i.tier === n && i.component === null).sort((a, b) => a.cost - b.cost);

async function rig() {
  const sb = await createSandbox({ map: 'main', heroes: ['shrike', 'kingfisher'], regen: false,
    options: { structures: false, startSeeds: 40_000, unlockAbilities: false } });
  const id = sb.heroes[0]!;
  const h = sb.hero(id);
  const roost = sb.ctx.map.shops.find((s) => s.kind === 'roost' && s.team === 'dawn')!;
  const trade = (cmd: { buy: string } | { sell: string }) => { sb.place(id, roost.pos); sb.trade(id, cmd); sb.step(); };
  return { sb, h, trade, gun: () => h.stats.final.gunDamage };
}

it('thresholds are cumulative, ascending and match the table', () => {
  for (const rows of Object.values(INVESTMENT)) {
    expect(rows.map((r) => r.spend)).toEqual([...rows.map((r) => r.spend)].sort((a, b) => a - b));
    expect(rows.map((r) => r.bonus)).toEqual([...rows.map((r) => r.bonus)].sort((a, b) => a - b));
  }
  expect(investmentBonus('talon', 799)).toBe(0);
  expect(investmentBonus('talon', 800)).toBe(0.09);
  expect(investmentBonus('talon', 4800)).toBe(0.46);
  expect(investmentBonus('song', 99_999)).toBe(100);
});

it('buying crosses a threshold, selling removes it, upgrades count their full cost', async () => {
  const { h, trade, gun } = await rig();
  const base = gun();
  const cheap = tier(1)[0]!;
  const upgrade = ITEMS.find((i) => i.category === 'talon' && i.component === cheap.id)!;
  // Cross the first threshold with tier 1 talons, then sell back below it.
  const bought: string[] = [];
  for (const it of tier(1)) {
    if (investmentSpend(h.inventory.items, ITEMS).talon >= 800) break;
    trade({ buy: it.id });
    bought.push(it.id);
  }
  expect(investmentSpend(h.inventory.items, ITEMS).talon).toBeGreaterThanOrEqual(800);
  const passives = h.inventory.items.reduce((n, o) => n + (ITEMS.find((i) => i.id === o.item)!.passive.stats?.filter((m) => m.stat === 'gunDamage' && m.op === 'add').reduce((x, m) => x + m.value, 0) ?? 0), 0);
  expect(gun() - base).toBeCloseTo(0.09 + passives, 5);
  for (const id of bought) trade({ sell: id });
  expect(gun()).toBeCloseTo(base, 5);
  trade({ buy: cheap.id });
  trade({ buy: upgrade.id });
  expect(h.inventory.items.map((o) => o.item)).toEqual([upgrade.id]);
  expect(investmentSpend(h.inventory.items, ITEMS).talon).toBe(upgrade.cost);
  trade({ sell: upgrade.id });
  expect(investmentSpend(h.inventory.items, ITEMS).talon).toBe(0);
  expect(h.stats.sources.has('items:investment')).toBe(false);
});

it('exposes the spend in the view and stays deterministic', async () => {
  const run = async () => {
    const { sb, h, trade } = await rig();
    const item = tier(1)[0]!;
    trade({ buy: item.id });
    return { view: sb.view.heroes.find((x) => x.id === h.id)!.investment, gun: h.stats.final.gunDamage };
  };
  const a = await run();
  expect(a.view.talon).toBe(tier(1)[0]!.cost);
  expect(await run()).toEqual(a);
});
