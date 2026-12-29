/**
 * Phase 11, the front door: the title screen, choosing a realm on the map, the captions of the
 * opening tour, and the loading screen's pictures. Display only.
 */
import { useEffect, useMemo, useState } from 'react';
import { t } from './i18n.ts';
import { RealmMark } from './emblems/RealmMark.tsx';
import { RulerPortrait, rulerName } from './portraits/PortraitOf.tsx';
import fd from './frontdoor.module.css';
import ui from './ui.module.css';
import {
  LobbyBox,
  type LobbyOptionsView,
  type OnlineLobbyProps,
  type TurnLimitSec,
} from './Multiplayer.tsx';

// ---- title ----

export interface TitleScreenProps {
  /** The autosave to continue, described for the button ("Winter 1003 CE · Byzantine Empire"). */
  continueLabel: string | null;
  onContinue: () => void;
  onNew: () => void;
  /** Review 4d (14 December 2026): the tutorial straight from the title menu. */
  onTutorial?: (() => void) | undefined;
  /** Multiplayer (19 December 2026): online, or several players on this computer. */
  onMultiplayer: () => void;
  onLoad: () => void;
  onSettings: () => void;
  onEncyclopedia: () => void;
  onCredits: () => void;
  /** Phase 16b: the achievements window. */
  onAchievements?: (() => void) | undefined;
  /** Phase 16b: the Hall of Chronicles. */
  onHall?: (() => void) | undefined;
  /** True until the first click or key press (browsers keep sound off until then). */
  soundWaiting: boolean;
  version: string;
  /** Phase 16a: the browser offers to install the game as an app. */
  onInstall?: (() => void) | null | undefined;
}

export function TitleScreen(p: TitleScreenProps) {
  const item = (
    label: string,
    onClick: () => void,
    id: string,
    extra?: string,
    disabled = false,
  ) => (
    <button
      type="button"
      className={fd.menuItem}
      // The second click of a double-click opens nothing new (the next menu appears in place).
      onClick={(e) => {
        if (e.detail <= 1) onClick();
      }}
      data-testid={`title-${id}`}
      data-sound="open"
      disabled={disabled}
    >
      <span>{label}</span>
      {extra && <small>{extra}</small>}
    </button>
  );
  return (
    <div className={fd.title} data-testid="title-screen">
      <div className={fd.dawn} aria-hidden="true" />
      <div className={fd.titleBlock}>
        <h1 className={fd.gilded}>{t('app.title')}</h1>
        <p className={fd.tagline}>{t('front.tagline')}</p>
      </div>
      <nav className={fd.menu} aria-label={t('front.menu')}>
        {p.continueLabel !== null &&
          item(t('front.continue'), p.onContinue, 'continue', p.continueLabel)}
        {item(t('front.new'), p.onNew, 'new', t('front.newHint'))}
        {p.onTutorial && item(t('tutorial.start'), p.onTutorial, 'tutorial')}
        {item(t('mp.title'), p.onMultiplayer, 'multiplayer', t('mp.titleHint'))}
        {item(t('front.load'), p.onLoad, 'load')}
        <div className={fd.menuRow}>
          {item(t('front.settings'), p.onSettings, 'settings')}
          {item(t('front.encyclopedia'), p.onEncyclopedia, 'encyclopedia')}
          {item(t('front.credits'), p.onCredits, 'credits')}
        </div>
        {p.onAchievements && (
          <div className={fd.menuRow}>
            {item(t('achievements.open'), p.onAchievements, 'achievements')}
            {p.onHall && item(t('hall.open'), p.onHall, 'hall')}
          </div>
        )}
        {p.onInstall && item(t('front.install'), p.onInstall, 'install', t('front.installHint'))}
      </nav>
      <p className={fd.titleFoot} data-testid="title-foot">
        {p.soundWaiting ? t('front.soundWaiting') : t('front.soundOn')} · {p.version}
      </p>
    </div>
  );
}

// ---- realm choice ----

export interface RealmCardView {
  region: string;
  history: string[];
  strengths: string[];
  dangers: string[];
  difficulty: number;
  difficultyNote: string;
  playStyle: string;
  ambition: string;
  provenance: { status: string; note: string };
}

export interface RealmChoiceView {
  id: string;
  name: string;
  endonym: string | null;
  color: string;
  capitalName: string;
  settlements: number;
  religion: string;
  religionName: string;
  card: RealmCardView | null;
}

export type GameDifficulty = 'easy' | 'normal' | 'hard' | 'very_hard';

