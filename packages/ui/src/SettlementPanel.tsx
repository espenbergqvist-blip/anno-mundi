import { useState } from 'react';
import { BuildingsTab, EconomyTab, GarrisonTab, type EconomyActions } from './EconomyTabs.tsx';
import { t } from './i18n.ts';
import styles from './ui.module.css';
import type { ProvenanceView, SettlementEconomyView, SettlementView } from './views.ts';

function ProvenanceBadges({ p }: { p: ProvenanceView }) {
  return (
    <>
      <span className={styles[p.status]}>{t(`provenance.status.${p.status}`)}</span>
      {p.note.includes('[U]') && (
        <span className={styles.uncertain}>{t('provenance.uncertain')}</span>
      )}
    </>
  );
}

function ProvenanceRow({ label, p }: { label: string; p: ProvenanceView }) {
  return (
    <p className={styles.provRow}>
      <span className={styles.provLabel}>{label}</span>
      <ProvenanceBadges p={p} />
      <span className={styles.provNote}>
        {p.note}
        {p.sourceIds.length > 0
          ? ` (${p.sourceIds.join(', ')})`
          : ` · ${t('provenance.noSources')}`}
      </span>
    </p>
  );
}

function Owner({ o }: { o: SettlementView['owner1000'] }) {
  if (!o) return <>{t('settlement.independent')}</>;
  return (
    <>
      <span className={styles.swatch} style={{ background: o.color }} />
      {o.name}
    </>
  );
}

type Tab = 'overview' | 'economy' | 'buildings' | 'garrison';

export interface SettlementPanelProps {
  s: SettlementView;
  econ: SettlementEconomyView | null;
  actions: EconomyActions;
  onClose: () => void;
}

export function SettlementPanel({ s, econ, actions, onClose }: SettlementPanelProps) {
  const [chosen, setTab] = useState<Tab | null>(null);
  // Your own settlements open on the Economy tab once their details arrive.
  const tab: Tab = chosen ?? (econ?.isMine ? 'economy' : 'overview');
  const fieldLabels = Object.keys(s.fieldProvenance).sort();
  const tabs: Tab[] = econ ? ['overview', 'economy', 'buildings', 'garrison'] : ['overview'];
  return (
    <aside className={styles.settlement} aria-label={s.name} data-testid="settlement-panel">
      <button
        type="button"
        className={styles.close}
        onClick={onClose}
        aria-label={t('settlement.close')}
      >
        ×
      </button>
      <h2>{s.name}</h2>
      <p className={styles.subtitle}>
        {s.localNames.map((n) => n.name).join(' · ') || s.modernName}
      </p>
      <div className={styles.tabs} role="tablist">
        {tabs.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            className={tab === k ? styles.tabOn : styles.tab}
            onClick={() => setTab(k)}
            data-testid={`tab-${k}-button`}
          >
            {t(`tab.${k}`)}
          </button>
        ))}
      </div>
      {econ && tab === 'economy' && <EconomyTab e={econ} actions={actions} />}
      {econ && tab === 'buildings' && <BuildingsTab e={econ} actions={actions} />}
      {econ && tab === 'garrison' && <GarrisonTab e={econ} actions={actions} />}
      {tab === 'overview' && (
        <>
          <div className={styles.tags}>
            <span className={styles.tag}>{t(`settlement.type.${s.type}`)}</span>
            <span className={styles.tag}>
              {t('settlement.tier', { tierName: t(`econ.tier.${s.type}.${econ?.tier ?? s.tier}`) })}
            </span>
            {s.isCapital && <span className={styles.tag}>{t('settlement.capital')}</span>}
            {s.greatCity && <span className={styles.tag}>{t('settlement.greatCity')}</span>}
            {s.isPort && <span className={styles.tag}>{t('settlement.port')}</span>}
            {s.onRiver && <span className={styles.tag}>{t('settlement.river')}</span>}
          </div>
          <dl className={styles.facts}>
            <dt>{t('settlement.owner')}</dt>
            <dd>
              <Owner o={s.owner1000} />
              {s.localPolityName && <> — {s.localPolityName}</>}
            </dd>
            {s.currentOwner?.id !== s.owner1000?.id && (
              <>
                <dt>{t('settlement.currentOwner')}</dt>
                <dd>
                  <Owner o={s.currentOwner} />
                </dd>
              </>
            )}
            <dt>{t('settlement.region')}</dt>
            <dd>{s.regionName}</dd>
            <dt>{t('settlement.modernName')}</dt>
            <dd>{s.modernName}</dd>
            <dt>{t('settlement.founded')}</dt>
            <dd>{s.foundedYear ?? t('settlement.foundedUnknown')}</dd>
            {s.localNames.length > 0 && (
              <>
                <dt>{t('settlement.localNames')}</dt>
                <dd>
                  {s.localNames.map((n) => (
                    <div key={n.lang + n.name} lang={n.lang}>
                      {n.name} <small>({n.lang})</small>
                    </div>
                  ))}
                </dd>
              </>
            )}
            <dt>{t('settlement.position')}</dt>
            <dd>
              {s.lat.toFixed(2)}°, {s.lon.toFixed(2)}° ·{' '}
              {t('settlement.tile', { col: s.col, row: s.row })}
            </dd>
          </dl>
          {s.landForced && <p className={styles.note}>{t('settlement.landForced')}</p>}
          <section className={styles.provenance} data-testid="provenance">
            <h3>{t('provenance.title')}</h3>
            <ProvenanceRow label={t('provenance.record')} p={s.provenance} />
            {fieldLabels.map((f) => (
              <ProvenanceRow key={f} label={t(`provenance.field.${f}`)} p={s.fieldProvenance[f]!} />
            ))}
          </section>
        </>
      )}
    </aside>
  );
}
