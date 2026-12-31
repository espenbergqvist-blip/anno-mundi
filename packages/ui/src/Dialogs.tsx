import { useEffect, useRef, useState } from 'react';
import { t } from './i18n.ts';
import { RealmMark } from './emblems/RealmMark.tsx';
import styles from './ui.module.css';
import type { PlayableFactionView, SaveSlotView } from './views.ts';

function Modal({
  title,
  children,
  onCancel,
}: {
  title: string;
  children: React.ReactNode;
  onCancel: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div
      className={styles.backdrop}
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function SaveDialog({
  defaultName,
  taken = [],
  onSave,
  onCancel,
}: {
  defaultName: string;
  /** Phase 17a (M14): names already in use, to warn before one is replaced. */
  taken?: readonly string[];
  onSave: (slot: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(defaultName);
  const replaces = taken.includes(name.trim());
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.select(), []);
  const submit = () => name.trim() && onSave(name.trim());
  return (
    <Modal title={t('save.title')} onCancel={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="slot-name">{t('save.slotName')}</label>
        <input
          id="slot-name"
          ref={input}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          data-testid="save-name"
        />
        {replaces && (
          <p className={styles.note} data-testid="save-replaces">
            {t('save.replaces')}
          </p>
        )}
        <div className={styles.dialogButtons}>
          <button type="button" className={styles.button} onClick={onCancel}>
            {t('dialog.cancel')}
          </button>
          <button type="submit" className={styles.primary} data-testid="save-confirm">
            {t('save.confirm')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Phase 16a: autosaves by how old they are; other slots by the name the player gave them. Speed
 * pass 5: the names of the older autosaves say nothing about their age any more, so they are
 * numbered by their order among the saves (`newestFirst`).
 */
export function slotLabel(slot: string, newestFirst: readonly string[]): string {
  if (slot === 'autosave') return t('load.autosave');
  const n = newestFirst.filter((s) => /^autosave-\d$/.test(s)).indexOf(slot) + 1;
  return n > 0 ? t('load.autosaveOlder', { n }) : slot;
}

/**
 * Phase 16a: a save could not be read. Says why in plain words and offers the newest autosave
 * that is good (if any).
 */
export function RecoverDialog({
  name,
  reason,
  good,
  onRecover,
  onCancel,
}: {
  /** What the save that failed and the good one are called in the lists (`slotLabel`). */
  name: string;
  reason: string;
  good: { label: string; turn: number } | null;
  onRecover: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal title={t('recover.title')} onCancel={onCancel}>
      <p data-testid="recover-text" style={{ overflowWrap: 'anywhere' }}>
        {t('recover.text', { name, reason })}
      </p>
      <p>{good ? t('recover.offer', { name: good.label, turn: good.turn }) : t('recover.none')}</p>
      <div className={styles.dialogButtons}>
        <button type="button" className={styles.button} onClick={onCancel}>
          {t('dialog.cancel')}
        </button>
        {good && (
          <button
            type="button"
            className={styles.primary}
            onClick={onRecover}
            data-testid="recover-load"
          >
            {t('recover.load')}
          </button>
        )}
      </div>
    </Modal>
  );
}

export interface LoadDialogProps<T extends SaveSlotView> {
  /** Newest first. */
  slots: readonly T[];
  /** The save as it is shown here; `label` is what it is called here. */
  onLoad: (save: T, label: string) => void;
  onDelete: (save: T) => void;
  onImport: (file: File) => void;
  onCancel: () => void;
}

export function LoadDialog<T extends SaveSlotView>({
  slots,
  onLoad,
  onDelete,
  onImport,
  onCancel,
}: LoadDialogProps<T>) {
  // (The save itself: once the list is another, the question is asked again.)
  const [confirming, setConfirming] = useState<T | null>(null);
  const names = slots.map((s) => s.slot);
  return (
    <Modal title={t('load.title')} onCancel={onCancel}>
      {slots.length === 0 ? (
        <p className={styles.note}>{t('load.empty')}</p>
      ) : (
        <ul className={styles.slotList}>
          {slots.map((s) => (
            <li key={s.slot}>
              <span className={styles.slotName}>{slotLabel(s.slot, names)}</span>
              <span className={styles.slotMeta}>
                {s.season ? `${t(`top.season.${s.season}`)} ` : ''}
                {t('load.row', { year: s.year, turn: s.turn, hash: s.hash })}
              </span>
              {confirming === s ? (
                <button type="button" className={styles.danger} onClick={() => onDelete(s)}>
                  {t('load.deleteConfirm')}
                </button>
              ) : (
                <button type="button" className={styles.button} onClick={() => setConfirming(s)}>
                  {t('load.delete')}
                </button>
              )}
              <button
                type="button"
                className={styles.primary}
                onClick={() => onLoad(s, slotLabel(s.slot, names))}
                data-testid={`load-${s.slot}`}
              >
                {t('load.confirm')}
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className={styles.importLabel}>
        {t('load.import')}
        <input
          type="file"
          accept=".gz,application/gzip"
          onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])}
          data-testid="import-file"
        />
      </label>
      <div className={styles.dialogButtons}>
        <button type="button" className={styles.button} onClick={onCancel}>
          {t('dialog.cancel')}
        </button>
      </div>
    </Modal>
  );
}

export interface NewGameDialogProps {
  /** Scenarios to choose from; choosing another one reloads the page into it. */
  scenarios?: { id: string; name: string }[];
  scenarioId?: string;
  onScenario?: (id: string) => void;
  defaultSeed: number;
  factions: PlayableFactionView[];
  defaultFaction: string;
  /** Phase 8: starts the guided tutorial. */
  onTutorial?: () => void;
  onStart: (
    seed: number,
    pacing: 1 | 2,
    factionId: string | null,
    difficulty: 'easy' | 'normal' | 'hard' | 'very_hard',
    campaign: 'short' | 'long',
    /** Hot-seat (Phase 8): realms of players 2…n. */
    others: string[],
    /** Phase 17c-3 (J3): realms start knowing only the world their people knew. */
    historicalMaps: boolean,
  ) => void;
  onCancel: () => void;
}

export function NewGameDialog({
  scenarios,
  scenarioId,
  onScenario,
  defaultSeed,
  factions,
  defaultFaction,
  onTutorial,
  onStart,
  onCancel,
}: NewGameDialogProps) {
  const [seed, setSeed] = useState(String(defaultSeed));
  // Owner request (22 December 2026): the turn length is the campaign's (6 or 18 months).
  const pacing = 2 as const;
  const [faction, setFaction] = useState<string>(defaultFaction);
  const [difficulty, setDifficulty] = useState<'easy' | 'normal' | 'hard' | 'very_hard'>('normal');
  const [campaign, setCampaign] = useState<'short' | 'long'>('long');
  const [historicalMaps, setHistoricalMaps] = useState(true);
  const [humans, setHumans] = useState(1);
  const [others, setOthers] = useState<string[]>([]);
  const othersList = Array.from({ length: humans - 1 }, (_, i) => {
    const taken = new Set([faction, ...others.slice(0, i)]);
    const pick =
      others[i] && !taken.has(others[i]!) ? others[i]! : factions.find((f) => !taken.has(f.id))?.id;
    return pick ?? '';
  });
  const valid = /^\d{1,9}$/.test(seed);
  return (
    <Modal title={t('newGame.title')} onCancel={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid)
            onStart(
              Number(seed),
              pacing,
              faction === '' ? null : faction,
              difficulty,
              campaign,
              faction === '' ? [] : othersList.filter(Boolean),
              historicalMaps,
            );
        }}
      >
        <p className={styles.note}>{t('newGame.note')}</p>
        {onTutorial && (
          <p>
            <button
              type="button"
              className={styles.button}
              onClick={onTutorial}
              data-testid="start-tutorial"
            >
              {t('tutorial.start')}
            </button>
          </p>
        )}
        {scenarios && scenarios.length > 1 && (
          <>
            <label htmlFor="scenario">{t('newGame.scenario')}</label>
            <select
              id="scenario"
              value={scenarioId}
              onChange={(e) => onScenario?.(e.target.value)}
              data-testid="scenario-select"
            >
              {scenarios.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
          </>
        )}
        <fieldset className={styles.factionList} data-testid="faction-list">
          <legend>{t('newGame.faction')}</legend>
          {factions.map((f) => (
            <label key={f.id} className={faction === f.id ? styles.factionOn : styles.factionRow}>
              <input
                type="radio"
                name="faction"
                value={f.id}
                checked={faction === f.id}
                onChange={() => setFaction(f.id)}
                data-testid={`faction-${f.id}`}
              />
              <RealmMark id={f.id} color={f.color} size={22} />
              <span>
                <b>{f.name}</b> {f.endonym && <i>· {f.endonym}</i>}
                <br />
                <small>
                  {t('newGame.factionInfo', {
                    settlements: f.settlements,
                    capital: f.capitalName,
                    religion: f.religionName,
                    personality: t(`personality.${f.personality}`),
                  })}
                </small>
              </span>
            </label>
          ))}
          <label className={faction === '' ? styles.factionOn : styles.factionRow}>
            <input
              type="radio"
              name="faction"
              value=""
              checked={faction === ''}
              onChange={() => setFaction('')}
              data-testid="faction-observe"
            />
            <span>{t('newGame.observe')}</span>
          </label>
        </fieldset>
        <label htmlFor="humans">{t('newGame.hotseat')}</label>
        <select
          id="humans"
          value={humans}
          onChange={(e) => setHumans(Number(e.target.value))}
          data-testid="humans"
        >
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        {humans > 1 && (
          <>
            <p className={styles.note}>{t('newGame.hotseatNote')}</p>
            {othersList.map((pick, i) => (
              <label key={i} style={{ display: 'block' }}>
                {t('newGame.hotseatPlayer', { n: i + 2 })}{' '}
                <select
                  value={pick}
                  onChange={(e) => {
                    const next = [...othersList];
                    next[i] = e.target.value;
                    setOthers(next);
                  }}
                  data-testid={`hotseat-${i + 2}`}
                >
                  {factions
                    .filter(
                      (f) => f.id === pick || (f.id !== faction && !othersList.includes(f.id)),
                    )
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                </select>
              </label>
            ))}
          </>
        )}
        <label htmlFor="campaign">{t('newGame.campaign')}</label>
        <select
          id="campaign"
          value={campaign}
          onChange={(e) => setCampaign(e.target.value as 'short' | 'long')}
          data-testid="campaign"
        >
          <option value="long">{t('campaign.long')}</option>
          <option value="short">{t('campaign.short')}</option>
        </select>
        <p className={styles.note}>{t(`campaign.${campaign}.note`)}</p>
        <label>
          <input
            type="checkbox"
            checked={historicalMaps}
            onChange={(e) => setHistoricalMaps(e.target.checked)}
            data-testid="historical-maps"
          />{' '}
          {t('newGame.historicalMaps')}
        </label>
        <p className={styles.note}>{t('newGame.historicalMapsNote')}</p>
        <label htmlFor="difficulty">{t('newGame.difficulty')}</label>
        <select
          id="difficulty"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
          data-testid="difficulty"
        >
          {(['easy', 'normal', 'hard', 'very_hard'] as const).map((d) => (
            <option key={d} value={d}>
              {t(`difficulty.${d}`)}
            </option>
          ))}
        </select>
        <p className={styles.note}>{t(`difficulty.${difficulty}.note`)}</p>
        <label htmlFor="seed">{t('newGame.seed')}</label>
        <input
          id="seed"
          value={seed}
          inputMode="numeric"
          onChange={(e) => setSeed(e.target.value)}
          data-testid="seed"
        />
        <div className={styles.dialogButtons}>
          <button type="button" className={styles.button} onClick={onCancel}>
            {t('dialog.cancel')}
          </button>
          <button
            type="submit"
            className={styles.primary}
            disabled={!valid}
            data-testid="start-game"
          >
            {t('newGame.start')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Phase 12b: the interface sizes offered in Settings (75–200%). */
export const UI_SIZES = [75, 90, 100, 115, 130, 150, 175, 200] as const;
export type UiPct = (typeof UI_SIZES)[number];

export interface SettingsView {
  scrollPct: 50 | 100 | 200;
  uiPct: UiPct;
  colourBlind: boolean;
  /** Phase 12b: Atkinson Hyperlegible instead of the period typefaces. */
  readableFont: boolean;
  pacing: 1 | 2;
  map: '3d' | '2d';
  graphics: 'auto' | 'high' | 'medium' | 'low';
  /** Phase 14b: the camera flies to great moments (3D map). */
  cinematics: boolean;
  /** Phase 19: a mark on the name of every town with a wonder. */
  wonderMarks: boolean;
  /** Names of realms, seas, rivers and regions written across the map. */
  mapNames: boolean;
  faithCards: 'all' | 'important' | 'mine';
  /** Phase 12a: the look of the interface. */
  theme: 'lacquer' | 'vellum' | 'clean';
  /** Phase 15b: a courtier's hints (on by default). */
  advisor: boolean;
  /** Phase 16a: offer to report problems when something goes wrong (off by default). */
  offerReports: boolean;
}

/** Phase 11: sound settings (0–100 per channel). */
export interface SoundSettingsView {
  master: number;
  music: number;
  ambience: number;
  ui: number;
  voice: number;
  muteOnBlur: boolean;
  sacred: boolean;
}

function SoundSettings({
  value,
  onChange,
  regions,
  preview,
  onPreview,
}: {
  value: SoundSettingsView;
  onChange: (v: SoundSettingsView) => void;
  regions?: { id: string; name: string }[];
  preview?: string | null;
  onPreview?: (id: string | null) => void;
}) {
  const slider = (key: 'master' | 'music' | 'ambience' | 'ui' | 'voice', disabled = false) => (
    <>
      <label htmlFor={`snd-${key}`}>{t(`sound.${key}`)}</label>
      <span className={styles.sliderRow}>
        <input
          id={`snd-${key}`}
          type="range"
          min={0}
          max={100}
          step={5}
          value={value[key]}
          disabled={disabled}
          onChange={(e) => onChange({ ...value, [key]: Number(e.target.value) })}
          data-testid={`snd-${key}`}
        />
        <output>{value[key]}</output>
      </span>
    </>
  );
  return (
    <fieldset className={styles.soundBox} data-testid="sound-settings">
      <legend>{t('sound.title')}</legend>
      <div className={styles.settingsGrid}>
        {slider('master')}
        {slider('music')}
        {slider('ambience')}
        {slider('ui')}
        {slider('voice', true)}
        <label htmlFor="snd-blur">{t('sound.muteOnBlur')}</label>
        <input
          id="snd-blur"
          type="checkbox"
          checked={value.muteOnBlur}
          onChange={(e) => onChange({ ...value, muteOnBlur: e.target.checked })}
          data-testid="snd-blur"
        />
        <label htmlFor="snd-sacred">{t('sound.sacred')}</label>
        <input
          id="snd-sacred"
          type="checkbox"
          checked={value.sacred}
          onChange={(e) => onChange({ ...value, sacred: e.target.checked })}
          data-testid="snd-sacred"
        />
        {regions && onPreview && (
          <>
            <label htmlFor="snd-preview">{t('sound.preview')}</label>
            <select
              id="snd-preview"
              value={preview ?? ''}
              onChange={(e) => onPreview(e.target.value || null)}
              data-testid="snd-preview"
            >
              <option value="">{t('sound.previewOff')}</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </>
        )}
      </div>
      <p className={styles.note}>{t('sound.note')}</p>
    </fieldset>
  );
}

/** Settings (Phase 8): kept in this browser; changes apply at once. */
export function SettingsDialog({
  value,
  onChange,
  onClose,
  onCredits,
  onAchievements,
  onKeys,
  sound,
  onSound,
  regions,
  preview,
  onPreview,
  onReport,
  nudge,
  onNudge,
}: {
  value: SettingsView;
  onChange: (v: SettingsView) => void;
  onClose: () => void;
  onCredits?: () => void;
  /** Phase 16b: the achievements window. */
  onAchievements?: () => void;
  /** Phase 12b: opens the key list, where keys are changed. */
  onKeys?: () => void;
  sound?: SoundSettingsView;
  onSound?: (v: SoundSettingsView) => void;
  regions?: { id: string; name: string }[];
  preview?: string | null;
  onPreview?: (id: string | null) => void;
  /** Phase 16a: opens the problem report. */
  onReport?: () => void;
  /** Design review, batch 4: quiet-turn decisions for the player's realm (kept in the save). */
  nudge?: boolean | undefined;
  onNudge?: ((on: boolean) => void) | undefined;
}) {
  return (
    <Modal title={t('settings.title')} onCancel={onClose}>
      <div className={styles.settingsGrid} data-testid="settings">
        <label htmlFor="set-theme">{t('settings.theme')}</label>
        <select
          id="set-theme"
          value={value.theme}
          onChange={(e) => onChange({ ...value, theme: e.target.value as SettingsView['theme'] })}
          data-testid="set-theme"
        >
          <option value="lacquer">{t('settings.themeLacquer')}</option>
          <option value="vellum">{t('settings.themeVellum')}</option>
          <option value="clean">{t('settings.themeClean')}</option>
        </select>
        <label htmlFor="set-map">{t('settings.map')}</label>
        <select
          id="set-map"
          value={value.map}
          onChange={(e) => onChange({ ...value, map: e.target.value === '2d' ? '2d' : '3d' })}
          data-testid="set-map"
        >
          <option value="3d">{t('settings.map3d')}</option>
          <option value="2d">{t('settings.map2d')}</option>
        </select>
        {/* (Speed pass 5: on the 2D map too, where a slow computer needs Low the most.) */}
        <label
          htmlFor="set-graphics"
          title={value.map === '2d' ? t('settings.graphics2dHint') : undefined}
        >
          {t('settings.graphics')}
        </label>
        <select
          id="set-graphics"
          value={value.graphics}
          onChange={(e) =>
            onChange({ ...value, graphics: e.target.value as SettingsView['graphics'] })
          }
          data-testid="set-graphics"
        >
          <option value="auto">{t('settings.graphicsAuto')}</option>
          <option value="high">{t('settings.graphicsHigh')}</option>
          <option value="medium">{t('settings.graphicsMedium')}</option>
          <option value="low">{t('settings.graphicsLow')}</option>
        </select>
        {value.map === '3d' && (
          <>
            <label htmlFor="set-cinematics">{t('settings.cinematics')}</label>
            <input
              id="set-cinematics"
              type="checkbox"
              checked={value.cinematics}
              onChange={(e) => onChange({ ...value, cinematics: e.target.checked })}
              data-testid="set-cinematics"
            />
          </>
        )}
        <label htmlFor="set-map-names">{t('settings.mapNames')}</label>
        <input
          id="set-map-names"
          type="checkbox"
          checked={value.mapNames}
          onChange={(e) => onChange({ ...value, mapNames: e.target.checked })}
          data-testid="set-map-names"
        />
        <label htmlFor="set-wonder-marks">{t('settings.wonderMarks')}</label>
        <input
          id="set-wonder-marks"
          type="checkbox"
          checked={value.wonderMarks}
          onChange={(e) => onChange({ ...value, wonderMarks: e.target.checked })}
          data-testid="set-wonder-marks"
        />
        <label htmlFor="set-faith-cards">{t('settings.faithCards')}</label>
        <select
          id="set-faith-cards"
          value={value.faithCards}
          onChange={(e) =>
            onChange({ ...value, faithCards: e.target.value as SettingsView['faithCards'] })
          }
          data-testid="set-faith-cards"
        >
          <option value="all">{t('settings.faithCards.all')}</option>
          <option value="important">{t('settings.faithCards.important')}</option>
          <option value="mine">{t('settings.faithCards.mine')}</option>
        </select>
        <label htmlFor="set-reports" title={t('settings.offerReportsHint')}>
          {t('settings.offerReports')}
        </label>
        <input
          id="set-reports"
          type="checkbox"
          checked={value.offerReports}
          onChange={(e) => onChange({ ...value, offerReports: e.target.checked })}
          data-testid="set-reports"
        />
        <label htmlFor="set-advisor">{t('settings.advisor')}</label>
        <input
          id="set-advisor"
          type="checkbox"
          checked={value.advisor}
          onChange={(e) => onChange({ ...value, advisor: e.target.checked })}
          data-testid="set-advisor"
        />
        {onNudge && nudge !== undefined && (
          <>
            <label htmlFor="set-nudge" title={t('settings.nudgeHint')}>
              {t('settings.nudge')}
            </label>
            <input
              id="set-nudge"
              type="checkbox"
              checked={nudge}
              onChange={(e) => onNudge(e.target.checked)}
              data-testid="set-nudge"
            />
          </>
        )}
        <label htmlFor="set-scroll">{t('settings.scroll')}</label>
        <select
          id="set-scroll"
          value={value.scrollPct}
          onChange={(e) =>
            onChange({ ...value, scrollPct: Number(e.target.value) as SettingsView['scrollPct'] })
          }
          data-testid="set-scroll"
        >
          <option value={50}>{t('settings.slow')}</option>
          <option value={100}>{t('settings.normal')}</option>
          <option value={200}>{t('settings.fast')}</option>
        </select>
        <label htmlFor="set-ui">{t('settings.ui')}</label>
        <select
          id="set-ui"
          value={value.uiPct}
          onChange={(e) =>
            onChange({ ...value, uiPct: Number(e.target.value) as SettingsView['uiPct'] })
          }
          data-testid="set-ui"
        >
          {UI_SIZES.map((p) => (
            <option key={p} value={p}>
              {p}%
            </option>
          ))}
        </select>
        <label htmlFor="set-cb">{t('settings.colourBlind')}</label>
        <select
          id="set-cb"
          value={value.colourBlind ? 'on' : 'off'}
          onChange={(e) => onChange({ ...value, colourBlind: e.target.value === 'on' })}
          data-testid="set-cb"
        >
          <option value="off">{t('settings.off')}</option>
          <option value="on">{t('settings.on')}</option>
        </select>
        <label htmlFor="set-font">{t('settings.readableFont')}</label>
        <input
          id="set-font"
          type="checkbox"
          checked={value.readableFont}
          onChange={(e) => onChange({ ...value, readableFont: e.target.checked })}
          data-testid="set-font"
        />
      </div>
      {sound && onSound && (
        <SoundSettings
          value={sound}
          onChange={onSound}
          regions={regions}
          preview={preview}
          onPreview={onPreview}
        />
      )}
      <p className={styles.note}>{t('settings.note')}</p>
      <div className={styles.dialogButtons}>
        {onKeys && (
          <button
            type="button"
            className={styles.button}
            onClick={onKeys}
            data-testid="keys-button"
          >
            {t('keys.open')}
          </button>
        )}
        {onReport && (
          <button
            type="button"
            className={styles.button}
            onClick={onReport}
            data-testid="report-button"
          >
            {t('report.open')}
          </button>
        )}
        {onAchievements && (
          <button
            type="button"
            className={styles.button}
            onClick={onAchievements}
            data-testid="achievements-button"
          >
            {t('achievements.open')}
          </button>
        )}
        {onCredits && (
          <button
            type="button"
            className={styles.button}
            onClick={onCredits}
            data-testid="credits-button"
          >
            {t('credits.open')}
          </button>
        )}
        <button
          type="button"
          className={styles.primary}
          onClick={onClose}
          data-testid="settings-done"
        >
          {t('settings.done')}
        </button>
      </div>
    </Modal>
  );
}

/**
 * Phase 16a: the problem report. The player reads all of it before anything is sent; sending opens
 * GitHub's "new issue" page with it filled in, in a new tab.
 */
export function ReportDialog({
  text,
  url,
  onDownload,
  onClose,
}: {
  text: string;
  url: string;
  onDownload?: (() => void) | undefined;
  onClose: () => void;
}) {
  return (
    <Modal title={t('report.title')} onCancel={onClose}>
      <p>{t('report.intro')}</p>
      <pre className={styles.reportText} data-testid="report-text">
        {text}
      </pre>
      <p className={styles.note}>{t('report.privacy')}</p>
      <div className={styles.dialogButtons}>
        <button type="button" className={styles.button} onClick={onClose}>
          {t('dialog.close')}
        </button>
        {onDownload && (
          <button
            type="button"
            className={styles.button}
            onClick={onDownload}
            data-testid="report-save"
          >
            {t('report.download')}
          </button>
        )}
        <a
          className={styles.primary}
          href={url}
          target="_blank"
          rel="noreferrer noopener"
          data-testid="report-send"
        >
          {t('report.send')}
        </a>
      </div>
    </Modal>
  );
}

/** Phase 16a: something went wrong, and the player has asked to be offered a report. */
export function ErrorNotice({ onReport, onClose }: { onReport: () => void; onClose: () => void }) {
  return (
    <div className={styles.updateBanner} role="alert" data-testid="error-notice">
      <span>{t('report.notice')}</span>
      <button type="button" className={styles.smallButton} onClick={onReport}>
        {t('report.open')}
      </button>
      <button type="button" className={styles.linkButton} onClick={onClose}>
        {t('dialog.close')}
      </button>
    </div>
  );
}
