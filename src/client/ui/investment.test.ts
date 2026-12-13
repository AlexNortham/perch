import { beforeAll, describe, expect, it } from 'vitest';
import { bonusText, createInvestmentPanel, investmentRow } from './investment';

/** A tiny DOM stand-in (no DOM library is installed): enough of Element for dom.ts and the panel. */
class FakeEl {
  className = '';
  textContent = '';
  dataset: Record<string, string> = {};
  style: Record<string, string | ((k: string, v: string) => void)> = { setProperty: (k: string, v: string) => void (this.style[k] = v) };
  children: FakeEl[] = [];
  parentElement: FakeEl | null = null;
  attrs: Record<string, string> = {};
  offsetWidth = 0;
  classList = { remove: (c: string) => void (this.className = this.className.split(' ').filter((x) => x !== c).join(' ')), add: (c: string) => void (this.className += ` ${c}`) };
  constructor(readonly tag: string) {}
  append(...n: FakeEl[]): void { for (const c of n) { c.parentElement = this; this.children.push(c); } }
  setAttribute(k: string, v: string): void { this.attrs[k] = v; }
  find(cls: string): FakeEl[] { return this.children.flatMap((c) => [...(c.className.split(' ').includes(cls) ? [c] : []), ...c.find(cls)]); }
}

describe('investment display', () => {
  beforeAll(() => { (globalThis as { document?: unknown }).document = { createElement: (t: string) => new FakeEl(t) }; });

  it('rows report reached thresholds, bonus and the next target', () => {
    expect(investmentRow('talon', 0)).toMatchObject({ reached: 0, bonus: 0, next: { spend: 800, bonus: 0.09 }, fill: 0 });
    expect(investmentRow('talon', 4800)).toMatchObject({ reached: 5, bonus: 0.46, next: { spend: 6400 } });
    expect(investmentRow('song', 40_000)).toMatchObject({ reached: 11, bonus: 100, next: null, fill: 1 });
  });
  it('formats each category its own way', () => {
    expect(bonusText('talon', 0.09)).toBe('+9% gun damage');
    expect(bonusText('plumage', 0.2)).toBe('+20% max HP');
    expect(bonusText('song', 7)).toBe('+7 Song power');
  });
  it('renders three bars with 11 ticks, fills with spend and cues a crossing once', () => {
    const panel = createInvestmentPanel();
    const root = panel.root as unknown as FakeEl;
    const bars = root.find('inv');
    expect(bars).toHaveLength(3);
    expect(root.find('tick')).toHaveLength(33);
    expect(panel.update({ talon: 0, plumage: 0, song: 0 })).toBeNull();
    expect(bars[0]!.find('fill')[0]!.style['width']).toBe('0%');
    expect(bars[0]!.find('line')[0]!.textContent).toContain('no bonus yet');
    const cue = panel.update({ talon: 800, plumage: 0, song: 0 });
    expect(cue).toContain('+9% gun damage');
    expect(parseFloat(String(bars[0]!.find('fill')[0]!.style['width']))).toBeGreaterThan(0);
    expect(bars[0]!.dataset['reached']).toBe('1');
    expect(panel.update({ talon: 900, plumage: 0, song: 0 })).toBeNull();
  });
});
