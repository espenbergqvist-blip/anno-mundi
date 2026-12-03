/**
 * Phase 13b: the Chronicle window. The realm's history in chapters, one per reign: the ruler's
 * portrait, the reign's opening line with a drop cap, the years in annal style, and an obituary
 * when the reign has ended. "Export" opens the same text as a printable page in a new tab.
 */
import { useMemo, useRef, useState } from 'react';
import { t } from './i18n.ts';
import { Portrait, portraitUrl, type PortraitPerson } from './portraits/PortraitOf.tsx';
import {
  buildChronicle,
  namer,
  type ChroniclePerson,
  type ChronicleView,
} from './chronicleText.ts';
import { chronicleHtml } from './chronicleExport.ts';
import styles from './ui.module.css';

/** A ruler as a portrait at a given year (their age then; faded only in the obituary). */
export function chroniclePerson(
  p: ChroniclePerson,
  atYear: number | null,
  nowYear: number,
): PortraitPerson {
  const year = atYear ?? p.deathYear ?? nowYear;
  return {
    id: p.id,
    female: p.female,
    age: p.birthYear === null ? 40 : Math.max(0, year - p.birthYear),
    faction: p.faction,
    rank: 'ruler',
    traits: p.traits.map((x) => x.id),
  };
}

/** The printable page of a Chronicle (portraits drawn as data URLs). */
export function exportChronicle(v: ChronicleView): string {
  return chronicleHtml(v, (id, atYear) => {
    const p = v.people[id];
    return p ? portraitUrl(chroniclePerson(p, atYear, v.year), 'bust') : null;
  });
}

function fileName(v: ChronicleView): string {
  const base = (v.realms[v.realm] ?? v.realm)
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_');
  return `chronicle_${base || 'realm'}_${v.year}.html`;
}

export function Chronicle({
  v,
  onClose,
  onPlaceInHall,
}: {
  v: ChronicleView;
  onClose: () => void;
  /** Phase 16b: keeps this game in the Hall of Chronicles; resolves when it is stored. */
  onPlaceInHall?: (() => Promise<boolean>) | undefined;
}) {
  const [placed, setPlaced] = useState<'no' | 'busy' | 'yes' | 'failed'>('no');
  const chapters = useMemo(() => buildChronicle(v), [v]);
  const book = useRef<HTMLDivElement>(null);
  const realm = namer(v).realm(v.realm);
  const title = t('chronicle.of', { realm: realm.charAt(0).toUpperCase() + realm.slice(1) });
  const startOf = (id: string | null) =>
    v.entries.find((e) => e.kind === 'reign' && e.character === id)?.year ?? null;
  const html = () => exportChronicle(v);
  const openExport = () => {
    const url = URL.createObjectURL(new Blob([html()], { type: 'text/html' }));
    window.open(url, '_blank');
    // The new tab has loaded the page long before this; the URL is only freed later.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([html()], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName(v);
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  const jump = (i: number) =>
    book.current
      ?.querySelector(`[data-chapter="${i}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <div className={styles.backdrop} role="dialog" aria-label={t('chronicle.title')}>
      <div className={styles.chronicleWindow} data-testid="chronicle">
        <div className={styles.chronicleTop}>
          <div>
            <h2 className={styles.chronicleTitle}>{title}</h2>
            <p className={styles.chronicleSub}>{t('chronicle.sub')}</p>
          </div>
          <div className={styles.chronicleButtons}>
            <button
              type="button"
              className={styles.button}
              onClick={openExport}
              title={t('chronicle.exportHint')}
              data-testid="chronicle-export"
            >
              {t('chronicle.export')}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={download}
              data-testid="chronicle-download"
            >
              {t('chronicle.download')}
            </button>
            {onPlaceInHall && (
              <button
                type="button"
                className={styles.button}
                disabled={placed === 'busy'}
                title={t('hall.placeHint')}
                data-testid="chronicle-hall"
                onClick={() => {
                  setPlaced('busy');
                  void onPlaceInHall().then((ok) => setPlaced(ok ? 'yes' : 'failed'));
                }}
              >
                {placed === 'yes'
                  ? t('hall.placed')
                  : placed === 'failed'
                    ? t('hall.failed')
                    : t('hall.place')}
              </button>
            )}
            <button
              type="button"
              className={styles.button}
              onClick={onClose}
              data-testid="chronicle-close"
            >
              {t('dialog.close')}
            </button>
          </div>
        </div>
        {chapters.length > 1 && (
          <nav className={styles.chronicleToc} aria-label={t('chronicle.contents')}>
            {chapters.map((c, i) => (
              <button key={i} type="button" className={styles.filterChip} onClick={() => jump(i)}>
                {c.title} <span className={styles.note}>{c.years}</span>
              </button>
            ))}
          </nav>
        )}
        <div className={styles.chronicleBook} ref={book}>
          {chapters.length === 0 && <p className={styles.note}>{t('chronicle.empty')}</p>}
          {chapters.map((c, i) => {
            const p = c.ruler ? v.people[c.ruler] : undefined;
            const o = c.obituary;
            // The drop cap goes on the reign's opening line, or on its first year if it has none.
            const dropOnAnnal = !c.opening;
            return (
              <section
                key={i}
                className={styles.chronicleChapter}
                data-chapter={i}
                data-testid="chronicle-chapter"
              >
                <header className={styles.chronicleHead}>
                  {p && (
                    <Portrait
                      p={chroniclePerson(p, startOf(c.ruler), v.year)}
                      size={64}
                      crop="bust"
                      title={c.title}
                    />
                  )}
                  <div>
                    <h3 className={styles.chronicleChapterTitle}>{c.title}</h3>
                    <div className={styles.chronicleYears}>{c.years}</div>
                  </div>
                </header>
                {c.opening && <p className={styles.chronicleDropCap}>{c.opening}</p>}
                {c.annal.map((y, k) => {
                  const drop = dropOnAnnal && k === 0;
                  return (
                    <p
                      key={y.year}
                      className={drop ? styles.chronicleDropCap : styles.chronicleText}
                    >
                      {!drop && <span className={styles.chronicleYear}>{y.year}</span>}
                      {y.sentences.join(' ')}
                    </p>
                  );
                })}
                {o && (
                  <aside className={styles.obituary} data-testid="chronicle-obituary">
                    <h4 className={styles.obituaryTitle}>{t('chronicle.obituary')}</h4>
                    <div className={styles.obituaryWho}>
                      {o.person && (
                        <Portrait
                          p={{ ...chroniclePerson(o.person, null, v.year), dead: true }}
                          size={56}
                          crop="bust"
                          title={o.name}
                        />
                      )}
                      <div>
                        <div className={styles.obituaryName}>{o.name}</div>
                        {o.life && <div>{o.life}</div>}
                        <div>{o.reign}</div>
                      </div>
                    </div>
                    {[o.death, o.traits, ...o.deeds, o.succession]
                      .filter((x): x is string => !!x)
                      .map((line, k) => (
                        <p key={k} className={styles.obituaryLine}>
                          {line}
                        </p>
                      ))}
                  </aside>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