export interface ChooserStart {
  factions: string[];
  difficulty: GameDifficulty;
  campaign: 'short' | 'long';
  pacing: 1 | 2;
  seed: number;
  tour: boolean;
  /** Phase 17c-3 (J3): realms start knowing only the world their people knew (on by default). */
  historicalMaps: boolean;
  /** Multiplayer: each player's time for a turn, in seconds (0 = no limit). */
  turnLimitSec: TurnLimitSec;
}

/** Multiplayer online: the lobby inside the chooser. */
export interface OnlineChooserProps extends OnlineLobbyProps {
  onPick: (realm: string) => void;
  /** Host only: the options changed. */
  onOptions?: (o: LobbyOptionsView) => void;
  canStart: boolean;
  onBegin: () => void;
}

export interface RealmChooserProps {
  hotseat: boolean;
  /** Multiplayer online (19 December 2026): the lobby; realms other players hold are greyed. */
  online?: OnlineChooserProps | undefined;
  realms: RealmChoiceView[];
  /** The realm shown on the card (the map click or list choice). */
  selected: string | null;
  onSelect: (id: string) => void;
  defaultSeed: number;
  onStart: (s: ChooserStart) => void;
  onBack: () => void;
  onMoreOptions: () => void;
  onTutorial: () => void;
}

const DIFF_KEYS = [
  '',
  'front.diff.1',
  'front.diff.2',
  'front.diff.3',
  'front.diff.4',
  'front.diff.5',
];

function Pips({ n }: { n: number }) {
  return (
    <span className={fd.pips} aria-label={t(DIFF_KEYS[n] ?? '')}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= n ? fd.pipOn : fd.pip} />
      ))}
    </span>
  );
}

