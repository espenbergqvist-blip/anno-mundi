/** Phase 18d: the order a card about religious life gives when the player chooses. */
import type { Command } from '@anno/sim';
import type { RulingOrder } from '@anno/ui';

/** The order behind a button of the Religion window's rulings. */
export function rulingCommand(o: RulingOrder, me: string): Command {
  if (o.ruling === 'join') return { type: 'JoinSanctionedWar', factionId: me, warId: o.target };
  if (o.ruling === 'leave') return { type: 'LeaveSanctionedWar', factionId: me, warId: o.target };
  if (o.ruling === 'declare')
    return { type: 'DeclareSanctionedWar', factionId: me, settlementId: o.target };
  return {
    type: 'FaithRuling',
    factionId: me,
    ruling: o.ruling as 'policy',
    target: o.target,
    ...(o.choice ? { choice: o.choice } : {}),
    ...(o.other ? { other: o.other } : {}),
  };
}

const RULING: Readonly<Record<string, string>> = {
  call: 'answerCall',
  defend: 'defend',
  spoils: 'spoils',
  movement: 'movement',
};

/** The order behind a card's button, or null when the card is not about religious life. */
export function faithCardCommand(key: string, choice: string, me: string): Command | null {
  const [head, kind = '', target = ''] = key.split(':');
  if (head !== 'faith') return null;
  if (kind === 'figure')
    return {
      type: 'FaithAction',
      factionId: me,
      action: 'figure',
      target,
      answer: choice as 'support',
    };
  const order = { target, choice, other: null };
  if (choice === 'join') return rulingCommand({ ...order, ruling: 'join' }, me);
  if (kind === 'rival')
    return rulingCommand(
      choice === 'council'
        ? { ...order, ruling: 'council', choice: null }
        : { ...order, ruling: 'recognise' },
      me,
    );
  const ruling = RULING[kind];
  return ruling ? rulingCommand({ ...order, ruling }, me) : null;
}
