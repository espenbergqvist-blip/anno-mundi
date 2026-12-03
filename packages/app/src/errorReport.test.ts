import { describe, expect, it } from 'vitest';
import { browserName, buildReport, cleanStack, issueUrl, ISSUES_URL } from './errorReport.ts';

const ctx = {
  version: 'abc1234',
  browser: 'Chrome 131 on macOS',
  map: '3d · auto',
  scenario: 'world_1000',
  seed: 4711,
  pacing: 2,
  turn: 37,
  realm: 'byzantium',
  stateHash: '0123456789abcdef',
};
const err = {
  message: 'Cannot read properties of undefined',
  stack: [
    'TypeError: Cannot read properties of undefined',
    '    at aiChoice (https://example.github.io/anno-mundi/assets/worker-DXKkroTk.js:12:345)',
    '    at file:///Users/someone/projects/anno/packages/sim/src/events/crises.ts:250:15',
    '    at /home/someone/anno/tools/longrun.ts:200:17',
  ].join('\n'),
  where: 'worker' as const,
};

describe('problem reports (Phase 16a)', () => {
  it('carry what replays the game: version, scenario, seed, pacing, turn and fingerprint', () => {
    const r = buildReport(err, ctx);
    for (const s of ['abc1234', 'world_1000', '4711', 'turn: 37', '0123456789abcdef', 'byzantium'])
      expect(r).toContain(s);
    expect(r).toContain('In the game worker: Cannot read properties of undefined');
  });

  it('carry no addresses, folders or user names', () => {
    const r = buildReport(err, ctx);
    expect(r).not.toMatch(/https?:\/\//);
    expect(r).not.toContain('someone');
    expect(r).not.toContain('/Users/');
    expect(r).toContain('worker-DXKkroTk.js:12:345');
    expect(r).toContain('crises.ts:250:15');
    expect(cleanStack('at x (blob:https://a.b/123-456:1:2)')).toBe('at x (123-456:1:2)');
  });

  it('name the browser and system only', () => {
    expect(
      browserName(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      ),
    ).toBe('Chrome 131 on macOS');
    expect(
      browserName(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
      ),
    ).toBe('Firefox 133 on Windows');
    expect(
      browserName(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
      ),
    ).toBe('Safari 18 on macOS');
  });

  it('the GitHub link carries the report and stays short enough for a browser', () => {
    const r = buildReport(err, ctx);
    const url = issueUrl(err, r);
    expect(url.startsWith(`${ISSUES_URL}?title=`)).toBe(true);
    expect(decodeURIComponent(url)).toContain('0123456789abcdef');
    const huge = issueUrl(err, r + 'x'.repeat(20_000));
    expect(huge.length).toBeLessThanOrEqual(7500);
    expect(decodeURIComponent(huge)).toContain('(shortened)');
  });

  it('a report without an error says so', () => {
    expect(buildReport(null, { ...ctx, seed: null, stateHash: null })).toContain('(none caught)');
  });
});
