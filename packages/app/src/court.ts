/** Turns family, trait and agent events into turn-summary lines (Phase 4). */
import type { GameEvent } from '@anno/sim';
import { t, type SummaryLineView } from '@anno/ui';
import {
  authorities,
  factionById,
  settlementById,
  stories,
  technologies,
  ambitions,
  faithForms,
  movementDefs,
  religions,
  holySites,
  crises,
  worldEvents,
  eventPictureById,
} from './staticData.ts';
import type { EventLabels } from './worker.ts';

/** How many towns on a policy the turn summary names before it says "and N more". */
const POLICY_TOWNS_LISTED = 6;

const factionName = (id: string) =>
  id === 'independent' ? t('settlement.independent') : (factionById.get(id)?.name ?? id);

const storyById = new Map(stories.map((x) => [x.id, x]));
const worldEventById = new Map(worldEvents.map((x) => [x.id, x]));
const techById = new Map(technologies.map((x) => [x.id, x]));
const officeById = new Map(authorities.map((x) => [x.id, x]));
const siteById = new Map(holySites.map((x) => [x.id, x]));
const figureTitle = (
  faith: string,
  kind: 'preacher' | 'scholar' | 'mystic' | 'healer' | 'reformer',
) => faithForms.find((x) => x.religion === faith)?.figures[kind] ?? kind;
const movementName = (id: string) => movementDefs.find((x) => x.id === id)?.name ?? id;
const faithName = (id: string) => religions.find((x) => x.id === id)?.name ?? id;
const ambitionById = new Map(ambitions.map((x) => [x.id, x]));
const crisisById = new Map(crises.map((x) => [x.id, x]));

