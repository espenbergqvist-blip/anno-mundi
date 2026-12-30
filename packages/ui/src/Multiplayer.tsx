/**
 * Multiplayer (19 December 2026): the Multiplayer menu (host online, join online, same computer),
 * the join form, the lobby box shown inside the realm chooser, and the players bar in the game.
 * Display only: the app owns the connection and the game.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { t } from './i18n.ts';
import fd from './frontdoor.module.css';
import mp from './multiplayer.module.css';

// ---- menu ----

export interface MultiplayerMenuProps {
  onHost: () => void;
  onHostSaved: () => void;
  onJoin: () => void;
  onLocal: () => void;
  onBack: () => void;
  /** Online play needs the relay; without one the online entries say so. */
  onlineReady: boolean;
}

export function MultiplayerMenu(p: MultiplayerMenuProps) {
  const item = (label: string, hint: string, onClick: () => void, id: string, off = false) => (
    <button
      type="button"
      className={fd.menuItem}
      // The second click of a double-click on "Multiplayer" lands here: it is ignored.
      onClick={(e) => {
        if (e.detail <= 1) onClick();
      }}
      data-testid={`mp-${id}`}
      data-sound="open"
      disabled={off}
    >
      <span>{label}</span>
      <small>{hint}</small>
    </button>
  );
  return (
    <div className={fd.title} data-testid="mp-menu">
      <div className={fd.dawn} aria-hidden="true" />
      <div className={fd.titleBlock}>
        <h1 className={fd.gilded}>{t('mp.title')}</h1>
      </div>
      <nav className={fd.menu} aria-label={t('mp.title')}>
        {item(t('mp.host'), t('mp.hostHint'), p.onHost, 'host', !p.onlineReady)}
        {item(
          t('mp.hostSaved'),
          t('mp.hostSavedHint'),
          p.onHostSaved,
          'host-saved',
          !p.onlineReady,
        )}
        {item(t('mp.join'), t('mp.joinHint'), p.onJoin, 'join', !p.onlineReady)}
        {item(t('mp.local'), t('mp.localHint'), p.onLocal, 'local')}
        {!p.onlineReady && <p className={mp.note}>{t('mp.noRelay')}</p>}
        <button
          type="button"
          className={fd.linkButton}
          onClick={p.onBack}
          data-testid="mp-back"
          data-sound="close"
        >
          ‹ {t('front.back')}
        </button>
      </nav>
      <p className={fd.titleFoot} />
    </div>
  );
}

// ---- joining ----

export interface JoinFormProps {
  /** For a player without a code: start their own game instead. */
  onHostInstead?: (() => void) | undefined;
  code: string;
  name: string;
  busy: boolean;
  problem: string | null;
  onJoin: (code: string, name: string) => void;
  onBack: () => void;
}

export function JoinForm(p: JoinFormProps) {
  const [code, setCode] = useState(p.code);
  const [name, setName] = useState(p.name);
  const id = useId();
  const ok = code.replace(/[^A-Za-z0-9]/g, '').length >= 6 && name.trim().length > 0;
  return (
    <form
      className={mp.panel}
      data-testid="mp-join-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok && !p.busy) p.onJoin(code, name);
      }}
    >
      <h2>{t('mp.join')}</h2>
      <p className={mp.lead}>{t('mp.joinLead')}</p>
      <label htmlFor={`${id}-code`}>
        {t('mp.code')}
        <input
          id={`${id}-code`}
          className={mp.code}
          value={code}
          autoComplete="off"
          spellCheck={false}
          placeholder="K7QX2M"
          onChange={(e) => setCode(e.target.value)}
          data-testid="mp-code"
        />
      </label>
      <label htmlFor={`${id}-name`}>
        {t('mp.yourName')}
        <input
          id={`${id}-name`}
          value={name}
          maxLength={24}
          autoComplete="nickname"
          onChange={(e) => setName(e.target.value)}
          data-testid="mp-name"
        />
      </label>
      <p className={mp.note}>{t('mp.nameNote')}</p>
      {p.problem && (
        <p className={mp.problem} role="alert" data-testid="mp-problem">
          {p.problem}
        </p>
      )}
      <div className={mp.row}>
        <button type="button" className={fd.linkButton} onClick={p.onBack} data-sound="close">
          ‹ {t('front.back')}
        </button>
        <button
          type="submit"
          className={fd.begin}
          disabled={!ok || p.busy}
          data-testid="mp-join-go"
        >
          {p.busy ? t('mp.joining') : t('mp.joinGo')}
        </button>
      </div>
      {p.onHostInstead && (
        <div className={mp.or}>
          <span className={mp.note}>{t('mp.noCode')}</span>
          <button
            type="button"
            className={fd.linkButton}
            onClick={p.onHostInstead}
            data-testid="mp-host-instead"
          >
            {t('mp.hostInstead')}
          </button>
        </div>
      )}
    </form>
  );
}

