import { useEffect, useRef, useState } from 'react';
import { t } from './i18n.ts';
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
  onSave,
  onCancel,
}: {
  defaultName: string;
  onSave: (slot: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(defaultName);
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

export interface LoadDialogProps {
  slots: SaveSlotView[];
  onLoad: (slot: string) => void;
  onDelete: (slot: string) => void;
  onImport: (file: File) => void;
  onCancel: () => void;
}

export function LoadDialog({ slots, onLoad, onDelete, onImport, onCancel }: LoadDialogProps) {
  const [confirming, setConfirming] = useState<string | null>(null);
  return (
    <Modal title={t('load.title')} onCancel={onCancel}>
      {slots.length === 0 ? (
        <p className={styles.note}>{t('load.empty')}</p>
      ) : (
        <ul className={styles.slotList}>
          {slots.map((s) => (
            <li key={s.slot}>
              <span className={styles.slotName}>{s.slot}</span>
              <span className={styles.slotMeta}>
                {s.season ? `${t(`top.season.${s.season}`)} ` : ''}
                {t('load.row', { year: s.year, turn: s.turn, hash: s.hash })}
              </span>
              {confirming === s.slot ? (
                <button type="button" className={styles.danger} onClick={() => onDelete(s.slot)}>
                  {t('load.deleteConfirm')}
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.button}
                  onClick={() => setConfirming(s.slot)}
                >
                  {t('load.delete')}
                </button>
              )}
              <button
                type="button"
                className={styles.primary}
                onClick={() => onLoad(s.slot)}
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
  /** Settings (Phase 8): the pacing preselected. */
  defaultPacing?: 1 | 2;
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
  defaultPacing,
  onTutorial,
  onStart,
  onCancel,
}: NewGameDialogProps) {
  const [seed, setSeed] = useState(String(defaultSeed));
  const [pacing, setPacing] = useState<1 | 2>(defaultPacing ?? 2);
  const [faction, setFaction] = useState<string>(defaultFaction);
  const [difficulty, setDifficulty] = useState<'easy' | 'normal' | 'hard' | 'very_hard'>('normal');
  const [campaign, setCampaign] = useState<'short' | 'long'>('long');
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
              <span className={styles.swatch} style={{ background: f.color }} />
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
        <label htmlFor="pacing">{t('newGame.pacing')}</label>
        <select
          id="pacing"
          value={pacing}
          onChange={(e) => setPacing(Number(e.target.value) as 1 | 2)}
          data-testid="pacing"
        >
          <option value={2}>{t('top.pacing.2')}</option>
          <option value={1}>{t('top.pacing.1')}</option>
        </select>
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

export interface SettingsView {
  scrollPct: 50 | 100 | 200;
  uiPct: 90 | 100 | 115 | 130;
  colourBlind: boolean;
  pacing: 1 | 2;
  map: '3d' | '2d';
  graphics: 'auto' | 'high' | 'medium' | 'low';
}

/** Settings (Phase 8): kept in this browser; changes apply at once. */
export function SettingsDialog({
  value,
  onChange,
  onClose,
  onCredits,
}: {
  value: SettingsView;
  onChange: (v: SettingsView) => void;
  onClose: () => void;
  onCredits?: () => void;
}) {
  return (
    <Modal title={t('settings.title')} onCancel={onClose}>
      <div className={styles.settingsGrid} data-testid="settings">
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
        {value.map === '3d' && (
          <>
            <label htmlFor="set-graphics">{t('settings.graphics')}</label>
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
          {[90, 100, 115, 130].map((p) => (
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
        <label htmlFor="set-pacing">{t('settings.pacing')}</label>
        <select
          id="set-pacing"
          value={value.pacing}
          onChange={(e) => onChange({ ...value, pacing: e.target.value === '1' ? 1 : 2 })}
          data-testid="set-pacing"
        >
          <option value={2}>{t('top.pacing.2')}</option>
          <option value={1}>{t('top.pacing.1')}</option>
        </select>
      </div>
      <p className={styles.note}>{t('settings.note')}</p>
      <div className={styles.dialogButtons}>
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