export function courtLines(
  events: readonly GameEvent[],
  me: string | null,
  labels: EventLabels,
): SummaryLineView[] {
  const name = (id: string | null | undefined) => (id ? (labels.characters[id] ?? id) : '?');
  // Review B6: name what the agent acted on (a town, a person, an army or another agent).
  const agentTarget = (action: string, id: string, owner: string): string => {
    const town = settlementById.get(id);
    if (town) return town.name;
    if (labels.characters[id]) return labels.characters[id]!;
    if (action === 'bribeArmy') return factionName(owner);
    return t('agent.ofRealm', { owner: factionName(owner) });
  };
  const lines: SummaryLineView[] = [];
  // Phase 15b: what the towns on a policy did. Tax steps are gathered into one line each, and
  // only the first few towns' buildings and recruits are listed, so a large realm's summary stays short.
  const byTown = new Map<string, { policy: string; parts: string[] }>();
  const tax: Record<'taxUp' | 'taxDown', string[]> = { taxUp: [], taxDown: [] };
  let short = false;
  for (const n of labels.policy ?? []) {
    if (n.faction !== me) continue;
    if (n.kind === 'noMoney') {
      short = true;
      continue;
    }
    if (n.kind === 'taxUp' || n.kind === 'taxDown') {
      tax[n.kind].push(n.town);
      continue;
    }
    const entry = byTown.get(n.town) ?? { policy: n.policy, parts: [] };
    entry.parts.push(t(`policy.note.${n.kind}`, { what: n.what }));
    byTown.set(n.town, entry);
  }
  const listed = (towns: string[]) =>
    towns.length <= POLICY_TOWNS_LISTED
      ? towns.join(', ')
      : t('summary.policyMore', {
          list: towns.slice(0, POLICY_TOWNS_LISTED).join(', '),
          n: towns.length - POLICY_TOWNS_LISTED,
        });
  let shown = 0;
  const unlisted: string[] = [];
  for (const [town, entry] of byTown) {
    if (shown >= POLICY_TOWNS_LISTED) {
      unlisted.push(town);
      continue;
    }
    shown++;
    lines.push({
      kind: 'succession',
      mine: true,
      text: t('summary.policyTown', {
        town,
        policy: t(`policy.name.${entry.policy}`),
        actions: entry.parts.join(', '),
      }),
    });
  }
  if (unlisted.length)
    lines.push({
      kind: 'succession',
      mine: true,
      text: t('summary.policyOthers', { n: unlisted.length, list: listed(unlisted) }),
    });
  for (const k of ['taxUp', 'taxDown'] as const)
    if (tax[k].length)
      lines.push({
        kind: 'succession',
        mine: true,
        text: t(`summary.policy_${k}`, { n: tax[k].length, list: listed(tax[k]) }),
      });
  if (short) lines.push({ kind: 'succession', mine: true, text: t('summary.policyShort') });
  for (const e of events) {
    switch (e.type) {
      case 'ChildBorn':
        if (e.faction === me)
          lines.push({
            kind: 'family',
            mine: true,
            text: t('summary.born', { parent: name(e.father), name: name(e.characterId) }),
          });
        break;
      case 'CharacterDied':
        if (e.faction === me)
          lines.push({
            kind: 'family',
            mine: true,
            text: t('summary.died', { name: name(e.characterId), age: e.age }),
          });
        break;
      case 'Married':
        if (e.faction === me)
          lines.push({
            kind: 'family',
            mine: true,
            text: t('summary.married', { name: name(e.characterId), spouse: name(e.spouseId) }),
          });
        break;
      case 'MarriageAnnulled':
        if (e.faction === me)
          lines.push({
            kind: 'family',
            mine: true,
            text: t('summary.annulled', { name: name(e.characterId) }),
          });
        break;
      case 'Succession':
        lines.push({
          kind: 'succession',
          mine: e.faction === me,
          realms: [e.faction],
          text: t(e.disputed ? 'summary.successionDisputed' : 'summary.succession', {
            name: name(e.to),
            faction: factionName(e.faction),
          }),
        });
        break;
      case 'WorldEvent': {
        const ev = worldEventById.get(e.event);
        lines.push({
          kind: 'succession',
          mine: false,
          // World events matter everywhere: always shown under "Near me".
          global: true,
          picture: eventPictureById.get(e.event) ?? null,
          text: t(e.faction ? 'summary.worldEventIn' : 'summary.worldEvent', {
            title: ev?.title ?? e.event,
            text: ev?.text ?? '',
            faction: e.faction ? factionName(e.faction) : '',
          }),
        });
        break;
      }
      case 'RiverFlood':
        if (e.owner === me)
          lines.push({
            kind: 'succession',
            mine: true,
            text: t('summary.riverFlood', {
              name: settlementById.get(e.settlementId)?.name ?? e.settlementId,
              n: e.dead,
            }),
          });
        break;
      case 'PlagueSpread':
        if (e.owner === me)
          lines.push({
            kind: 'succession',
            mine: true,
            text: t('summary.plague', {
              name: settlementById.get(e.settlementId)?.name ?? e.settlementId,
            }),
          });
        break;
      case 'TechAcquired':
        if (e.faction === me)
          lines.push({
            kind: 'succession',
            mine: true,
            text: t(e.how === 'invented' ? 'summary.techInvented' : 'summary.techSpread', {
              tech: techById.get(e.tech)?.name ?? e.tech,
            }),
          });
        break;
      // Phase 15a: ambitions and era crises.
      case 'AmbitionStep': {
        if (e.faction !== me) break;
        const a = ambitionById.get(e.ambition);
        // The last step is announced by AmbitionDone.
        if (a && e.step >= a.steps.length - 1) break;
        lines.push({
          kind: 'succession',
          mine: true,
          text: t('summary.ambitionStep', {
            title: a?.title ?? e.ambition,
            step: a?.steps[e.step]?.title ?? '',
          }),
        });
        break;
      }
      case 'AmbitionDone':
        lines.push({
          kind: 'succession',
          mine: e.faction === me,
          realms: [e.faction],
          text: t(e.faction === me ? 'summary.ambitionDone' : 'summary.ambitionDoneOther', {
            title: ambitionById.get(e.ambition)?.title ?? e.ambition,
            faction: factionName(e.faction),
          }),
        });
        break;
      case 'CrisisWarning': {
        const c = crisisById.get(e.crisis);
        const mine = !!me && (e.threatened.includes(me) || e.called.includes(me));
        lines.push({
          kind: 'succession',
          mine,
          global: true,
          text: t(mine ? 'summary.crisisWarningMine' : 'summary.crisisWarning', {
            title: c?.title ?? e.crisis,
            year: e.outbreakYear,
          }),
        });
        break;
      }
      case 'CrisisPrepared':
        if (e.faction === me && e.byDefault) {
          const c = crisisById.get(e.crisis);
          lines.push({
            kind: 'succession',
            mine: true,
            text: t('summary.crisisDefault', {
              title: c?.title ?? e.crisis,
              choice: c?.choices.find((x) => x.id === e.choice)?.title ?? e.choice,
            }),
          });
        }
        break;
      case 'CrisisEnded': {
        const c = crisisById.get(e.crisis);
        lines.push({
          kind: 'succession',
          mine: false,
          global: true,
          text: t('summary.crisisEnded', { title: c?.title ?? e.crisis, text: c?.aftermath ?? '' }),
        });
        break;
      }
      case 'StoryOffered':
        if (e.faction === me) {
          const ev = storyById.get(e.event);
          lines.push({
            kind: 'succession',
            mine: true,
            text: t('summary.storyOffered', { title: ev?.title ?? e.event }),
          });
        }
        break;
      case 'StoryResolved': {
        // Only your own events that settled by default (your choices you already saw).
        if (e.faction !== me || !e.byDefault) break;
        const ev = storyById.get(e.event);
        lines.push({
          kind: 'succession',
          mine: e.faction === me,
          realms: [e.faction],
          text: t('summary.storyResolved', {
            faction: factionName(e.faction),
            title: ev?.title ?? e.event,
            choice: ev?.choices.find((c) => c.id === e.choice)?.label ?? e.choice,
          }),
        });
        break;
      }
      case 'FactionDestroyed':
        lines.push({
          kind: 'succession',
          mine: e.faction === me,
          realms: [e.faction],
          text: t(e.reason === 'landless' ? 'summary.destroyedLandless' : 'summary.destroyed', {
            faction: factionName(e.faction),
          }),
        });
        break;
      case 'TraitChanged':
        if (e.faction === me)
          lines.push({
            kind: 'trait',
            mine: true,
            text: t(e.level > 0 ? 'summary.trait' : 'summary.traitLost', {
              name: name(e.characterId),
              trait: labels.traits[`${e.trait}:${e.level}`] ?? e.trait,
            }),
          });
        break;
      case 'RetinueJoined':
        if (e.faction === me)
          lines.push({
            kind: 'trait',
            mine: true,
            text: t('summary.retinue', {
              name: name(e.characterId),
              member: labels.retinue[e.retinue] ?? e.retinue,
            }),
          });
        break;
      case 'CaptainNamed':
        if (e.faction === me)
          lines.push({
            kind: 'family',
            mine: true,
            text: t('summary.captain', { name: name(e.characterId) }),
          });
        break;
      case 'RelativeFound':
        if (e.faction === me)
          lines.push({
            kind: 'family',
            mine: true,
            text: t('summary.relative', { name: name(e.characterId) }),
          });
        break;
      // Owner request (26 December 2026): an agent of ours has died of old age.
      case 'AgentRecruited':
        if (e.owner === me)
          lines.push({
            kind: 'agent',
            at: e.settlementId,
            mine: true,
            text: t('summary.agentReady', {
              settlement: settlementById.get(e.settlementId)?.name ?? e.settlementId,
              kind: t(`agent.kind.${e.kind}`).toLowerCase(),
            }),
          });
        break;
      case 'AgentDied':
        if (e.owner === me)
          lines.push({
            kind: 'agent',
            mine: true,
            text: t('summary.agentDied', {
              name: e.name,
              kind: t(`agent.kind.${e.kind}`).toLowerCase(),
              age: e.age,
            }),
          });
        break;
      case 'AgentResult':
        // (A cleric's standing task is done every turn: its panel tells how it goes.)
        if (!e.standing && (e.owner === me || e.targetOwner === me))
          lines.push({
            kind: 'agent',
            mine: true,
            text: t('summary.agent', {
              owner: factionName(e.owner),
              kind: t(`agent.kind.${agentKindOf(e.action)}`),
              action: t(`agent.action.${e.action}`, {
                target: agentTarget(e.action, e.targetId, e.targetOwner),
                building: t('agent.aBuilding'),
              }),
              result: t(
                e.success
                  ? 'summary.agentSuccess'
                  : e.agentLost
                    ? 'summary.agentLost'
                    : 'summary.agentFailure',
              ),
            }),
          });
        break;
      default:
        break;
    }
  }
  return lines;
}

