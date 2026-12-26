/**
 * Phase 18d views for the worker: what divides the faithful (holy wars, movements, the schism,
 * claimants, other faiths, the crown's own faith), for the Religion window and its cards.
 * Reads the state; never changes it. Numbers shown come from the rules, never from the text.
 */
import {
  askedBy,
  callPrice,
  counterTarget,
  dateOfTurn,
  effectiveAttrs,
  FAITH_POLICIES,
  faithOf,
  follows,
  fortifyPrice,
  isSanctionedTarget,
  leaderOf,
  MOVEMENT_ANSWERS,
  movementCauses,
  movementDef,
  movementOrder,
  newRealmFor,
  policyTo,
  realmFaith,
  realmShares,
  religionOf,
  rulingCost,
  rulingReady,
  settlementsOf,
  sortedIds,
  stableIds,
  truceRivals,
  turnsForYears,
  validateCommand,
  volunteersOf,
  LATIN,
  ORTHODOX,
  type GameState,
  type RulingKind,
  type SanctionedWar,
  type World,
} from '@anno/sim';
import type { RulingChoiceView, RulingRowView, RulingSectionView, Say, StoryView } from '@anno/ui';
import { factionById, religionById, settlementById } from './staticData.ts';

const town = (id: string) => settlementById.get(id)?.name ?? id;
const realm = (id: string) => factionById.get(id)?.name ?? id;
const faithName = (id: string) => religionById.get(id)?.name ?? id;
const yearOf = (s: GameState, turn = s.meta.turn) =>
  dateOfTurn(turn, s.meta.pacing, s.meta.startYear).year;
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
/** Basis points as a signed percentage, to one decimal where it matters. */
const pct = (bp: number) => {
  const tenths = Math.trunc(Math.abs(bp) / 10);
  const text = tenths % 10 ? `${Math.trunc(tenths / 10)}.${tenths % 10}` : `${tenths / 10}`;
  return `${bp < 0 && tenths ? '−' : bp > 0 && tenths ? '+' : ''}${text}%`;
};
const MAX_LISTED = 6;
const list = (ids: readonly string[]) =>
  ids.length > MAX_LISTED
    ? `${ids.slice(0, MAX_LISTED).map(realm).join(', ')} +${ids.length - MAX_LISTED}`
    : ids.map(realm).join(', ');
const callerName = (world: World, id: string) =>
  world.authorities.find((a) => a.id === id)?.name ?? realm(id);

/** Which cooldown a ruling runs on, for "again from {year}". */
const cooldownKey = (ruling: string, target: string): string | null =>
  ruling === 'movement' ? `movement:${target}` : ruling === 'policy' ? null : ruling;

