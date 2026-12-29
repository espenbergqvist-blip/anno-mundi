import { describe, expect, it } from 'vitest';
import { wonderCaption } from './moment.ts';
import type { WonderNews } from './view.ts';

const news = (change: Partial<WonderNews>): WonderNews => ({
  what: 'stage',
  id: 'great_pyramid',
  name: 'Great Pyramid',
  rank: 'realm',
  standing: true,
  town: 'cairo',
  townName: 'Cairo',
  stage: 2,
  begun: true,
  next: {
    action: 'build',
    stage: 3,
    cost: 300_000,
    credit: 0,
    turns: 14,
    ok: true,
    why: null,
  },
  ...change,
});

describe('the caption when the camera visits a wonder', () => {
  it('names what is finished, the coin at hand, and the next step with its price', () => {
    expect(wonderCaption(news({}), 512_300)).toEqual({
      kicker: 'Wonder of the realm · Cairo',
      title: 'Great Pyramid: the main work is finished',
      text: 'The next step can begin now. Your treasury holds 512,300 coin.',
      order: 'Complete the restoration: 300,000 coin, 14 turns',
    });
  });
  it('says what is missing instead of offering an order', () => {
    const c = wonderCaption(news({}), 299_999);
    expect(c.order).toBeNull();
    expect(c.text).toBe('The next step costs 300,000 coin. You do not have enough coin yet.');
    const early = wonderCaption(
      news({
        stage: 1,
        standing: false,
        next: {
          action: 'build',
          stage: 2,
          cost: 100,
          credit: 0,
          turns: 0,
          ok: false,
          why: { key: 'wonder.why.siege', params: {} },
        },
      }),
      1_000_000,
    );
    expect(early).toMatchObject({
      title: 'Great Pyramid: the foundations are finished',
      text: 'The next step costs 100 coin. Not while the town is besieged.',
      order: null,
    });
  });
  it('speaks of a step that has become possible, of one that waits, and of repairs', () => {
    expect(wonderCaption(news({ what: 'ready' }), 300_000)).toMatchObject({
      title: 'Great Pyramid: the last step can begin',
      text: 'Your treasury holds 300,000 coin.',
    });
    expect(wonderCaption(news({ what: 'waiting' }), 300_000).text).toBe(
      'It waits for your order. Your treasury holds 300,000 coin.',
    );
    const repair = {
      ...news({}).next!,
      action: 'repair' as const,
      stage: 3,
      cost: 9_375,
      turns: 4,
    };
    expect(wonderCaption(news({ what: 'ready', stage: 3, next: repair }), 10_000)).toMatchObject({
      title: 'Great Pyramid: the repairs can begin',
      order: 'Repair it: 9,375 coin, 4 turns',
    });
  });
  it('a finished or repaired wonder needs nothing more', () => {
    expect(wonderCaption(news({ what: 'finished', stage: 3, next: null }), 0)).toMatchObject({
      title: 'Great Pyramid: the wonder is finished',
      text: 'It stands finished in Cairo.',
      order: null,
    });
    expect(wonderCaption(news({ what: 'repaired', stage: 3, next: null }), 0).text).toBe(
      'It brings its full effect again.',
    );
  });
});