export function RealmChooser(p: RealmChooserProps) {
  const [region, setRegion] = useState('');
  const [style, setStyle] = useState('');
  const [faith, setFaith] = useState('');
  const [sort, setSort] = useState<'name' | 'difficulty' | 'size'>('name');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('normal');
  const [campaign, setCampaign] = useState<'short' | 'long'>('long');
  const [historicalMaps, setHistoricalMaps] = useState(true);
  // Owner request (22 December 2026): the turn length is the campaign's (6 or 18 months); the
  // one-turn-a-year option is gone. A long campaign always plays two turns a year.
  const pacing = 2 as const;
  const [seed, setSeed] = useState(String(p.defaultSeed));
  const [tour, setTour] = useState(true);
  const [more, setMore] = useState(false);
  const [turnLimit, setTurnLimit] = useState<TurnLimitSec>(0);
  const online = p.online;
  const guest = online?.role === 'guest';
  const lobby = online?.lobby ?? null;
  const resumed = lobby?.resumed ?? false;
  // A guest sees the host's choices; the host's choices go to the guests.
  const shown: LobbyOptionsView =
    guest && lobby
      ? lobby.options
      : {
          difficulty,
          campaign,
          pacing,
          seed: Number(seed) || 0,
          historicalMaps,
          turnLimitSec: turnLimit,
        };
  const onOptions = online?.onOptions;
  useEffect(() => {
    if (online?.role === 'host' && /^\d{1,9}$/.test(seed))
      onOptions?.({
        difficulty,
        campaign,
        pacing,
        seed: Number(seed),
        historicalMaps,
        turnLimitSec: turnLimit,
      });
  }, [online?.role, onOptions, difficulty, campaign, pacing, seed, historicalMaps, turnLimit]);
  // Hot-seat: one seat per player; clicking a realm fills the active seat.
  const [seats, setSeats] = useState<(string | null)[]>([p.selected, null]);
  const [active, setActive] = useState(0);

  const regions = useMemo(
    () => [...new Set(p.realms.flatMap((r) => (r.card ? [r.card.region] : [])))].sort(),
    [p.realms],
  );
  const styles = useMemo(
    () => [...new Set(p.realms.flatMap((r) => (r.card ? [r.card.playStyle] : [])))].sort(),
    [p.realms],
  );
  const faiths = useMemo(
    () =>
      [...new Map(p.realms.map((r) => [r.religion, r.religionName])).entries()].sort((a, b) =>
        a[1].localeCompare(b[1]),
      ),
    [p.realms],
  );
  const list = p.realms
    .filter(
      (r) =>
        (!region || r.card?.region === region) &&
        (!style || r.card?.playStyle === style) &&
        (!faith || r.religion === faith),
    )
    .sort((a, b) =>
      sort === 'difficulty'
        ? (a.card?.difficulty ?? 3) - (b.card?.difficulty ?? 3) || a.name.localeCompare(b.name)
        : sort === 'size'
          ? b.settlements - a.settlements || a.name.localeCompare(b.name)
          : a.name.localeCompare(b.name),
    );
  const realm = p.realms.find((r) => r.id === p.selected) ?? null;
  const pick = (id: string) => p.onSelect(id);
  // Each realm has one player: realms held by another seat are greyed out (multiplayer).
  const takenBy = new Map<string, string>();
  if (online && lobby)
    lobby.seats.forEach((st, i) => {
      if (st.realm && i !== lobby.you) takenBy.set(st.realm, st.name || String(i + 1));
    });
  else if (p.hotseat)
    seats.forEach((r, i) => {
      if (r && i !== active) takenBy.set(r, t('newGame.hotseatPlayer', { n: i + 1 }));
    });
  const onPick = online?.onPick;
  useEffect(() => {
    if (p.selected && onPick && !resumed) onPick(p.selected);
    // Only a new choice is sent.
  }, [p.selected]);
  // Hot-seat: whatever is chosen (list or map) fills the active seat, then the next seat is active.
  useEffect(() => {
    const id = p.selected;
    if (!p.hotseat || !id) return;
    setSeats((s) =>
      s[active] === id ? s : s.map((x, i) => (i === active ? id : x === id ? null : x)),
    );
    setActive((a) => Math.min(a + 1, seats.length - 1));
    // Only a new choice moves the seat on.
  }, [p.selected]);
  const seatsFull = seats.every((x) => x !== null);
  const validSeed = /^\d{1,9}$/.test(seed);
  const canStart = online ? online.canStart : validSeed && (p.hotseat ? seatsFull : realm !== null);
  const start = () => {
    if (online) {
      if (online.canStart) online.onBegin();
      return;
    }
    if (!canStart) return;
    p.onStart({
      factions: p.hotseat ? (seats as string[]) : [realm!.id],
      difficulty,
      campaign,
      pacing,
      seed: Number(seed),
      tour: !p.hotseat && tour,
      historicalMaps,
      turnLimitSec: p.hotseat ? turnLimit : 0,
    });
  };
  const name = (id: string | null) =>
    p.realms.find((r) => r.id === id)?.name ?? t('front.seatEmpty');

  return (
    <div className={fd.chooser} data-testid="realm-chooser">
      <aside className={fd.realmList}>
        <header className={fd.panelHead}>
          <button
            type="button"
            className={fd.back}
            onClick={p.onBack}
            data-testid="chooser-back"
            data-sound="close"
          >
            ‹ {t('front.back')}
          </button>
          <h2>
            {online ? t('mp.lobbyTitle') : p.hotseat ? t('mp.local') : t('front.chooseRealm')}
          </h2>
          <p className={fd.hint}>{t('front.chooseHint')}</p>
        </header>
        <div className={fd.filters}>
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            aria-label={t('front.filterRegion')}
            data-testid="filter-region"
          >
            <option value="">{t('front.allRegions')}</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {t(`region.${r}`)}
              </option>
            ))}
          </select>
          <select
            value={faith}
            onChange={(e) => setFaith(e.target.value)}
            aria-label={t('front.filterFaith')}
          >
            <option value="">{t('front.allFaiths')}</option>
            {faiths.map(([id, n]) => (
              <option key={id} value={id}>
                {n}
              </option>
            ))}
          </select>
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            aria-label={t('front.filterStyle')}
          >
            <option value="">{t('front.allStyles')}</option>
            {styles.map((s) => (
              <option key={s} value={s}>
                {t(`style.${s}`)}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            aria-label={t('front.sort')}
            data-testid="sort-realms"
          >
            <option value="name">{t('front.sortName')}</option>
            <option value="difficulty">{t('front.sortDifficulty')}</option>
            <option value="size">{t('front.sortSize')}</option>
          </select>
        </div>
        <ul className={fd.realms}>
          {list.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className={r.id === p.selected ? fd.realmOn : fd.realm}
                onClick={() => pick(r.id)}
                data-testid={`realm-${r.id}`}
                data-sound="select"
                disabled={takenBy.has(r.id) || resumed}
                title={
                  takenBy.has(r.id) ? t('mp.takenBy', { name: takenBy.get(r.id)! }) : undefined
                }
              >
                <RealmMark id={r.id} color={r.color} size={28} />
                <span className={fd.realmName}>
                  {r.name}
                  <small>
                    {r.card ? t(`region.${r.card.region}`) : ''} ·{' '}
                    {t('front.towns', { n: r.settlements })}
                  </small>
                </span>
                {r.card && <Pips n={r.card.difficulty} />}
              </button>
            </li>
          ))}
        </ul>
        <footer className={fd.listFoot}>
          <button
            type="button"
            className={fd.linkButton}
            onClick={p.onTutorial}
            data-testid="chooser-tutorial"
          >
            {t('tutorial.start')}
          </button>
        </footer>
      </aside>

      <section className={fd.card} aria-live="polite" data-testid="realm-card">
        {realm ? (
          <>
            <div className={fd.banner} style={{ background: realm.color }} aria-hidden="true" />
            <div className={fd.cardHead}>
              <RealmMark id={realm.id} color={realm.color} size={72} />
              <h2 className={fd.cardTitle}>{realm.name}</h2>
              {rulerName(realm.id) && (
                <figure className={fd.ruler} data-testid="chooser-ruler">
                  <RulerPortrait faction={realm.id} size={64} crop="bust" />
                  <figcaption>{rulerName(realm.id)}</figcaption>
                </figure>
              )}
            </div>
            {realm.endonym && <p className={fd.endonym}>{realm.endonym}</p>}
            <p className={fd.facts}>
              {t('front.facts', {
                capital: realm.capitalName,
                n: realm.settlements,
                faith: realm.religionName,
              })}
            </p>
            {realm.card && (
              <>
                <div className={fd.difficulty}>
                  <Pips n={realm.card.difficulty} />
                  <b>{t(DIFF_KEYS[realm.card.difficulty] ?? '')}</b> — {realm.card.difficultyNote}
                </div>
                <div className={fd.history}>
                  {realm.card.history.map((h, i) => (
                    <p key={i}>{h}</p>
                  ))}
                  <span
                    className={fd.provenance}
                    title={realm.card.provenance.note}
                    data-testid="card-provenance"
                  >
                    {t(`provenance.status.${realm.card.provenance.status}`)}
                  </span>
                </div>
                <div className={fd.columns}>
                  <div>
                    <h3>{t('front.strengths')}</h3>
                    <ul>
                      {realm.card.strengths.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3>{t('front.dangers')}</h3>
                    <ul>
                      {realm.card.dangers.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <p className={fd.ambition}>
                  <b>{t('front.ambition')}</b> {realm.card.ambition}
                  <br />
                  <small>
                    {t('front.playStyle')}: {t(`style.${realm.card.playStyle}`)}
                  </small>
                </p>
              </>
            )}
          </>
        ) : (
          <p className={fd.empty}>{t('front.noRealm')}</p>
        )}

        {online && <LobbyBox {...online} />}

        {p.hotseat && !online && (
          <div className={fd.seats} data-testid="seats">
            <h3>{t('front.players')}</h3>
            {seats.map((s, i) => (
              <div key={i} className={i === active ? fd.seatOn : fd.seat}>
                <button
                  type="button"
                  className={fd.linkButton}
                  onClick={() => setActive(i)}
                  data-testid={`seat-${i + 1}`}
                >
                  {t('newGame.hotseatPlayer', { n: i + 1 })}: <b>{name(s)}</b>
                </button>
                {seats.length > 2 && (
                  <button
                    type="button"
                    className={fd.linkButton}
                    aria-label={t('front.removePlayer')}
                    onClick={() => {
                      setSeats((x) => x.filter((_, j) => j !== i));
                      setActive(0);
                    }}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            {seats.length < 8 && (
              <button
                type="button"
                className={fd.linkButton}
                onClick={() => {
                  setSeats((x) => [...x, null]);
                  setActive(seats.length);
                }}
                data-testid="add-player"
              >
                + {t('front.addPlayer')}
              </button>
            )}
          </div>
        )}

        <div className={fd.options}>
          <label>
            {t('newGame.difficulty')}
            <select
              value={shown.difficulty}
              disabled={guest || resumed}
              onChange={(e) => setDifficulty(e.target.value as GameDifficulty)}
              data-testid="chooser-difficulty"
            >
              {(['easy', 'normal', 'hard', 'very_hard'] as const).map((d) => (
                <option key={d} value={d}>
                  {t(`difficulty.${d}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('newGame.campaign')}
            <select
              value={shown.campaign}
              disabled={guest || resumed}
              onChange={(e) => setCampaign(e.target.value as 'short' | 'long')}
              data-testid="chooser-campaign"
            >
              <option value="long">{t('campaign.long')}</option>
              <option value="short">{t('campaign.short')}</option>
            </select>
          </label>
          {/* Review 4b (14 December 2026): what the level and the campaign mean, under the choices. */}
          <p className={fd.optionNote} data-testid="chooser-notes">
            {t(`difficulty.${shown.difficulty}.note`)} {t(`campaign.${shown.campaign}.note`)}
          </p>
          {(p.hotseat || online) && (
            <label>
              {t('mp.turnLimit')}
              <select
                value={shown.turnLimitSec}
                disabled={guest || resumed}
                onChange={(e) => setTurnLimit(Number(e.target.value) as TurnLimitSec)}
                data-testid="chooser-turn-limit"
              >
                <option value={0}>{t('mp.limitNone')}</option>
                <option value={120}>{t('mp.limit2')}</option>
                <option value={300}>{t('mp.limit5')}</option>
              </select>
            </label>
          )}
          <label className={fd.check} title={t('newGame.historicalMapsNote')}>
            <input
              type="checkbox"
              checked={shown.historicalMaps}
              disabled={guest || resumed}
              onChange={(e) => setHistoricalMaps(e.target.checked)}
              data-testid="chooser-historical-maps"
            />
            {t('newGame.historicalMaps')}
          </label>
          {!p.hotseat && !online && (
            <label className={fd.check}>
              <input
                type="checkbox"
                checked={tour}
                onChange={(e) => setTour(e.target.checked)}
                data-testid="chooser-tour"
              />
              {t('front.tour')}
            </label>
          )}
          <button
            type="button"
            className={fd.linkButton}
            onClick={() => setMore(!more)}
            aria-expanded={more}
          >
            {more ? '▾' : '▸'} {t('front.more')}
          </button>
          {more && !guest && !resumed && (
            <div className={fd.moreBox}>
              <label>
                {t('newGame.seed')}
                <input
                  value={seed}
                  inputMode="numeric"
                  onChange={(e) => setSeed(e.target.value)}
                  data-testid="chooser-seed"
                />
              </label>
              {!online && (
                <button
                  type="button"
                  className={fd.linkButton}
                  onClick={p.onMoreOptions}
                  data-testid="chooser-classic"
                >
                  {t('front.classic')}
                </button>
              )}
            </div>
          )}
        </div>
        {!guest && (
          <button
            type="button"
            className={fd.begin}
            disabled={!canStart}
            onClick={start}
            data-testid="chooser-start"
            data-sound="seal"
          >
            {t('front.begin')}
          </button>
        )}
      </section>
    </div>
  );
}

// ---- the opening tour ----

export interface TourCaptionProps {
  realm: string;
  color: string;
  place: string;
  caption: string;
  index: number;
  total: number;
  onSkip: () => void;
}

export function TourCaption(p: TourCaptionProps) {
  return (
    <div className={fd.tour} data-testid="tour">
      <div className={fd.tourBox}>
        <p className={fd.tourRealm} style={{ borderColor: p.color }}>
          {p.realm} · {t('front.tourYear')}
        </p>
        <h2 className={fd.tourPlace}>{p.place}</h2>
        <p className={fd.tourText}>{p.caption}</p>
        <div className={fd.tourFoot}>
          <span
            className={fd.dots}
            aria-label={t('front.tourStep', { n: p.index + 1, of: p.total })}
          >
            {Array.from({ length: p.total }, (_, i) => (
              <span key={i} className={i === p.index ? fd.dotOn : fd.dot} />
            ))}
          </span>
          <button
            type="button"
            className={fd.linkButton}
            onClick={p.onSkip}
            data-testid="tour-skip"
          >
            {p.index + 1 < p.total ? t('front.skip') : t('front.takeControl')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- event cinematics (Phase 14b) ----

export interface CinematicCaptionProps {
  /** A short line above the title: the realm or "In the sky". */
  kicker: string;
  color: string;
  title: string;
  text: string;
  /** A comet or a new star drawn in the sky above the caption. */
  sky?: 'comet' | 'star' | undefined;
  /** An order that can be given right here (a wonder's next step). */
  action?: { label: string; onDo: () => void } | undefined;
  /** "1 of 3", when the camera visits several places. */
  count?: string | undefined;
  /** More places follow: the skip goes on to the next. */
  more?: boolean | undefined;
  /** The pointer came over the caption, or left it: it waits while it is being read. */
  onHold?: ((over: boolean) => void) | undefined;
  onSkip: () => void;
}

/** Letterbox bars, the caption and a skip hint; a click anywhere skips. */
export function CinematicCaption(p: CinematicCaptionProps) {
  return (
    <div className={fd.cine} data-testid="cinematic" onClick={p.onSkip} role="presentation">
      <div className={fd.cineBar} aria-hidden="true" />
      <div className={`${fd.cineBar} ${fd.cineBarLow}`} aria-hidden="true" />
      {p.sky && <div className={fd.cineNight} aria-hidden="true" />}
      {p.sky && (
        <svg className={fd.cineSky} viewBox="0 0 200 100" aria-hidden="true">
          <defs>
            <radialGradient id="cine-glow">
              <stop offset="0" stopColor="#fffbe8" stopOpacity="1" />
              <stop offset="0.35" stopColor="#ffeeb8" stopOpacity="0.6" />
              <stop offset="1" stopColor="#ffeeb8" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="cine-tail" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff6d8" stopOpacity="0.85" />
              <stop offset="1" stopColor="#fff6d8" stopOpacity="0" />
            </linearGradient>
            <filter id="cine-soft" x="-20%" y="-50%" width="140%" height="200%">
              <feGaussianBlur stdDeviation="1.6" />
            </filter>
          </defs>
          {p.sky === 'comet' && (
            <path
              d="M150 30 Q100 46 30 70 Q96 52 150 33 Z"
              fill="url(#cine-tail)"
              filter="url(#cine-soft)"
            />
          )}
          <circle cx="150" cy="30" r={p.sky === 'comet' ? 9 : 14} fill="url(#cine-glow)" />
          {p.sky === 'star' && (
            <path
              d="M150 12 L152 28 L168 30 L152 32 L150 48 L148 32 L132 30 L148 28 Z"
              fill="#fffbe8"
              opacity="0.9"
            />
          )}
        </svg>
      )}
      <div className={fd.tour}>
        <div
          className={fd.tourBox}
          // With an order to give, a click beside its button must not skip it.
          onClick={p.action ? (e) => e.stopPropagation() : undefined}
          onPointerEnter={() => p.onHold?.(true)}
          onPointerLeave={() => p.onHold?.(false)}
        >
          <p className={fd.tourRealm} style={{ borderColor: p.color }}>
            {p.kicker}
          </p>
          <h2 className={fd.tourPlace}>{p.title}</h2>
          {p.text && <p className={fd.tourText}>{p.text}</p>}
          {p.action && (
            <button
              type="button"
              className={`${ui.primary} ${fd.cineAction}`}
              onClick={(e) => {
                e.stopPropagation();
                p.action!.onDo();
              }}
              data-testid="cinematic-action"
            >
              {p.action.label}
            </button>
          )}
          <div className={fd.tourFoot}>
            <span className={fd.cineCount}>{p.count}</span>
            <button
              type="button"
              className={fd.linkButton}
              onClick={(e) => {
                e.stopPropagation();
                p.onSkip();
              }}
              data-testid="cinematic-skip"
            >
              {t(p.more ? 'cinematic.next' : 'cinematic.skip')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- loading pictures ----

export interface VignetteView {
  title: string;
  text: string;
  image: {
    src: string;
    object: string;
    date: string;
    culture: string;
    institution: string;
    licence: string;
  };
  provenance: { status: string; note: string };
}

export function LoadingVignette({ v, message }: { v: VignetteView | null; message: string }) {
  return (
    <div className={fd.loading} data-testid="loading">
      {v && (
        <img
          className={fd.loadingImage}
          src={v.image.src}
          alt={v.image.object}
          // Phase 16a: offline, a picture not seen before is missing; the text stays.
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      )}
      <div className={fd.loadingShade} aria-hidden="true" />
      <div className={fd.loadingText}>
        <p className={fd.loadingMessage}>{message}</p>
        {v && (
          <figure className={fd.vignette}>
            <h2>{v.title}</h2>
            <p>{v.text}</p>
            <figcaption>
              {v.image.object} · {v.image.culture}, {v.image.date} · {v.image.institution} (
              {v.image.licence}) ·{' '}
              <span title={v.provenance.note}>{t(`provenance.status.${v.provenance.status}`)}</span>
            </figcaption>
          </figure>
        )}
      </div>
    </div>
  );
}