/** The host's name, asked once before hosting. */
export interface HostFormProps {
  name: string;
  busy: boolean;
  problem: string | null;
  onHost: (name: string) => void;
  onBack: () => void;
}

export function HostForm(p: HostFormProps) {
  const [name, setName] = useState(p.name);
  const id = useId();
  return (
    <form
      className={mp.panel}
      data-testid="mp-host-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim() && !p.busy) p.onHost(name);
      }}
    >
      <h2>{t('mp.host')}</h2>
      <p className={mp.lead}>{t('mp.hostLead')}</p>
      <label htmlFor={`${id}-name`}>
        {t('mp.yourName')}
        <input
          id={`${id}-name`}
          value={name}
          maxLength={24}
          autoComplete="nickname"
          onChange={(e) => setName(e.target.value)}
          data-testid="mp-host-name"
        />
      </label>
      <p className={mp.note}>{t('mp.nameNote')}</p>
      {p.problem && (
        <p className={mp.problem} role="alert" data-testid="mp-problem">
          {p.problem}
        </p>
      )}
      <div className={mp.row}>
        <button type="button" className={fd.linkButton} onClick={p.onBack} data-sound="close">
          ‹ {t('front.back')}
        </button>
        <button
          type="submit"
          className={fd.begin}
          disabled={!name.trim() || p.busy}
          data-testid="mp-host-go"
        >
          {p.busy ? t('mp.opening') : t('mp.openGame')}
        </button>
      </div>
    </form>
  );
}

// ---- the lobby (inside the realm chooser) ----

export type TurnLimitSec = 0 | 120 | 300;

export interface LobbyOptionsView {
  difficulty: 'easy' | 'normal' | 'hard' | 'very_hard';
  campaign: 'short' | 'long';
  pacing: 1 | 2;
  seed: number;
  historicalMaps: boolean;
  turnLimitSec: TurnLimitSec;
}

export interface LobbySeatView {
  name: string;
  realm: string | null;
  here: boolean;
  host: boolean;
}

export interface LobbyView {
  options: LobbyOptionsView;
  seats: LobbySeatView[];
  resumed: boolean;
  you: number | null;
  started: boolean;
}

export interface OnlineLobbyProps {
  role: 'host' | 'guest';
  code: string;
  inviteLink: string;
  lobby: LobbyView | null;
  realmName: (id: string) => string;
  realmColor: (id: string) => string;
  onClaim: (seat: number) => void;
  problem: string | null;
}

