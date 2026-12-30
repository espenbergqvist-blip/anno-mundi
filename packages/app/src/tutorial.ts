/**
 * The tutorial (Phase 8; brief §10): the first 5 turns as Byzantium on the Mediterranean map.
 * Each turn has a few steps that tick off when the player does them; ending the turn moves on.
 * Display only: nothing here is part of the game state or saves.
 */
export const TUTORIAL_SCENARIO = 'regional_slice';
export const TUTORIAL_FACTION = 'byzantium';
export const TUTORIAL_SEED = 1000;
export const TUTORIAL_TURNS = 5;

export type TutorialSignal =
  | { kind: 'select' }
  /** Troops of a garrison were highlighted. */
  | { kind: 'pick' }
  | { kind: 'command'; type: string }
  | { kind: 'dialog'; id: string };

interface Step {
  id: string;
  /** Game turn (0 = the first) the step belongs to. */
  turn: number;
  done: (s: TutorialSignal) => boolean;
}

const cmd = (type: string) => (s: TutorialSignal) => s.kind === 'command' && s.type === type;
const dialog = (id: string) => (s: TutorialSignal) => s.kind === 'dialog' && s.id === id;

export const STEPS: Step[] = [
  { id: 'select', turn: 0, done: (s) => s.kind === 'select' },
  { id: 'tax', turn: 0, done: cmd('SetTaxRate') },
  { id: 'build', turn: 0, done: cmd('QueueBuilding') },
  { id: 'recruit', turn: 1, done: cmd('RecruitUnit') },
  { id: 'diplomacy', turn: 1, done: dialog('diplomacy') },
  { id: 'form', turn: 2, done: (s) => s.kind === 'pick' },
  { id: 'march', turn: 2, done: cmd('MoveArmy') },
  { id: 'tech', turn: 3, done: dialog('tech') },
  { id: 'encyclopedia', turn: 3, done: dialog('encyclopedia') },
  { id: 'family', turn: 4, done: dialog('family') },
  { id: 'save', turn: 4, done: dialog('save') },
];

export interface TutorialState {
  /** Steps done so far. */
  done: string[];
  hidden: boolean;
}

export const TUTORIAL_START: TutorialState = { done: [], hidden: false };

/** Marks the steps of the current turn that this signal completes. */
export function tutorialSignal(t: TutorialState, turn: number, s: TutorialSignal): TutorialState {
  const add = STEPS.filter((st) => st.turn === turn && !t.done.includes(st.id) && st.done(s)).map(
    (st) => st.id,
  );
  return add.length ? { ...t, done: [...t.done, ...add] } : t;
}

/** The card for this turn: its steps with ticks; null once the tutorial is over. */
export function tutorialView(t: TutorialState, turn: number) {
  if (turn >= TUTORIAL_TURNS)
    return {
      turn,
      total: TUTORIAL_TURNS,
      finished: true,
      steps: [] as { id: string; done: boolean }[],
    };
  const steps = STEPS.filter((s) => s.turn === turn).map((s) => ({
    id: s.id,
    done: t.done.includes(s.id),
  }));
  return { turn, total: TUTORIAL_TURNS, finished: false, steps };
}