export function rulingSections(world: World, s: GameState, me: string): RulingSectionView[] {
  const q = world.faith;
  const faith = religionOf(world, s, me)!;
  const rf = realmFaith(s, me);
  const standing = s.factions[me]!.standing ?? 0;
  const mine = settlementsOf(s.settlements, me);

  const choice = (
    ruling: RulingKind,
    target: string,
    pickedChoice: string | null,
    label: string,
    hint: Say | null,
    more: Partial<RulingChoiceView> & { other?: string } = {},
  ): RulingChoiceView => {
    const { other, ...rest } = more;
    const reason = validateCommand(world, s, {
      type: 'FaithRuling',
      factionId: me,
      ruling,
      target,
      ...(pickedChoice ? { choice: pickedChoice } : {}),
      ...(other ? { other } : {}),
    });
    let ready = 0;
    if (reason === 'too soon to do this again') {
      const key = cooldownKey(ruling, target);
      ready =
        ruling === 'policy'
          ? (rf.policySince[target] ?? 0) + turnsForYears(q.policyYears, s.meta.pacing)
          : ruling === 'convert'
            ? (rf.converted?.turn ?? 0) + turnsForYears(q.convertCooldown, s.meta.pacing)
            : key
              ? rulingReady(world, s, me, key)
              : 0;
    }
    return {
      ruling,
      target,
      choice: pickedChoice,
      label: { key: label },
      hint,
      cost: rulingCost(world, s, me, ruling, pickedChoice ?? undefined),
      reason,
      readyYear: ready > s.meta.turn ? yearOf(s, ready) : null,
      on: reason === 'already so',
      pick: null,
      ...rest,
    };
  };

  // ---- Holy wars ----
  const by = (w: SanctionedWar, answer: string) =>
    sortedIds(w.answers).filter((f) => w.answers[f] === answer && s.factions[f]);
  const warRow = (w: SanctionedWar): RulingRowView => {
    const lines: Say[] = [];
    const choices: RulingChoiceView[] = [];
    const def = world.holyCalls.find((c) => c.id === w.call);
    lines.push(
      def
        ? { key: 'rulings.war.reason.history', params: { why: def.reason } }
        : { key: `rulings.war.reason.${w.reason}`, params: { by: callerName(world, w.by) } },
    );
    if (w.joiners.length)
      lines.push({
        key: 'rulings.war.march',
        params: {
          list: w.joiners.map((f) => `${realm(f)} (${w.score[f] ?? 0})`).join(', '),
        },
      });
    for (const a of ['pay', 'promise', 'refuse'] as const) {
      const who = by(w, a);
      if (who.length) lines.push({ key: `rulings.war.${a}`, params: { list: list(who) } });
    }
    if (w.hostTurn !== null)
      lines.push({ key: 'rulings.war.host', params: { year: yearOf(s, w.hostTurn) } });
    if (w.aside) lines.push({ key: 'rulings.war.aside', params: { town: town(w.aside) } });
    if (w.spoils) {
      const { winner, untilTurn } = w.spoils;
      lines.push({
        key: winner === me ? 'rulings.spoils.mine' : 'rulings.spoils.other',
        params: { who: realm(winner), town: town(w.target), year: yearOf(s, untilTurn) },
      });
      if (winner === me) {
        const others = askedBy(world, s, w).filter((f) => f !== me);
        const heir = newRealmFor(world, s, w);
        choices.push(
          choice('spoils', w.id, 'keep', 'rulings.spoils.keep', {
            key: 'rulings.spoils.keep.hint',
          }),
        );
        if (heir)
          choices.push(
            choice('spoils', w.id, 'newRealm', 'rulings.spoils.newRealm', {
              key: 'rulings.spoils.newRealm.hint',
              params: { realm: realm(heir), n: signed(q.spoilsStanding[0]!) },
            }),
          );
        if (others.length)
          choices.push(
            choice(
              'spoils',
              w.id,
              'give',
              'rulings.spoils.give',
              { key: 'rulings.spoils.give.hint', params: { n: signed(q.spoilsStanding[0]!) } },
              {
                other: others[0]!,
                pick: { what: 'other', options: others.map((id) => ({ id, name: realm(id) })) },
              },
            ),
          );
        choices.push(
          choice('spoils', w.id, 'return', 'rulings.spoils.return', {
            key: 'rulings.spoils.return.hint',
            params: { who: realm(w.spoils.formerOwner), n: signed(q.spoilsStanding[1]!) },
          }),
        );
      }
    } else if (w.targetOwner === me) {
      choices.push(
        choice(
          'defend',
          w.id,
          'fortify',
          'rulings.defend.fortify',
          { key: 'rulings.defend.fortify.hint', params: { n: q.fortifyUnits } },
          { cost: fortifyPrice(world, s, me) },
        ),
      );
      const rivals = truceRivals(world, s, me, w);
      if (rivals.length)
        choices.push(
          choice(
            'defend',
            w.id,
            'truce',
            'rulings.defend.truce',
            { key: 'rulings.defend.truce.hint', params: { pct: Math.trunc(q.truceBp / 100) } },
            {
              other: rivals[0]!,
              pick: { what: 'other', options: rivals.map((id) => ({ id, name: realm(id) })) },
            },
          ),
        );
      const fought = w.joiners.some((x) => (w.score[x] ?? 0) > 0);
      choices.push(
        choice('defend', w.id, 'negotiate', 'rulings.defend.negotiate', {
          key: 'rulings.defend.negotiate.hint',
          params: { pct: Math.trunc((q.settleBp[0]! + (fought ? 0 : q.settleBp[1]!)) / 100) },
        }),
      );
      const goal = counterTarget(world, s, me, w);
      choices.push(
        choice('defend', w.id, 'counter', 'rulings.defend.counter', {
          key: goal ? 'rulings.defend.counter.hint' : 'rulings.defend.counter.none',
          params: { town: goal ? town(goal) : '' },
        }),
      );
    } else if (w.religion === faith) {
      const joinReason = validateCommand(world, s, {
        type: 'JoinSanctionedWar',
        factionId: me,
        warId: w.id,
      });
      const plain = {
        cost: 0,
        readyYear: null,
        on: false,
        pick: null,
        target: w.id,
        choice: null,
      };
      if (w.joiners.includes(me))
        choices.push({
          ...plain,
          ruling: 'leave',
          label: { key: 'sanctioned.leave' },
          hint: { key: 'sanctioned.leaveHint' },
          reason: null,
        });
      else {
        const answered = w.answers[me];
        choices.push({
          ...plain,
          ruling: 'join',
          label: { key: 'rulings.answer.join' },
          hint: joinHint(world, s, me, w),
          reason: joinReason,
        });
        for (const a of ['pay', 'promise', 'refuse'] as const) {
          const c = choice('answerCall', w.id, a, `rulings.answer.${a}`, answerHint(world, a));
          choices.push({
            ...c,
            cost: a === 'pay' ? callPrice(world, s, me) : 0,
            on: answered === a,
          });
        }
      }
    }
    return {
      id: w.id,
      title: {
        key: 'rulings.war.title',
        params: {
          by: callerName(world, w.by),
          town: town(w.target),
          owner: w.targetOwner === 'independent' ? '' : realm(w.targetOwner),
          year: yearOf(s, w.endsTurn),
        },
      },
      lines,
      choices,
    };
  };
  const wars = s.sanctionedWars
    .filter(
      (w) =>
        w.religion === faith ||
        w.targetOwner === me ||
        w.joiners.some((j) => s.wars.includes([j, me].sort().join('|'))),
    )
    .map(warRow);
  // A new one: asked of the leader of the faith, or called by a very pious ruler himself.
  const goals = () => {
    const near = new Set<string>();
    for (const id of mine) for (const n of world.neighbours[id] ?? []) near.add(n);
    for (const w of world.holySites)
      if (w.faiths.includes(faith) && s.settlements[w.settlement]) near.add(w.settlement);
    return [...near]
      .filter((id) => s.settlements[id]!.owner !== me && isSanctionedTarget(world, s, faith, id))
      .map((id) => ({ id, name: town(id) }))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : 1));
  };
  const led = leaderOf(world, s, me);
  if (led && led.office.holder !== me) {
    const options = goals();
    const chance = Math.max(0, Math.min(9000, q.petitionBp[0]! + q.petitionBp[1]! * standing));
    if (options.length)
      wars.push({
        id: 'petition',
        title: { key: 'rulings.petition' },
        lines: [],
        choices: [
          choice(
            'petition',
            options[0]!.id,
            null,
            'rulings.petition.do',
            {
              key: 'rulings.petition.hint',
              params: {
                leader: `${led.office.title ?? ''} ${led.leader.name}`.trim(),
                pct: Math.trunc(chance / 100),
              },
            },
            { pick: { what: 'target', options } },
          ),
        ],
      });
  } else {
    const rid = s.courts[me]?.ruler;
    const pious =
      rid && effectiveAttrs(world, s.characters[rid]!).piety >= world.religion.rulerPietyToCall;
    const options = pious ? goals() : [];
    if (options.length)
      wars.push({
        id: 'declare',
        title: { key: 'rulings.declare' },
        lines: [],
        choices: [
          {
            ruling: 'declare',
            target: options[0]!.id,
            choice: null,
            label: { key: 'sanctioned.declareGo' },
            hint: { key: 'rulings.declare.hint' },
            cost: 0,
            reason: validateCommand(world, s, {
              type: 'DeclareSanctionedWar',
              factionId: me,
              settlementId: options[0]!.id,
            }),
            readyYear: null,
            on: false,
            pick: { what: 'target', options },
          },
        ],
      });
  }

  // ---- Movements that have reached these lands ----
  const movements: RulingRowView[] = [];
  for (const m of faithOf(s).movements) {
    const d = movementDef(world, m.id);
    const here = sortedIds(m.towns)
      .filter((x) => s.settlements[x]?.owner === me)
      .sort((a, b) => m.towns[b]! - m.towns[a]! || (a < b ? -1 : 1));
    if (!d || m.broken || !here.length) continue;
    const top = here[0]!;
    const causes = movementCauses(world, s, top);
    const lines: Say[] = [
      { key: 'rulings.say', params: { text: d.text } },
      {
        key: 'rulings.movement.towns',
        params: {
          list: here
            .slice(0, 5)
            .map((x) => `${town(x)} ${m.towns[x]}%`)
            .join(', '),
          order: pct(movementOrder(world, s, m, top)),
          town: town(top),
        },
      },
    ];
    for (const c of causes) lines.push({ key: `rulings.cause.${c}`, params: { town: town(top) } });
    if (d.breaksAway && yearOf(s) >= q.breakYear - 30)
      lines.push({ key: 'rulings.movement.break', params: { n: q.breakTowns } });
    movements.push({
      id: m.id,
      title: { key: 'rulings.say', params: { text: d.name } },
      lines,
      choices: MOVEMENT_ANSWERS.map((a) =>
        choice('movement', m.id, a, `rulings.movement.${a}`, movementHint(world, d.kind, a)),
      ),
    });
  }

  // ---- Rome and Constantinople ----
  const schism: RulingRowView[] = [];
  if (faith === LATIN || faith === ORTHODOX) {
    const { broken, tension } = faithOf(s).schism;
    const level = broken
      ? 'broken'
      : tension < 40
        ? 'calm'
        : tension < q.schismBreakAt
          ? 'strained'
          : 'brink';
    schism.push({
      id: 'schism',
      title: { key: `rulings.schism.${level}` },
      lines: [{ key: 'rulings.schism.now', params: { n: tension, at: q.schismBreakAt } }].filter(
        () => !broken,
      ),
      choices: broken
        ? [
            choice('schism', 'churches', 'union', 'rulings.schism.union', {
              key: 'rulings.schism.union.hint',
              params: {
                pct: Math.trunc(
                  Math.max(0, Math.min(9000, q.unionBp[0]! + q.unionBp[1]! * standing)) / 100,
                ),
              },
            }),
          ]
        : [
            choice('schism', 'churches', 'soften', 'rulings.schism.soften', {
              key: 'rulings.schism.soften.hint',
              params: { n: q.schismShift, st: signed(-2) },
            }),
            choice('schism', 'churches', 'worsen', 'rulings.schism.worsen', {
              key: 'rulings.schism.worsen.hint',
              params: { n: q.schismShift, st: signed(2) },
            }),
          ],
    });
  }

  // ---- Who is the true leader ----
  const claimants: RulingRowView[] = [];
  for (const office of world.authorities) {
    const rivals = faithOf(s).rivals[office.id] ?? [];
    const holder = faithOf(s).leaders[office.id];
    if (!rivals.length || !holder || !follows(world, s, office, me)) continue;
    const backers = (id: string | null) =>
      stableIds(s.factions).filter(
        (f) =>
          follows(world, s, office, f) &&
          settlementsOf(s.settlements, f).length > 0 &&
          (realmFaith(s, f).recognises ?? null) === id,
      );
    const names: Say[] = [
      {
        key: 'rulings.claimant.seat',
        params: {
          who: `${office.title ?? ''} ${holder.name}`.trim(),
          town: town(holder.seat),
          list: list(backers(null)),
        },
      },
      ...rivals.map((r) => ({
        key: 'rulings.claimant.rival',
        params: {
          who: `${r.title} ${r.leader.name}`,
          town: town(r.leader.seat),
          list: list(backers(r.id)),
        },
      })),
    ];
    const cost = { key: 'rulings.claimant.hint', params: { pct: q.switchStanding } };
    const seat = choice('recognise', office.id, 'seat', 'rulings.claimant.choose', cost);
    const options = [
      {
        ...seat,
        label: { key: 'rulings.claimant.choose', params: { who: holder.name } },
        on: rf.recognises === null,
      },
      ...rivals.map((r) => ({
        ...choice('recognise', office.id, r.id, 'rulings.claimant.choose', cost),
        label: { key: 'rulings.claimant.choose', params: { who: r.leader.name } },
      })),
    ];
    claimants.push({
      id: office.id,
      title: { key: 'rulings.claimant.title', params: { office: office.name } },
      lines: names,
      choices: [
        ...(office.holder === me ? [] : options),
        choice('council', office.id, null, 'rulings.council', {
          key: 'rulings.council.hint',
          params: {
            pct: Math.trunc(
              Math.max(500, Math.min(9000, q.councilBp[0]! + q.councilBp[1]! * standing)) / 100,
            ),
          },
        }),
      ],
    });
  }

  // ---- People of other faiths ----
  const shares = realmShares(s, me);
  const policies: RulingRowView[] = shares
    .filter((x) => x.faith !== faith && (x.share >= 100 || rf.policies[x.faith]))
    .map((x) => {
      const lines: Say[] = [
        {
          key: `rulings.policy.now.${policyTo(s, me, x.faith)}`,
          params: { faith: faithName(x.faith) },
        },
      ];
      const until = rf.wronged[x.faith] ?? 0;
      if (until > s.meta.turn && policyTo(s, me, x.faith) !== 'pressed')
        lines.push({ key: 'rulings.policy.wronged', params: { year: yearOf(s, until) } });
      return {
        id: x.faith,
        title: {
          key: 'rulings.policy.title',
          params: { faith: faithName(x.faith), pct: Math.max(1, Math.trunc(x.share / 100)) },
        },
        lines,
        choices: FAITH_POLICIES.map((p, i) =>
          choice('policy', x.faith, p, `rulings.policy.${p}`, {
            key: `rulings.policy.${p}.hint`,
            params: {
              order: pct(q.policyOrderBp[i]!),
              tax: pct(q.policyTaxBp[i]!),
              learning: pct(q.policyLearningBp[i]!),
              years: q.wrongYears,
              st: signed(q.policyStanding[i] ?? 0),
            },
          }),
        ),
      };
    });

  // ---- The crown's own faith ----
  const convert: RulingRowView[] = world.authorities.some((a) => a.holder === me)
    ? []
    : shares
        .filter((x) => x.faith !== faith && x.share >= Math.trunc(q.convertShareBp / 2))
        .map((x) => ({
          id: `convert-${x.faith}`,
          title: {
            key: 'rulings.convert.title',
            params: { faith: faithName(x.faith), pct: Math.trunc(x.share / 100) },
          },
          lines: [
            {
              key: 'rulings.convert.price',
              params: {
                order: pct(-q.convertOrderBp),
                years: q.convertYears,
                rep: q.convertReputation,
              },
            },
          ],
          choices: [
            choice('convert', x.faith, null, 'rulings.convert.do', {
              key: 'rulings.convert.hint',
              params: { need: Math.trunc(q.convertShareBp / 100) },
            }),
          ],
        }));

  return [
    { id: 'wars', rows: wars },
    { id: 'movements', rows: movements },
    { id: 'claimants', rows: claimants },
    { id: 'schism', rows: schism },
    { id: 'policies', rows: policies },
    { id: 'convert', rows: convert },
  ];
}

