/** Category investment display (D-ITEM-INVEST): a bar per category with a tick at every threshold. */
import type { InvestmentSpend, ItemCategory } from '../../sim/core/contracts';
import { INVESTMENT, investmentBonus } from '../../sim/data/investment';
import { ITEM_CATEGORY_CSS, PERCENT } from './constants';
import { el } from './dom';

const CATS: readonly { id: ItemCategory; label: string }[] = [
  { id: 'talon', label: 'Talon' },
  { id: 'plumage', label: 'Plumage' },
  { id: 'song', label: 'Song' },
];

export interface InvestmentRow {
  readonly spent: number;
  /** Thresholds reached (0 to 11). */
  readonly reached: number;
  readonly bonus: number;
  /** The next threshold's spend and bonus, null at the maximum. */
  readonly next: { readonly spend: number; readonly bonus: number } | null;
  /** 0..1 of the bar (the last threshold is the full bar). */
  readonly fill: number;
}

export const bonusText = (cat: ItemCategory, bonus: number): string =>
  cat === 'song' ? `+${bonus} Song power` : `+${Math.round(bonus * PERCENT)}% ${cat === 'talon' ? 'gun damage' : 'max HP'}`;

export function investmentRow(cat: ItemCategory, spent: number): InvestmentRow {
  const tiers = INVESTMENT[cat];
  const reached = tiers.filter((t) => spent >= t.spend).length;
  const top = tiers[tiers.length - 1]!.spend;
  return { spent, reached, bonus: investmentBonus(cat, spent), next: tiers[reached] ?? null, fill: Math.min(1, spent / top) };
}

export interface InvestmentPanel {
  readonly root: HTMLElement;
  /** Redraws the bars; returns a cue line when a threshold was crossed since the last call (null otherwise). */
  update(spend: InvestmentSpend): string | null;
}

export function createInvestmentPanel(): InvestmentPanel {
  const root = el('pu-invest');
  el('', 'h3', root, 'Investment');
  const parts = new Map<ItemCategory, { box: HTMLElement; fill: HTMLElement; line: HTMLElement; reached: number }>();
  for (const cat of CATS) {
    const box = el('inv', 'div', root);
    box.dataset['cat'] = cat.id;
    box.style.setProperty('--cat', ITEM_CATEGORY_CSS[cat.id]);
    el('nm', 'b', box, cat.label);
    const bar = el('bar', 'div', box);
    bar.setAttribute('role', 'progressbar');
    const fill = el('fill', 'div', bar);
    const top = INVESTMENT[cat.id][INVESTMENT[cat.id].length - 1]!.spend;
    for (const t of INVESTMENT[cat.id]) el('tick', 'i', bar).style.left = `${(t.spend / top) * PERCENT}%`;
    parts.set(cat.id, { box, fill, line: el('line', 'small', box), reached: 0 });
  }
  return {
    root,
    update(spend) {
      let cue: string | null = null;
      for (const cat of CATS) {
        const p = parts.get(cat.id)!;
        const r = investmentRow(cat.id, spend[cat.id]);
        p.fill.style.width = `${r.fill * PERCENT}%`;
        p.fill.parentElement!.setAttribute('aria-valuenow', String(r.spent));
        p.box.dataset['reached'] = String(r.reached);
        p.line.textContent = `${r.spent.toLocaleString('en-GB')} Seeds  ${r.reached ? bonusText(cat.id, r.bonus) : 'no bonus yet'}${r.next ? `  next ${r.next.spend.toLocaleString('en-GB')}: ${bonusText(cat.id, r.next.bonus)}` : '  maxed'}`;
        if (r.reached > p.reached) {
          cue = `${cat.label} investment ${r.spent.toLocaleString('en-GB')}: ${bonusText(cat.id, r.bonus)}`;
          p.box.classList.remove('pop');
          void p.box.offsetWidth;
          p.box.classList.add('pop');
        }
        p.reached = r.reached;
      }
      return cue;
    },
  };
}