function authorityName(id: string): string {
  return authorities.find((a) => a.id === id)?.name ?? factionName(id);
}

function agentKindOf(action: string): string {
  if (action === 'bribeArmy' || action === 'bribeSettlement') return 'diplomat';
  if (action === 'infiltrate' || action === 'counter') return 'spy';
  if (action === 'assassinate' || action === 'sabotage') return 'assassin';
  if (action === 'calm' || action === 'debate') return 'cleric';
  return 'merchant';
}

/** Summary lines for diplomacy and religion (Phase 5). */
export function diplomacyLines(
  events: readonly GameEvent[],
  me: string | null,
  townName: (id: string) => string,
  /** The faith the crown holds now (it may have changed since the start). */
  myFaith: string | undefined = factionById.get(me ?? '')?.religion,
): SummaryLineView[] {
  const lines: SummaryLineView[] = [];
  const mine = (...fs: string[]) => me !== null && fs.includes(me);
  const about = (...fs: string[]) => ({ mine: mine(...fs), realms: fs });
  for (const e of events) {
    switch (e.type) {
      case 'DealAccepted':
        if (mine(e.from, e.to))
          lines.push({
            kind: 'peace',
            mine: true,
            text: t('summary.dealAccepted', { from: factionName(e.from), to: factionName(e.to) }),
          });
        break;
      case 'OfferReceived':
        if (e.to === me)
          lines.push({
            kind: 'peace',
            mine: true,
            text: t('summary.offer', { from: factionName(e.from) }),
          });
        break;
      case 'TreatyBroken':
        lines.push({
          kind: 'war',
          ...about(e.by, e.with),
          text: t('summary.treatyBroken', {
            by: factionName(e.by),
            with: factionName(e.with),
            treaty: t(`treatyName.${e.treaty}`),
          }),
        });
        break;
      case 'AllyJoined':
        lines.push({
          kind: 'war',
          ...about(e.ally, e.with, e.against),
          text: t('summary.allyJoined', {
            ally: factionName(e.ally),
            with: factionName(e.with),
            against: factionName(e.against),
          }),
        });
        break;
      case 'AllyCalled':
        if (e.ally === me)
          lines.push({
            kind: 'war',
            mine: true,
            text: t('summary.allyCalled', {
              with: factionName(e.with),
              against: factionName(e.against),
            }),
          });
        break;
      case 'PaymentMade':
        if (mine(e.from, e.to))
          lines.push({
            kind: 'income',
            mine: true,
            text: t(e.tribute ? 'summary.tribute' : 'summary.payment', {
              from: factionName(e.from),
              to: factionName(e.to),
              amount: e.amount,
            }),
          });
        break;
      case 'PaymentFailed':
        if (mine(e.from, e.to))
          lines.push({
            kind: 'war',
            mine: true,
            text: t('summary.paymentFailed', { from: factionName(e.from), to: factionName(e.to) }),
          });
        break;
      case 'CeasefireEnded':
        if (mine(e.a, e.b))
          lines.push({
            kind: 'war',
            mine: true,
            text: t('summary.ceasefireEnded', { a: factionName(e.a), b: factionName(e.b) }),
          });
        break;
      // Phase 18b: religious life.
      case 'LeaderChosen': {
        const o = officeById.get(e.office);
        lines.push({
          kind: 'succession',
          mine: factionById.get(me ?? '')?.religion === o?.religion,
          global: true,
          text: t(
            !e.from ? 'summary.leaderFirst' : e.favours ? 'summary.leaderFriend' : 'summary.leader',
            {
              office: o?.name ?? e.office,
              title: o?.title ?? '',
              name: e.name,
              from: e.from,
              realm: e.favours ? factionName(e.favours) : '',
            },
          ),
        });
        break;
      }
      case 'LeaderMoved': {
        const o = officeById.get(e.office);
        lines.push({
          kind: 'succession',
          mine: factionById.get(me ?? '')?.religion === o?.religion,
          global: true,
          text: t(`summary.leaderMoved.${e.status}`, {
            office: o?.name ?? e.office,
            title: o?.title ?? '',
            seat: townName(e.seat),
          }),
        });
        break;
      }
      case 'OfficeEnded':
        lines.push({
          kind: 'succession',
          mine: myFaith === officeById.get(e.office)?.religion,
          global: true,
          text: t('summary.officeEnded', { office: officeById.get(e.office)?.name ?? e.office }),
        });
        break;
      case 'Censured':
      case 'CensureLifted':
        lines.push({
          kind: 'succession',
          mine: e.faction === me,
          realms: [e.faction],
          text: t(e.type === 'Censured' ? `summary.censured.${e.level}` : 'summary.censureLifted', {
            office: officeById.get(e.office)?.name ?? e.office,
            realm: factionName(e.faction),
          }),
        });
        break;
      case 'FigureAppeared':
        if (e.owner === me)
          lines.push({
            kind: 'succession',
            mine: true,
            text: t('summary.figure', {
              name: e.name,
              title: figureTitle(e.faith, e.kind),
              town: townName(e.settlementId),
            }),
          });
        break;
      case 'HolySiteTaken': {
        const site = siteById.get(e.site);
        lines.push({
          kind: 'war',
          mine: mine(e.from, e.to),
          realms: [e.from, e.to],
          global: (site?.rank ?? 1) >= 3,
          text: t(e.sacked ? 'summary.siteSacked' : 'summary.siteTaken', {
            site: site?.name ?? e.site,
            town: townName(e.settlementId),
            realm: factionName(e.to),
          }),
        });
        break;
      }
      case 'RulerReturned':
      case 'RulerLostOnRoad':
        lines.push({
          kind: 'succession',
          mine: e.faction === me,
          realms: [e.faction],
          text: t(e.type === 'RulerReturned' ? 'summary.rulerReturned' : 'summary.rulerIll', {
            realm: factionName(e.faction),
            site: siteById.get(e.site)?.name ?? e.site,
          }),
        });
        break;
      case 'FaithDone':
        // Only what has an uncertain result is told: the rest the player has just ordered.
        if (e.faction === me && (e.action === 'rite' || e.action === 'mediate'))
          lines.push({
            kind: 'succession',
            mine: true,
            text: t(`summary.${e.action}.${e.good ? 'good' : 'bad'}`, {
              who: e.target ? factionName(e.target) : '',
            }),
          });
        break;
      case 'SanctionedWarDeclared':
        lines.push({
          kind: 'war',
          mine: e.targetOwner === me,
          realms: [e.targetOwner],
          text: t('summary.sanctionedDeclared', {
            by: authorityName(e.by),
            target: townName(e.target),
            owner: factionName(e.targetOwner),
          }),
        });
        break;
      case 'SanctionedWarJoined':
        lines.push({
          kind: 'war',
          mine: e.faction === me,
          realms: [e.faction],
          text: t('summary.sanctionedJoined', { faction: factionName(e.faction) }),
        });
        break;
      case 'SanctionedWarLeft':
        lines.push({
          kind: 'war',
          mine: e.faction === me,
          realms: [e.faction],
          text: t('summary.sanctionedLeft', {
            faction: factionName(e.faction),
            deserted: e.deserted,
          }),
        });
        break;
      case 'SanctionedWarEnded':
        lines.push({
          kind: 'war',
          mine: e.winner === me,
          realms: e.winner ? [e.winner] : [],
          text: t(
            e.success
              ? 'summary.sanctionedWon'
              : e.agreed
                ? 'summary.sanctionedAgreed'
                : 'summary.sanctionedFailed',
            {
              winner: factionName(e.winner ?? ''),
              owner: factionName(e.targetOwner),
              target: townName(e.target),
            },
          ),
        });
        if (me && e.shares[me])
          lines.push({
            kind: 'income',
            mine: true,
            text: t('summary.holyShare', { n: e.shares[me]! }),
          });
        break;
      case 'CallAnswered':
        // Silence is told, so that nobody loses standing without knowing why.
        if (e.faction === me && e.answer === 'silent')
          lines.push({ kind: 'war', mine: true, text: t('summary.callSilent') });
        break;
      case 'HolyWarTurned':
        lines.push({
          kind: 'war',
          mine: e.newOwner === me,
          realms: [e.newOwner],
          text: t('summary.holyTurned', { from: townName(e.from), to: townName(e.to) }),
        });
        break;
      case 'HolyWarQuarrel':
        lines.push({
          kind: 'war',
          mine: mine(e.a, e.b),
          realms: [e.a, e.b],
          text: t('summary.holyQuarrel', { a: factionName(e.a), b: factionName(e.b) }),
        });
        break;
      case 'SpoilsSettled':
        lines.push({
          kind: 'war',
          mine: mine(e.faction, e.to ?? ''),
          realms: e.to ? [e.faction, e.to] : [e.faction],
          text: t(`summary.spoils.${e.choice}`, {
            who: factionName(e.faction),
            town: townName(e.settlementId),
            to: factionName(e.to ?? ''),
          }),
        });
        break;
      case 'HolyDefence':
        if (e.faction === me && (e.what === 'truce' || e.what === 'negotiate'))
          lines.push({
            kind: 'war',
            mine: true,
            text: t(`summary.defence.${e.what}.${e.good ? 'good' : 'bad'}`, {
              who: factionName(e.other ?? ''),
            }),
          });
        break;
      case 'RulingDone': {
        const chancy =
          e.ruling === 'petition' ||
          e.ruling === 'council' ||
          (e.ruling === 'schism' && e.choice === 'union');
        // A success has its own message; only a failure needs telling.
        if (e.faction === me && chancy && !e.good)
          lines.push({
            kind: 'succession',
            mine: true,
            text: t(`summary.ruling.${e.ruling}.bad`, { town: townName(e.target) }),
          });
        break;
      }
      case 'MovementBegan':
      case 'MovementSpread':
        if (e.owner === me || (e.type === 'MovementBegan' && e.religion === myFaith))
          lines.push({
            kind: 'succession',
            mine: e.owner === me,
            text: t(e.type === 'MovementBegan' ? 'summary.movementBegan' : 'summary.movementCame', {
              name: movementName(e.movement),
              town: townName(e.settlementId),
            }),
          });
        break;
      case 'MovementBroke':
        lines.push({
          kind: 'succession',
          mine: e.from === myFaith,
          global: true,
          text: t('summary.movementBroke', { name: movementName(e.movement), to: faithName(e.to) }),
        });
        break;
      case 'SchismHealed':
        lines.push({
          kind: 'succession',
          mine: e.by === me,
          global: true,
          text: t('summary.schismHealed', { who: factionName(e.by) }),
        });
        break;
      case 'RivalAppeared':
      case 'RivalryEnded':
        lines.push({
          kind: 'succession',
          mine: e.religion === myFaith,
          global: true,
          text: t(e.type === 'RivalAppeared' ? 'summary.rival' : 'summary.rivalEnded', {
            office: officeById.get(e.office)?.name ?? e.office,
            name: e.name,
            ...(e.type === 'RivalAppeared' ? { title: e.title, town: townName(e.seat) } : {}),
          }),
        });
        break;
      case 'RealmConverted':
        lines.push({
          kind: 'succession',
          mine: e.faction === me,
          realms: [e.faction],
          text: t('summary.converted', {
            realm: factionName(e.faction),
            from: faithName(e.from),
            to: faithName(e.to),
          }),
        });
        break;
      default:
        break;
    }
  }
  return lines;
}
