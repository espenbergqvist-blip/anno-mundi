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
        {/* Settlement signs by size and kind (owner request, December 2026). */}
        {(['village', 'town', 'city', 'castle', 'capital'] as const).map((k) => (
          <Row key={k} swatch={<SignSwatch kind={k} />} label={t(`legend.sign.${k}`)} />
        ))}
      </div>
      <p className={styles.legendNote}>{t('legend.note')}</p>
    </section>
  );
}

const SIGN_PATH: Record<'village' | 'town' | 'city' | 'castle' | 'capital', string> = {
  village: 'M8 4.5 A3.5 3.5 0 1 1 7.99 4.5 Z',
  town: 'M8 2.5 L13.5 8 L8 13.5 L2.5 8 Z',
  city: 'M8 1.5 L13.6 4.75 L13.6 11.25 L8 14.5 L2.4 11.25 L2.4 4.75 Z',
  castle: 'M8 2.5 L14 13 L2 13 Z',
  capital: 'M8 1 L9.9 6 L15 6.2 L11 9.4 L12.4 14.5 L8 11.6 L3.6 14.5 L5 9.4 L1 6.2 L6.1 6 Z',
};

/** The shape a settlement shows at far zoom on the 3D map. */
function SignSwatch({ kind }: { kind: keyof typeof SIGN_PATH }) {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden="true">
      <path d={SIGN_PATH[kind]} fill="#c23b3b" stroke="#1c140c" strokeWidth={1.4} />
    </svg>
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
