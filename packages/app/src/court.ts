/** Turns family, trait and agent events into turn-summary lines (Phase 4). */
import type { GameEvent } from '@anno/sim';
import { t, type SummaryLineView } from '@anno/ui';
import { factionById } from './staticData.ts';
import type { EventLabels } from './worker.ts';

const factionName = (id: string) =>
  id === 'independent' ? t('settlement.independent') : (factionById.get(id)?.name ?? id);

export function courtLines(
  events: readonly GameEvent[],
  me: string | null,
  labels: EventLabels,
): SummaryLineView[] {
  const name = (id: string | null | undefined) => (id ? (labels.characters[id] ?? id) : '?');
  const lines: SummaryLineView[] = [];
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
          text: t(e.disputed ? 'summary.successionDisputed' : 'summary.succession', {
            name: name(e.to),
            faction: factionName(e.faction),
          }),
        });
        break;
      case 'FactionDestroyed':
        lines.push({
          kind: 'succession',
          mine: e.faction === me,
          text: t('summary.destroyed', { faction: factionName(e.faction) }),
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
      case 'AgentResult':
        if (e.owner === me || e.targetOwner === me)
          lines.push({
            kind: 'agent',
            mine: true,
            text: t('summary.agent', {
              owner: factionName(e.owner),
              kind: t(`agent.kind.${agentKindOf(e.action)}`),
              action: t(`agent.action.${e.action}`, { target: '', building: '' }).trim(),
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

function agentKindOf(action: string): string {
  if (action === 'bribeArmy' || action === 'bribeSettlement') return 'diplomat';
  if (action === 'infiltrate' || action === 'counter') return 'spy';
  if (action === 'assassinate' || action === 'sabotage') return 'assassin';
  return 'merchant';
}
