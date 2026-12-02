import { useMemo, useState } from 'react';
import { t } from './i18n.ts';
import { RealmMark } from './emblems/RealmMark.tsx';
import styles from './ui.module.css';
import type { EncyclopediaSectionView } from './views.ts';

/**
 * The encyclopedia (Phase 8): sections as tabs, a search box, a list and the chosen entry with
 * where its information comes from. Everything is generated from the data files.
 */
export function Encyclopedia({
  sections,
  onClose,
}: {
  sections: EncyclopediaSectionView[];
  onClose: () => void;
}) {
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? '');
  const [query, setQuery] = useState('');
  const [entryId, setEntryId] = useState<string | null>(null);
  const section = sections.find((s) => s.id === sectionId) ?? sections[0];
  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      (section?.entries ?? []).filter(
        (e) =>
          !q ||
          e.name.toLowerCase().includes(q) ||
          e.subtitle.toLowerCase().includes(q) ||
          e.id.includes(q),
      ),
    [section, q],
  );
  const entry = shown.find((e) => e.id === entryId) ?? shown[0] ?? null;
  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label={t('ency.title')}>
      <div className={styles.dialogTree} data-testid="encyclopedia">
        <h2>{t('ency.title')}</h2>
        <div className={styles.encyTabs} role="tablist">
          {sections.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={s.id === section?.id}
              className={s.id === section?.id ? styles.encyTabOn : styles.encyTab}
              onClick={() => {
                setSectionId(s.id);
                setEntryId(null);
              }}
              data-testid={`ency-tab-${s.id}`}
            >
              {s.title} <small>({s.entries.length})</small>
            </button>
          ))}
        </div>
        <input
          type="search"
          className={styles.encySearch}
          placeholder={t('ency.search')}
          aria-label={t('ency.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="ency-search"
        />
        {section?.note && <p className={styles.note}>{section.note}</p>}
        <div className={styles.encyLayout}>
          <ul className={styles.encyList} data-testid="ency-list">
            {shown.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className={e.id === entry?.id ? styles.encyItemOn : styles.encyItem}
                  onClick={() => setEntryId(e.id)}
                  data-testid={`ency-item-${e.id}`}
                >
                  {e.color && <RealmMark id={e.id} color={e.color} size={16} />}
                  {e.name}
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className={styles.note}>{t('ency.none')}</li>}
          </ul>
          {entry && (
            <article className={styles.encyEntry} data-testid="ency-entry">
              <h3>
                {entry.color && <RealmMark id={entry.id} color={entry.color} size={40} />}
                {entry.name}
              </h3>
              <p className={styles.note}>{entry.subtitle}</p>
              {entry.text && <p>{entry.text}</p>}
              <dl className={styles.encyFacts}>
                {entry.facts.map((f) => (
                  <div key={f.label}>
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
              <p className={styles.note} data-testid="ency-provenance">
                <b>{t(`provenance.status.${entry.provenance.status}`)}</b> — {entry.provenance.note}
                {entry.provenance.sources.length > 0 && (
                  <> · {t('ency.sources', { list: entry.provenance.sources.join('; ') })}</>
                )}
              </p>
            </article>
          )}
        </div>
        <button type="button" className={styles.button} onClick={onClose}>
          {t('settlement.close')}
        </button>
      </div>
    </div>
  );
}
