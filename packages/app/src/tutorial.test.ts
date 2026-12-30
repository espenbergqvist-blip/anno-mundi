import { describe, expect, it } from 'vitest';
import { STEPS, TUTORIAL_START, TUTORIAL_TURNS, tutorialSignal, tutorialView } from './tutorial.ts';

describe('tutorial', () => {
  it('covers each of the first 5 turns with at least two steps', () => {
    for (let turn = 0; turn < TUTORIAL_TURNS; turn++)
      expect(STEPS.filter((s) => s.turn === turn).length).toBeGreaterThanOrEqual(2);
  });

  it('ticks a step only on its own turn, once', () => {
    let t = tutorialSignal(TUTORIAL_START, 1, { kind: 'command', type: 'SetTaxRate' });
    expect(t.done).toEqual([]); // the tax step belongs to turn 1 (index 0)
    t = tutorialSignal(t, 0, { kind: 'command', type: 'SetTaxRate' });
    t = tutorialSignal(t, 0, { kind: 'command', type: 'SetTaxRate' });
    expect(t.done).toEqual(['tax']);
    t = tutorialSignal(t, 0, { kind: 'select' });
    expect(tutorialView(t, 0).steps).toEqual([
      { id: 'select', done: true },
      { id: 'tax', done: true },
      { id: 'build', done: false },
    ]);
  });

  it('has troops highlighted and sent off in turn 3', () => {
    let t = tutorialSignal(TUTORIAL_START, 2, { kind: 'command', type: 'FormArmy' });
    expect(t.done).toEqual([]);
    t = tutorialSignal(t, 2, { kind: 'pick' });
    expect(t.done).toEqual(['form']);
    // (App.tsx tells of troops that leave a garrison as of an army that marches.)
    t = tutorialSignal(t, 2, { kind: 'command', type: 'MoveArmy' });
    expect(t.done).toEqual(['form', 'march']);
  });

  it('is finished after turn 5', () => {
    expect(tutorialView(TUTORIAL_START, 5).finished).toBe(true);
    expect(tutorialView(TUTORIAL_START, 4).finished).toBe(false);
  });
});
