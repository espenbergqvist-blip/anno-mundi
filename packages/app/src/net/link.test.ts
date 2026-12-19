import { describe, expect, it } from 'vitest';
import { cleanCode, fromBase64, isGameCode, newGameCode, newSecret, toBase64 } from './link.ts';
import { clockText } from '../../../ui/src/Multiplayer.tsx';

describe('multiplayer codes and helpers', () => {
  it('makes six-letter codes without look-alike letters', () => {
    for (let i = 0; i < 200; i++) {
      const c = newGameCode();
      expect(isGameCode(c)).toBe(true);
      expect(c).not.toMatch(/[IL0O1]/);
    }
    expect(newSecret()).toMatch(/^[A-Za-z0-9]{24}$/);
  });

  it('reads a typed code or a whole invite link', () => {
    expect(cleanCode(' k7qx-2m ')).toBe('K7QX2M');
    expect(cleanCode('https://example.org/anno-mundi/?join=K7QX2M&relay=x')).toBe('K7QX2M');
    expect(isGameCode('K7QX2M')).toBe(true);
    expect(isGameCode('K7QX2')).toBe(false);
    expect(isGameCode('K7QX2O')).toBe(false);
  });

  it('sends bytes as text and back unchanged', () => {
    const bytes = new Uint8Array(100_000).map((_, i) => (i * 7919) & 255);
    expect(fromBase64(toBase64(bytes))).toEqual(bytes);
  });

  it('shows the time left as minutes and seconds', () => {
    expect(clockText(120)).toBe('2:00');
    expect(clockText(59.2)).toBe('1:00');
    expect(clockText(5)).toBe('0:05');
    expect(clockText(-3)).toBe('0:00');
  });
});
