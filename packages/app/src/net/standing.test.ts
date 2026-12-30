import { describe, expect, it } from 'vitest';
import type { Command } from '@anno/sim';
import { missingOrders, NOWHERE, ordersPrint, type Standing } from './standing.ts';

const tax = (settlementId: string, rate: number): Command =>
  ({ type: 'SetTaxRate', factionId: 'venice', settlementId, rate }) as Command;
const ORDERS = [tax('venice', 1), tax('zadar', 2), tax('venice', 3)];
const here = { turn: 12, start: 'abc', orders: ORDERS };
const after = (n: number): Standing => ({
  turn: 12,
  start: 'abc',
  orders: n,
  given: ordersPrint(ORDERS.slice(0, n)),
});

describe('where a laptop stands in an online game (speed pass 5)', () => {
  it('names the orders that are still missing', () => {
    expect(missingOrders(after(0), here)).toEqual(ORDERS);
    expect(missingOrders(after(2), here)).toEqual([ORDERS[2]]);
    expect(missingOrders(after(3), here)).toEqual([]);
  });

  it('asks for the whole game when anything else differs', () => {
    expect(missingOrders(NOWHERE, here)).toBeNull();
    expect(missingOrders({ ...after(1), turn: 11 }, here)).toBeNull();
    expect(missingOrders({ ...after(1), start: 'abd' }, here)).toBeNull();
    // One order more than the host has (an order the host's line lost on the way).
    expect(
      missingOrders({ ...after(3), orders: 4, given: ordersPrint([...ORDERS, tax('x', 0)]) }, here),
    ).toBeNull();
    // As many orders, but not the same ones, or in another sequence.
    const swapped = ordersPrint([ORDERS[1]!, ORDERS[0]!]);
    expect(missingOrders({ ...after(2), given: swapped }, here)).toBeNull();
  });

  it('knows the same order whatever way it was written down', () => {
    const sent = JSON.parse(JSON.stringify(ORDERS)) as Command[];
    const turned = sent.map(
      (c) => Object.fromEntries(Object.entries(c).reverse()) as unknown as Command,
    );
    const open = ORDERS.map((c) => ({ ...c, garrison: undefined }) as unknown as Command);
    expect(ordersPrint(turned)).toBe(ordersPrint(ORDERS));
    expect(ordersPrint(open)).toBe(ordersPrint(ORDERS));
  });
});