const joinHint = (world: World, s: GameState, me: string, w: SanctionedWar): Say => ({
  key: w.targetOwner === 'independent' ? 'rulings.answer.join.free' : 'rulings.answer.join.hint',
  params: {
    n: volunteersOf(world, s, me),
    who: realm(w.targetOwner),
    st: signed(world.religion.standingJoin),
  },
});
function answerHint(world: World, a: 'pay' | 'promise' | 'refuse'): Say {
  const q = world.faith;
  return {
    key: `rulings.answer.${a}.hint`,
    params: {
      st: signed(
        a === 'pay' ? q.payStanding : a === 'promise' ? q.promiseStanding[0]! : -q.refuseStanding,
      ),
      years: q.promiseYears,
      broken: signed(-q.promiseStanding[1]!),
    },
  };
}
function movementHint(world: World, kind: string, a: (typeof MOVEMENT_ANSWERS)[number]): Say {
  const q = world.faith;
  const by = q.movementStanding[MOVEMENT_ANSWERS.indexOf(a)] ?? 0;
  const troubled = kind === 'dissent' || kind === 'doctrine';
  return {
    key: `rulings.movement.${a}.hint`,
    params: { st: signed(troubled ? by : Math.max(0, -by)), rep: q.suppressReputation },
  };
}

