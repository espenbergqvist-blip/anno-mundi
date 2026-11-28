import { useState } from 'react';
import { t } from './i18n.ts';
import styles from './ui.module.css';

export interface LegendProps {
  terrain: { key: string; color: string }[];
  openOceanColor: string;
  riverColor: string;
}

export function Legend({ terrain, openOceanColor, riverColor }: LegendProps) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button
        type="button"
        className={styles.legendToggle}
        onClick={() => setOpen(true)}
        aria-expanded={false}
      >
        {t('legend.toggle')}
      </button>
    );
  }
  return (
    <section className={styles.legend} aria-label={t('legend.title')}>
      <button
        type="button"
        className={styles.close}
        onClick={() => setOpen(false)}
        aria-label={t('settlement.close')}
      >
        ×
      </button>
      <h3>{t('legend.title')}</h3>
      <div className={styles.legendGrid}>
        {terrain.map((k) => (
          <Row
            key={k.key}
            swatch={<span className={styles.legendSwatch} style={{ background: k.color }} />}
            label={t(`terrain.${k.key}`)}
          />
        ))}
        <Row
          swatch={<span className={styles.legendSwatch} style={{ background: openOceanColor }} />}
          label={t('legend.openOcean')}
        />
        <Row
          swatch={
            <span
              className={styles.legendSwatch}
              style={{
                background: 'transparent',
                borderColor: riverColor,
                borderWidth: '0 0 3px 0',
              }}
            />
          }
          label={t('legend.river')}
        />
        <Row
          swatch={
            <span
              className={styles.swatch}
              style={{
                background: '#c23b3b',
                width: 14,
                height: 14,
                borderWidth: 2,
                borderColor: '#fff',
              }}
            />
          }
          label={t('legend.capital')}
        />
        <Row
          swatch={<span className={styles.swatch} style={{ background: '#c23b3b' }} />}
          label={t('legend.settlement')}
        />
      </div>
      <p className={styles.legendNote}>{t('legend.note')}</p>
    </section>
  );
}

function Row({ swatch, label }: { swatch: React.ReactNode; label: string }) {
  return (
    <>
      {swatch}
      <span>{label}</span>
    </>
  );
}
