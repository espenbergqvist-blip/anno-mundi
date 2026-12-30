import { describe, expect, it } from 'vitest';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import {
  applyCommands,
  contactsOf,
  decodeBits,
  fireWorldEvent,
  realmsInArea,
  seedRng,
  encodeBits,
  knownTiles,
  knowsRealm,
  knowsSettlement,
  knowsTile,
  learnFromSight,
  newGame,
  shareKnowledge,
  sortedIds,
  validateCommand,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';
import { withoutChecks } from '../setup/unchecked.ts';

/**
 * Phase 17c-3 (J3): "Each realm starts knowing only what its people knew in 1000 … Unknown land is
 * hidden completely … Land becomes known through sight and by trading maps … The AI uses the same
 * knowledge." Owner's choice: historical reach.
 */
describe('bit sets', () => {
  it('survive base64 and back, for every length', () => {
    for (const n of [1, 2, 3, 4, 5, 191, 192, 1485]) {
      const bits = Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255);
      expect(decodeBits(encodeBits(bits), n)).toEqual(bits);
    }
  });
});

describe('starting maps of the known world', { timeout: 300_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((s) => s.id === 'world_1000')!;
  const start = (historicalMaps: boolean, factionId: string | null = null) =>
    newGame(world, {
      scenarioId: sc.id,
      seed: 1,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: [2500, 5000, 1700, 800],
      players: [{ id: 'p1', factionId }],
      startingTreasury: sc.startingTreasury,
      historicalMaps,
    });
  const s = start(true);
  const knows = (st: GameState, f: string, sid: string) => knowsSettlement(world, st, f, sid);
  const lon = (sid: string) => world.settlements[sid]!.lon;

  it('is an option: without it, everyone knows the whole world', () => {
    const open = start(false);
    expect(open.knowledge).toBeUndefined();
    expect(open.meta.historicalMaps).toBeUndefined();
    expect(knows(open, 'leon', 'cholula')).toBe(true);
    expect(knownTiles(world, open, 'leon')).toBeNull();
    expect(s.meta.historicalMaps).toBe(true);
  });

  it('gives each realm the world its people knew', () => {
    // León: Christendom, the Mediterranean, the pilgrim road to Jerusalem; not China or the Americas.
    for (const sid of ['rome', 'constantinople', 'jerusalem', 'santiago', 'london'])
      expect(knows(s, 'leon', sid)).toBe(true);
    for (const sid of ['kaifeng', 'nara', 'cholula', 'tiwanaku', 'tongatapu'])
      expect(knows(s, 'leon', sid)).toBe(false);
    // Song China: East Asia, Tibet, the Silk Road; not Europe.
    for (const sid of ['kaifeng', 'nara', 'lhasa', 'samarkand'])
      expect(knows(s, 'song', sid)).toBe(true);
    for (const sid of ['london', 'rome', 'cholula']) expect(knows(s, 'song', sid)).toBe(false);
    // Hajj: Ghana knows Mecca.
    expect(knows(s, 'ghana', 'mecca')).toBe(true);
    // The Norse know Vínland; nobody else in the Old World does.
    expect(knows(s, 'denmark', 'leifsbudir')).toBe(true);
    expect(knows(s, 'leon', 'leifsbudir')).toBe(false);
    // The Toltecs know Mesoamerica, not the Andes or the Old World.
    expect(knows(s, 'toltec', 'cholula')).toBe(true);
    expect(knows(s, 'toltec', 'tiwanaku')).toBe(false);
    expect(knows(s, 'toltec', 'rome')).toBe(false);
  });

  it('keeps the Americas and the Old World unknown to each other (the Norse in Vínland apart)', () => {
    const americas = new Set(['mesoamerica', 'andes', 'americas_oceania']);
    const groupOf = (f: string) => {
      const c = world.factions[f]!.culture;
      return world.cultures[c]?.group ?? c;
    };
    for (const f of sortedIds(s.knowledge!)) {
      const american = americas.has(groupOf(f)) && world.factions[f]!.culture !== 'polynesian';
      const norse = groupOf(f) === 'norse_gaelic';
      for (const sid of sortedIds(s.settlements)) {
        if (!knows(s, f, sid)) continue;
        const west = lon(sid) < -30 && lon(sid) > -170;
        if (american) expect(west, `${f} knows ${sid}`).toBe(true);
        else if (!norse && world.factions[f]!.culture !== 'polynesian')
          expect(west, `${f} knows ${sid}`).toBe(false);
      }
    }
  });

  it('teaches a realm the land its army sees', () => {
    const tile = world.settlementTile['cholula']!;
    const army = { ...Object.values(s.armies)[0]!, id: 'army_scout', owner: 'leon', tile };
    const scouted = learnFromSight(world, { ...s, armies: { ...s.armies, army_scout: army } });
    expect(knows(s, 'leon', 'cholula')).toBe(false);
    expect(knows(scouted, 'leon', 'cholula')).toBe(true);
    // Only León learns; and the same again gives the same.
    expect(scouted.knowledge!['song']).toBe(s.knowledge!['song']);
    expect(learnFromSight(world, scouted)).toBe(scouted);
  });

  it('hands over everything each side knows when maps are traded', () => {
    const traded = shareKnowledge(world, s, 'leon', 'song');
    for (const f of ['leon', 'song']) {
      expect(knows(traded, f, 'kaifeng')).toBe(true);
      expect(knows(traded, f, 'santiago')).toBe(true);
    }
    expect(knows(traded, 'leon', 'cholula')).toBe(false);
  });

  it('teaches both sides of the Atlantic about each other when contact comes', () => {
    const crossed: GameState = {
      ...s,
      meta: { ...s.meta, turn: 640 },
      history: { ...s.history, flags: [...s.history.flags, 'crossed:atlantic:leon'] },
    };
    // The voyagers reach the islands (all independent in 1000); the Mesoamerican realms hear of them.
    expect(realmsInArea(world, crossed, 'caribbean')).toEqual([]);
    const hearers = realmsInArea(world, crossed, 'mesoamerica');
    expect(hearers).toContain('toltec');
    const islandTown = 'magua';
    expect(knows(crossed, 'leon', islandTown)).toBe(false);
    expect(knows(crossed, hearers[0]!, 'santiago')).toBe(false);
    const fired = fireWorldEvent(
      world,
      crossed,
      world.worldEvents['atlantic_contact']!,
      seedRng(1),
    ).state;
    expect(knows(fired, 'leon', islandTown)).toBe(true);
    expect(knows(fired, hearers[0]!, 'santiago')).toBe(true);
    // (Diplomatic contact still needs reach; knowing of León is the knowledge's part.)
    expect(knowsRealm(world, fired, 'toltec', 'leon')).toBe(true);
    expect(knowsRealm(world, crossed, 'toltec', 'leon')).toBe(false);
  });

  it('allows no contact with realms a realm has never heard of', () => {
    expect(contactsOf(world, s, 'leon')).not.toContain('song');
    const traded = shareKnowledge(world, s, 'leon', 'song');
    expect(knowsTile(world, traded, 'leon', world.settlementTile['kaifeng']!)).toBe(true);
  });

  /**
   * Speed pass 5: whom a realm reaches is remembered by the register of towns, but what it knows of
   * the world counts too. Here nothing happens to any town in between. Córdoba's harbours reach
   * Denmark, but neither has heard of the other; the dukes of Aquitaine know both.
   */
  describe('contact follows what a realm knows at once, with the same towns', () => {
    /** The same game with nothing remembered of its towns: every answer is worked out afresh. */
    const fresh = (st: GameState): GameState => ({ ...st, settlements: { ...st.settlements } });
    const everyone = (st: GameState) =>
      sortedIds(st.factions).map((f) => `${f}: ${contactsOf(world, st, f).join(' ')}`);
    const pays = (from: string) => ({ kind: 'payment' as const, from, amount: 300, years: 0 });

    /** `from` trades maps with `to` and pays for it. */
    const trade = (st: GameState, from: string, to: string): GameState => {
      const r = applyCommands(world, st, [
        {
          type: 'ProposeDeal',
          factionId: from,
          target: to,
          items: [{ kind: 'mapInfo' }, pays(from)],
        },
      ]);
      expect(r.events.map((e) => e.type)).toEqual(['DealAccepted']);
      expect(r.state.settlements).toBe(st.settlements);
      return r.state;
    };
    const mayDeal = (st: GameState, from: string, to: string) =>
      validateCommand(world, st, {
        type: 'ProposeDeal',
        factionId: from,
        target: to,
        items: [pays(from)],
      });

    const meets = (st: GameState, from: string, to: string) => {
      expect(contactsOf(world, st, 'cordoba')).not.toContain('denmark');
      expect(mayDeal(st, 'cordoba', 'denmark')).toBe('you have no contact with that realm');
      expect(everyone(st)).toEqual(everyone(fresh(st)));
      const after = trade(st, from, to);
      expect(contactsOf(world, after, 'cordoba')).toContain('denmark');
      expect(contactsOf(world, after, 'denmark')).toContain('cordoba');
      expect(mayDeal(after, 'cordoba', 'denmark')).toBeNull();
      expect(everyone(after)).toEqual(everyone(fresh(after)));
      // The game as it was before the trade still gets its own answer, and then the later one.
      expect(contactsOf(world, st, 'cordoba')).not.toContain('denmark');
      expect(contactsOf(world, after, 'cordoba')).toContain('denmark');
    };

    it('for a player who trades maps', () => {
      meets(start(true, 'cordoba'), 'cordoba', 'aquitaine');
    });

    it('for a computer realm, as a player’s partner and among its own kind', () => {
      meets(start(true, 'aquitaine'), 'aquitaine', 'cordoba');
      meets(start(true), 'cordoba', 'aquitaine');
    });

    it('for a realm whose own people have seen the land', () => {
      const army = Object.values(s.armies)[0]!;
      const tile = world.settlementTile['roskilde']!;
      const scout = { ...army, id: 'army_scout', owner: 'cordoba', tile };
      const st = { ...s, armies: { ...s.armies, army_scout: scout } };
      expect(contactsOf(world, st, 'cordoba')).not.toContain('denmark');
      const seen = learnFromSight(world, st);
      expect(contactsOf(world, seen, 'cordoba')).toContain('denmark');
      expect(everyone(seen)).toEqual(everyone(fresh(seen)));
    });
  });

  it('keeps the computer to towns it knows, and replays exactly', () => {
    const settings = aiSettingsFrom(data.balance);
    const military = militarySettingsFrom(data.balance);
    const court = courtSettingsFrom(data.balance);
    const diplomacy = diplomacySettingsFrom(data.balance);
    const run = () => {
      let st = s;
      const bad: string[] = [];
      for (let t = 0; t < 12; t++) {
        const before = st;
        const res = playTurn(
          world,
          st,
          [{ type: 'EndTurn', playerId: 'p1' }],
          settings,
          undefined,
          military,
          court,
          diplomacy,
        );
        for (const e of res.events) {
          if (e.type === 'SiegeBegun' && !knows(before, e.by, e.settlementId))
            bad.push(`${e.by} besieged unknown ${e.settlementId}`);
          if (e.type === 'WarDeclared') {
            const ev = e as unknown as { by: string; target: string };
            if (!contactsOf(world, before, ev.by).includes(ev.target) && !before.knowledge)
              bad.push(`${ev.by} declared war on unknown ${ev.target}`);
          }
        }
        st = res.state;
      }
      return { st, bad };
    };
    const a = run();
    expect(a.bad).toEqual([]);
    // (The second game runs as players run it, without the checks on remembered answers.)
    expect(withoutChecks(run).st).toEqual(a.st);
    // Knowledge only grows.
    for (const f of sortedIds(s.knowledge!))
      for (const sid of ['rome', 'kaifeng', 'mecca'])
        if (knows(s, f, sid)) expect(knows(a.st, f, sid)).toBe(true);
  });
});