export function LobbyBox(p: OnlineLobbyProps) {
  const [copied, setCopied] = useState(false);
  const l = p.lobby;
  return (
    <div className={mp.lobby} data-testid="mp-lobby">
      {p.role === 'host' && (
        <div className={mp.invite}>
          {t('mp.inviteCode')} <code data-testid="mp-invite-code">{p.code}</code>
          <button
            type="button"
            className={fd.linkButton}
            data-testid="mp-copy-link"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(p.inviteLink)
                .then(() => setCopied(true))
                .catch(() => setCopied(false));
            }}
          >
            {copied ? t('mp.copied') : t('mp.copyLink')}
          </button>
        </div>
      )}
      {p.role === 'host' && <p className={mp.note}>{t('mp.inviteNote')}</p>}
      <h3 className={fd.hint}>{t('front.players')}</h3>
      <ul className={mp.seatList} data-testid="mp-seats">
        {(l?.seats ?? []).map((s, i) => (
          <li key={i} className={s.here ? '' : mp.away} data-testid={`mp-seat-${i}`}>
            <span>
              {s.realm && (
                <span
                  className={mp.dot}
                  style={{ background: p.realmColor(s.realm) }}
                  aria-hidden="true"
                />
              )}
              <b>{s.name || t('mp.unnamed', { n: i + 1 })}</b>
              {s.host ? ` (${t('mp.hostTag')})` : ''}
              {i === l?.you ? ` — ${t('mp.you')}` : ''} ·{' '}
              {s.realm ? p.realmName(s.realm) : t('front.seatEmpty')}
              {!s.here && ` · ${t('mp.notHere')}`}
            </span>
            {(l?.resumed || l?.started) && !s.here && !s.host && l.you === null && (
              <button
                type="button"
                className={fd.linkButton}
                onClick={() => p.onClaim(i)}
                data-testid={`mp-claim-${i}`}
              >
                {t('mp.takeSeat')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {(l?.resumed || l?.started) && l.you === null && (
        <p className={mp.note}>{t('mp.claimNote')}</p>
      )}
      {p.problem && (
        <p className={mp.problem} role="alert" data-testid="mp-problem">
          {p.problem}
        </p>
      )}
      {p.role === 'guest' && (
        <p className={mp.note} aria-live="polite" data-testid="mp-waiting">
          {t('mp.waitingHost')}
        </p>
      )}
    </div>
  );
}

// ---- in the game ----

export interface PlayersBarProps {
  players: {
    name: string;
    realm: string;
    color: string;
    state: 'playing' | 'done' | 'away';
    you: boolean;
  }[];
  /** Time left this turn, in seconds (null: no limit). */
  secondsLeft: number | null;
  /** Online: the player has ended their turn and waits for the others. */
  waiting: boolean;
  /** Online: what is wrong with the connection, for as long as it is (instead of `waiting`). */
  problem?: string | null | undefined;
}

export function clockText(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function PlayersBar(p: PlayersBarProps) {
  return (
    <div
      className={p.problem ? `${mp.bar} ${mp.barProblem}` : mp.bar}
      role="status"
      aria-label={t('mp.barLabel')}
      data-testid="mp-bar"
    >
      {p.players.length > 0 && (
        <ul>
          {p.players.map((x, i) => (
            <li
              key={i}
              className={x.state === 'playing' ? '' : mp.done}
              data-testid={`mp-player-${i}`}
              data-state={x.state}
              title={x.realm}
            >
              <span className={mp.dot} style={{ background: x.color }} aria-hidden="true" />
              {x.name}
              {x.you ? ` (${t('mp.you')})` : ''}:{' '}
              {x.state === 'done'
                ? t('mp.stateDone')
                : x.state === 'away'
                  ? t('mp.stateAway')
                  : t('mp.statePlaying')}
            </li>
          ))}
        </ul>
      )}
      {p.secondsLeft !== null && (
        <span
          className={p.secondsLeft <= 20 ? `${mp.clock} ${mp.clockLow}` : mp.clock}
          data-testid="mp-clock"
          aria-label={t('mp.timeLeft', { time: clockText(p.secondsLeft) })}
        >
          ⏳ {clockText(p.secondsLeft)}
        </span>
      )}
      {p.problem ? (
        <span className={mp.clockLow} data-testid="mp-bar-problem">
          {p.problem}
        </span>
      ) : (
        p.waiting && <span data-testid="mp-waiting-others">{t('mp.waitingOthers')}</span>
      )}
    </div>
  );
}

/**
 * The players' bar with a clock of its own (speed pass 5: only the bar is drawn twice a second,
 * not the whole page). `onTimeUp` is told when nothing is left.
 */
export function ClockBar({
  msLeft,
  at,
  onTimeUp,
  ...bar
}: Omit<PlayersBarProps, 'secondsLeft'> & {
  msLeft: number | null;
  at: number;
  onTimeUp?: (() => void) | undefined;
}) {
  const left = useCountdown(msLeft, at);
  const up = left === 0;
  const tell = useRef(onTimeUp);
  useEffect(() => {
    tell.current = onTimeUp;
  });
  useEffect(() => {
    if (up) tell.current?.();
  }, [up, at]);
  return <PlayersBar {...bar} secondsLeft={left} />;
}

/** Seconds left, counting down from what was last heard (`msLeft` at `at`). */
function useCountdown(msLeft: number | null, at: number): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (msLeft === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [msLeft, at]);
  if (msLeft === null) return null;
  return Math.max(0, (msLeft - (now - at)) / 1000);
}