type Card = StoryView & { weight: 'mine' | 'important' | 'all' };

/** What a card's button sends: the rulings the window offers, by the card's key. */
export function rulingCards(world: World, s: GameState, me: string): Card[] {
  const out: Card[] = [];
  const q = world.faith;
  const faith = religionOf(world, s, me)!;
  const year = yearOf(s);
  const sections = new Map(rulingSections(world, s, me).map((x) => [x.id, x.rows]));
  const row = (id: RulingSectionView['id'], key: string) =>
    sections.get(id)?.find((r) => r.id === key);
  const fromRow = (r: RulingRowView | undefined, only: (c: RulingChoiceView) => boolean) =>
    (r?.choices ?? []).filter(only).map((c) => ({
      id: c.choice ?? c.ruling,
      label: `@${c.label.key}`,
      disabled: c.reason !== null,
      effects: [
        ...(c.hint ? [{ key: c.hint.key, params: c.hint.params ?? {} }] : []),
        ...(c.cost > 0 ? [{ key: 'religion.coin', params: { n: c.cost } }] : []),
      ],
    }));
  for (const w of s.sanctionedWars) {
    const r = row('wars', w.id);
    if (!r) continue;
    const def = world.holyCalls.find((c) => c.id === w.call);
    const params = {
      by: callerName(world, w.by),
      town: town(w.target),
      owner: w.targetOwner === 'independent' ? '' : realm(w.targetOwner),
      faith: faithName(w.religion),
      term: world.authorities.find((a) => a.id === w.by)?.callTerm ?? '',
      why: def?.reason ?? '',
      year: yearOf(s, w.endsTurn),
    };
    if (w.spoils) {
      if (w.spoils.winner === me)
        out.push({
          key: `faith:spoils:${w.id}`,
          weight: 'mine',
          picture: null,
          title: '@rulingCard.spoils.title',
          text: '@rulingCard.spoils.text',
          params,
          turnsLeft: Math.max(0, w.spoils.untilTurn - s.meta.turn),
          choices: fromRow(r, (c) => c.pick === null && c.reason === null),
        });
      continue;
    }
    if (w.targetOwner === me) {
      if (w.defences.length) continue;
      out.push({
        key: `faith:defend:${w.id}`,
        weight: 'mine',
        picture: null,
        title: '@rulingCard.defend.title',
        text: '@rulingCard.defend.text',
        params,
        turnsLeft: Math.max(0, (w.hostTurn ?? w.endsTurn) - s.meta.turn),
        choices: fromRow(r, (c) => c.pick === null && c.reason === null),
      });
      continue;
    }
    if (w.religion !== faith || w.answers[me] || w.joiners.includes(me) || w.left.includes(me))
      continue;
    const deadline = w.declaredTurn + turnsForYears(q.answerYears, s.meta.pacing);
    if (deadline < s.meta.turn) continue;
    // Those nearest the goal, or already fighting its holder, are likeliest to march.
    const near = new Set((world.neighbours[w.target] ?? []).map((n) => s.settlements[n]?.owner));
    const likely = askedBy(world, s, w).filter(
      (f) =>
        f !== me &&
        (w.joiners.includes(f) ||
          near.has(f) ||
          s.wars.includes([f, w.targetOwner].sort().join('|'))),
    );
    out.push({
      key: `faith:call:${w.id}`,
      weight: 'mine',
      picture: null,
      title: '@rulingCard.call.title',
      text: def
        ? '@rulingCard.call.text.history'
        : `@rulingCard.call.text.${params.owner ? 'held' : 'free'}`,
      params,
      note: likely.length
        ? { key: 'rulingCard.call.likely', params: { list: list(likely) } }
        : null,
      turnsLeft: Math.max(0, deadline - s.meta.turn),
      choices: fromRow(r, () => true),
    });
  }
  for (const m of faithOf(s).movements) {
    const r = row('movements', m.id);
    if (!r || m.answers[me]) continue;
    const d = movementDef(world, m.id)!;
    const here = sortedIds(m.towns).find((x) => s.settlements[x]?.owner === me)!;
    out.push({
      key: `faith:movement:${m.id}`,
      weight: 'mine',
      picture: null,
      title: '@rulings.say',
      text: '@rulingCard.movement.text',
      params: { text: d.name, story: d.text, town: town(here), faith: faithName(d.religion) },
      note: null,
      turnsLeft: 0,
      choices: fromRow(r, () => true),
    });
  }
  for (const office of world.authorities)
    for (const rival of faithOf(s).rivals[office.id] ?? []) {
      const r = row('claimants', office.id);
      const def = world.claimants.find((c) => c.id === rival.id);
      if (!r || def?.atStart || rival.leader.nth > 0 || office.holder === me) continue;
      if (year > rival.leader.sinceYear + 1 || realmFaith(s, me).recognises === rival.id) continue;
      out.push({
        key: `faith:rival:${office.id}:${rival.id}`,
        weight: 'mine',
        picture: null,
        title: '@rulingCard.rival.title',
        text: '@rulingCard.rival.text',
        params: {
          office: office.name,
          who: `${rival.title} ${rival.leader.name}`,
          rival: rival.leader.name,
          holder: faithOf(s).leaders[office.id]?.name ?? '',
          town: town(rival.leader.seat),
        },
        turnsLeft: 0,
        choices: fromRow(r, (c) => c.choice === rival.id || c.ruling === 'council').map((c) =>
          c.id === rival.id ? { ...c, label: '@rulingCard.rival.recognise' } : c,
        ),
      });
    }
  return out;
}

