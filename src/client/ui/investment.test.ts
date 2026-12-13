import { describe, expect, it } from 'vitest';
import { bonusText, investmentRow } from './investment';

describe('investment display', () => {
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
});
