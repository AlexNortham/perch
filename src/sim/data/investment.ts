import type { InvestmentSpend, InvestmentTable, ItemCategory, ItemDef, OwnedItem } from '../core/contracts';

/** Spend thresholds and cumulative bonuses per category (docs/reference/investment-reference.md, D-ITEM-INVEST). */
const SPENDS = [800, 1600, 2400, 3200, 4800, 6400, 8000, 11200, 16000, 22400, 28800] as const;
const row = (bonuses: readonly number[]) => SPENDS.map((spend, i) => ({ spend, bonus: bonuses[i]! }));
export const INVESTMENT: InvestmentTable = {
  talon: row([0.09, 0.12, 0.15, 0.18, 0.46, 0.54, 0.62, 0.74, 0.86, 1.0, 1.15]),
  plumage: row([0.09, 0.12, 0.15, 0.2, 0.38, 0.42, 0.46, 0.5, 0.54, 0.6, 0.66]),
  song: row([7, 11, 15, 19, 38, 45, 52, 59, 66, 75, 100]),
};

/** Seeds invested per category: the list cost of every owned item (components are consumed, so no double count). */
export function investmentSpend(owned: readonly Pick<OwnedItem, 'item'>[], catalogue: readonly ItemDef[]): InvestmentSpend {
  const spend: InvestmentSpend = { talon: 0, plumage: 0, song: 0 };
  for (const o of owned) {
    const def = catalogue.find((d) => d.id === o.item);
    if (def) spend[def.category] += def.cost;
  }
  return spend;
}

/** The cumulative bonus a spend earns (0 below the first threshold). */
export function investmentBonus(category: ItemCategory, spent: number): number {
  let bonus = 0;
  for (const t of INVESTMENT[category]) if (spent >= t.spend) bonus = t.bonus;
  return bonus;
}