/** One line about the realm's religious life for the end of the campaign; the most telling first. */
export function faithLegacy(world: World, s: GameState, me: string): Say | null {
  if (!s.factions[me] || !settlementsOf(s.settlements, me).length) return null;
  const rf = realmFaith(s, me);
  const faith = religionOf(world, s, me)!;
  const kept = sortedIds(rf.policies).filter((x) => rf.policies[x] === 'protected');
  const site = world.holySites
    .filter(
      (x) => x.rank >= 3 && s.settlements[x.settlement]?.owner === me && !faithOf(s).damage[x.id],
    )
    .sort((a, b) => (a.id < b.id ? -1 : 1))[0];
  const adopted = faithOf(s).movements.find((m) => m.answers[me] === 'adopt');
  const standing = s.factions[me]!.standing ?? 0;
  if (rf.converted) return { key: 'end.legacy.converted', params: { faith: faithName(faith) } };
  if (site) return { key: 'end.legacy.site', params: { site: site.name } };
  if (kept.length)
    return { key: 'end.legacy.protected', params: { faiths: kept.map(faithName).join(', ') } };
  if (
    sortedIds(rf.policies).some((x) => rf.policies[x] === 'pressed') ||
    sortedIds(rf.wronged).length
  )
    return { key: 'end.legacy.pressed' };
  if (adopted)
    return {
      key: 'end.legacy.movement',
      params: { name: movementDef(world, adopted.id)?.name ?? adopted.id },
    };
  if (rf.censure > 0) return { key: 'end.legacy.censured' };
  if (standing >= 60) return { key: 'end.legacy.honoured' };
  return null;
}
