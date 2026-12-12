import { describe, expect, it } from 'vitest';
import { ownedItems } from './screens';

describe('end screen', () => {
  it('an item sold cancels one earlier purchase of it', () => {
    const bought = [{ item: 'a' }, { item: 'b' }, { item: 'a' }];
    expect(ownedItems(bought, [{ item: 'a' }])).toEqual(['b', 'a']);
    expect(ownedItems(bought, [])).toEqual(['a', 'b', 'a']);
  });
});
