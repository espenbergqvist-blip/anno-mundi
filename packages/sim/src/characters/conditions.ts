/**
 * A tiny, whitelisted condition language for trait and retinue triggers
 * (DATA_SPEC §11). Parsed once when data loads, never `eval`'d.
 *
 *   expr   := or
 *   or     := and ('||' and)*
 *   and    := cmp ('&&' cmp)*
 *   cmp    := term (('<' | '<=' | '>' | '>=' | '==' | '!=') term)?
 *   term   := number | variable | '(' expr ')' | '!' term
 *   variable := one of the names in CONDITION_VARIABLES (dotted, e.g. settlement.order)
 *
 * Values are integers; a comparison or logical result is 1 (true) or 0 (false).
 */

/** Every variable a condition may read, with what it means. Unknown names fail validation. */
export const CONDITION_VARIABLES: Readonly<Record<string, string>> = {
  age: 'age in years',
  female: '1 for a woman',
  ruler: '1 for the faction ruler',
  heir: '1 for the heir',
  married: '1 if married',
  children: 'number of living children',
  command: 'Command',
  administration: 'Administration',
  piety: 'Piety',
  influence: 'Influence',
  renown: 'Renown (−5 to +5)',
  atWar: '1 if the faction is at war',
  settlements: 'number of settlements the faction holds',
  'governor.order': 'public order of the governed settlement (bp; 10000 = 100%)',
  'governor.taxRate': 'tax rate of the governed settlement (0–3)',
  'governor.rioting': '1 if the governed settlement rioted this year',
  'governor.built': 'buildings completed in the governed settlement this year',
  'governor.squalor': 'squalor of the governed settlement (bp)',
  'governor.faithMatch': '1 if the governed settlement mostly shares the faction religion',
  'battle.won': '1 if the character’s side won',
  'battle.decisive': '1 if the battle was decisive',
  'battle.attacker': '1 if the character attacked',
  'battle.odds': 'own men ÷ enemy men × 100',
  'battle.siege': '1 for an assault or sally',
  'battle.cavalryPct': 'share of cavalry in the character’s army (%)',
  'battle.missilePct': 'share of missile troops in the character’s army (%)',
  'battle.sea': '1 if the army sailed this turn',
  'battle.sacked': '1 if the character sacked a settlement',
  'battle.occupied': '1 if the character occupied a settlement',
};

export type Cond =
  | { k: 'num'; v: number }
  | { k: 'var'; name: string }
  | { k: 'not'; a: Cond }
  | { k: 'bin'; op: string; a: Cond; b: Cond };

const TOKEN =
  /\s*(\d+|[a-zA-Z][a-zA-Z0-9]*(?:\.[a-zA-Z][a-zA-Z0-9]*)*|<=|>=|==|!=|&&|\|\||[<>()!-])/y;

function tokenize(src: string): string[] {
  const out: string[] = [];
  TOKEN.lastIndex = 0;
  let pos = 0;
  while (pos < src.length) {
    if (/^\s*$/.test(src.slice(pos))) break;
    TOKEN.lastIndex = pos;
    const m = TOKEN.exec(src);
    if (!m) throw new Error(`unexpected text at "${src.slice(pos, pos + 10)}"`);
    out.push(m[1]!);
    pos = TOKEN.lastIndex;
  }
  return out;
}

/** Parses a condition; throws with a readable message on any error or unknown variable. */
export function parseCondition(src: string): Cond {
  const t = tokenize(src);
  let i = 0;
  const peek = () => t[i];
  const take = (want?: string) => {
    const tok = t[i++];
    if (tok === undefined || (want && tok !== want))
      throw new Error(`expected ${want ?? 'more'} in "${src}"`);
    return tok;
  };
  const term = (): Cond => {
    const tok = take();
    if (tok === '(') {
      const e = or();
      take(')');
      return e;
    }
    if (tok === '!') return { k: 'not', a: term() };
    if (tok === '-') {
      const n = take();
      if (!/^\d+$/.test(n)) throw new Error(`expected a number after - in "${src}"`);
      return { k: 'num', v: -Number(n) };
    }
    if (/^\d+$/.test(tok)) return { k: 'num', v: Number(tok) };
    if (!(tok in CONDITION_VARIABLES)) throw new Error(`unknown variable "${tok}" in "${src}"`);
    return { k: 'var', name: tok };
  };
  const cmp = (): Cond => {
    const a = term();
    const op = peek();
    if (op && ['<', '<=', '>', '>=', '==', '!='].includes(op)) {
      i++;
      return { k: 'bin', op, a, b: term() };
    }
    return a;
  };
  const and = (): Cond => {
    let a = cmp();
    while (peek() === '&&') {
      i++;
      a = { k: 'bin', op: '&&', a, b: cmp() };
    }
    return a;
  };
  const or = (): Cond => {
    let a = and();
    while (peek() === '||') {
      i++;
      a = { k: 'bin', op: '||', a, b: and() };
    }
    return a;
  };
  const e = or();
  if (i !== t.length) throw new Error(`unexpected "${t[i]}" in "${src}"`);
  return e;
}

/** Evaluates a parsed condition; a variable missing from `vars` reads as 0. */
export function evalCondition(c: Cond, vars: Readonly<Record<string, number>>): number {
  switch (c.k) {
    case 'num':
      return c.v;
    case 'var':
      return vars[c.name] ?? 0;
    case 'not':
      return evalCondition(c.a, vars) ? 0 : 1;
    case 'bin': {
      const a = evalCondition(c.a, vars);
      if (c.op === '&&') return a && evalCondition(c.b, vars) ? 1 : 0;
      if (c.op === '||') return a || evalCondition(c.b, vars) ? 1 : 0;
      const b = evalCondition(c.b, vars);
      switch (c.op) {
        case '<':
          return a < b ? 1 : 0;
        case '<=':
          return a <= b ? 1 : 0;
        case '>':
          return a > b ? 1 : 0;
        case '>=':
          return a >= b ? 1 : 0;
        case '==':
          return a === b ? 1 : 0;
        default:
          return a !== b ? 1 : 0;
      }
    }
  }
}
