import { describe, expect, it } from 'vitest';
import { contactsOf, inContact, newGame, validateCommand } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/** Owner request (Phase 6b): diplomacy reaches only realms within range, growing with development. */
describe('diplomatic reach on the whole world', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((s) => s.id === 'world_1000')!;
  const s = newGame(world, {
    scenarioId: sc.id,
    seed: 1,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 1700, 800],
    players: [{ id: 'p1', factionId: 'denmark' }],
    startingTreasury: sc.startingTreasury,
  });

  it('Denmark knows its neighbours but not Japan, and they start without trade rights', () => {
    const known = contactsOf(world, s, 'denmark');
    expect(known).toEqual(expect.arrayContaining(['sweden', 'hre', 'england']));
    expect(known).not.toContain('japan');
    expect(inContact(world, s, 'denmark', 'song')).toBe(false);
    expect(s.relations['denmark|japan']?.tradeRights ?? false).toBe(false);
  });

  it('two players of one game can always deal, wherever their realms lie', () => {
    // Owner request (23 December 2026): sending coin between distant players failed.
    const players = [
      { id: 'p1', factionId: 'denmark' },
      { id: 'p2', factionId: 'song' },
    ];
    const two = { ...s, players };
    expect(inContact(world, two, 'denmark', 'song')).toBe(true);
    expect(contactsOf(world, two, 'song')).toContain('denmark');
    // Realms run by the computer are unchanged.
    expect(inContact(world, two, 'denmark', 'japan')).toBe(false);
    const pay = {
      type: 'ProposeDeal' as const,
      factionId: 'denmark',
      target: 'song',
      items: [{ kind: 'payment' as const, from: 'denmark', amount: 100, years: 0 }],
    };
    expect(validateCommand(world, s, pay)).toBe('you have no contact with that realm');
    expect(validateCommand(world, two, pay)).toBe(null);
  });

  it('realms with a treaty stay in contact, and the faithful know their authority', () => {
    expect(inContact(world, s, 'byzantium', 'rus')).toBe(true); // allied in 1000
    expect(inContact(world, s, 'england', 'papacy')).toBe(true);
  });

  it('better harbours reach farther by sea', () => {
    const withPorts = (level: number) => {
      const settlements = { ...s.settlements };
      for (const id of Object.keys(settlements).sort())
        if (settlements[id]!.owner === 'chola')
          settlements[id] = {
            ...settlements[id]!,
            buildings: { ...settlements[id]!.buildings, ports: level },
          };
      return contactsOf(world, { ...s, settlements }, 'chola').length;
    };
    expect(withPorts(3)).toBeGreaterThan(withPorts(0));
  });
});
