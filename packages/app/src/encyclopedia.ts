/**
 * The encyclopedia (Phase 8; brief §10): every realm, culture, religion, unit, building,
 * technology and source, generated from the data files with each entry's provenance.
 * Nothing here is written by hand: a new data record appears automatically.
 */
import type { Provenance } from '@anno/sim';
import {
  effectText,
  t,
  wonderDates,
  type EncyclopediaEntryView,
  type EncyclopediaSectionView,
} from '@anno/ui';
import {
  authorities,
  balanceArray,
  buildings,
  cultures,
  factionById,
  factions,
  faithForms,
  holySites,
  monuments,
  religions,
  claimants,
  movementDefs,
  religiousOrders,
  settlementById,
  sources,
  technologies,
  units,
} from './staticData.ts';

/** Phase 17b-2 (N11): top building levels cost more than their listed price. */
const levelCost = (cost: number, level: number) => {
  const pct = balanceArray('construction.levelCostPct');
  return Math.trunc((cost * (pct[Math.min(level, pct.length) - 1] ?? 100)) / 100);
};
const cultureName = (id: string) => cultures.find((c) => c.id === id)?.name ?? id;
const religionName = (id: string) => religions.find((r) => r.id === id)?.name ?? id;
const buildingName = (id: string) => buildings.find((b) => b.id === id)?.name ?? id;
const techName = (id: string) => technologies.find((x) => x.id === id)?.name ?? id;
const placeName = (id: string) => settlementById.get(id)?.name ?? id;
const realmName = (id: string) => factionById.get(id)?.name ?? id;
const yes = (b: boolean) => t(b ? 'ency.yes' : 'ency.no');
const list = (xs: string[]) => (xs.length ? xs.join(', ') : '—');

function prov(p: Provenance): EncyclopediaEntryView['provenance'] {
  return {
    status: p.status,
    note: p.note,
    sources: p.sourceIds.map((id) => {
      const s = sources.find((x) => x.id === id);
      return s ? `${s.author}, ${s.title}${s.year ? ` (${s.year})` : ''}` : id;
    }),
  };
}

const byName = (a: EncyclopediaEntryView, b: EncyclopediaEntryView) =>
  a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1);

function realms(): EncyclopediaEntryView[] {
  return factions
    .map((f) => ({
      id: f.id,
      name: f.name,
      subtitle: t(`ency.tier.${f.tier}`),
      color: f.color,
      facts: [
        { label: t('ency.endonyms'), value: list(f.endonyms.map((n) => n.name)) },
        { label: t('ency.culture'), value: cultureName(f.culture) },
        { label: t('ency.religion'), value: religionName(f.religion) },
        { label: t('ency.capital'), value: f.tier === 'emergent' ? '—' : placeName(f.capital) },
        { label: t('ency.heartland'), value: list(f.heartland.map(placeName)) },
        { label: t('ency.rivals'), value: list(f.rivals.map(realmName)) },
        { label: t('ency.femaleRulers'), value: yes(f.femaleRulersAllowed) },
      ],
      provenance: prov(f.provenance),
    }))
    .sort(byName);
}

function cultureEntries(): EncyclopediaEntryView[] {
  return cultures
    .map((c) => ({
      id: c.id,
      name: c.name,
      subtitle: c.group
        ? t('ency.cultureOfGroup', { group: cultureName(c.group) })
        : t('ency.cultureGroup'),
      facts: [
        ...(c.group
          ? []
          : [
              {
                label: t('ency.groupMembers'),
                value: list(cultures.filter((x) => x.group === c.id).map((x) => x.name)),
              },
            ]),
        { label: t('ency.succession'), value: t(`ency.law.${c.successionLaw}`) },
        { label: t('ency.comingOfAge'), value: String(c.comingOfAge) },
        { label: t('ency.horses'), value: yes(c.hasHorses) },
        { label: t('ency.camels'), value: yes(c.hasCamels) },
        { label: t('ency.elephants'), value: yes(c.hasElephants) },
        { label: t('ency.deepWater'), value: yes(c.deepWater) },
        {
          label: t('ency.uniqueBuilding'),
          value: c.uniqueBuilding ? buildingName(c.uniqueBuilding) : '—',
        },
        {
          label: t('ency.realms'),
          value: list(factions.filter((f) => f.culture === c.id).map((f) => f.name)),
        },
      ],
      provenance: prov(c.provenance),
    }))
    .sort(byName);
}

function religionEntries(): EncyclopediaEntryView[] {
  return religions
    .map((r) => ({
      id: r.id,
      name: r.name,
      subtitle: r.minorityOnly ? t('ency.minorityFaith') : t('ency.faith'),
      facts: [
        { label: t('ency.clergy'), value: r.clericName },
        {
          label: t('ency.placeOfWorship'),
          value: r.placeOfWorshipChain ? buildingName(r.placeOfWorshipChain) : '—',
        },
        { label: t('ency.authority'), value: r.authority ? realmName(r.authority) : '—' },
        // Phase 18b: how the faith is led, its holy places and its orders.
        {
          label: t('ency.form'),
          value: (() => {
            const f = faithForms.find((x) => x.religion === r.id);
            return f ? t(`religion.form.${f.form}`, { institution: f.institution }) : '—';
          })(),
        },
        {
          label: t('ency.office'),
          value: list(authorities.filter((a) => a.religion === r.id).map((a) => a.name)),
        },
        {
          label: t('ency.holySites'),
          value: list(
            holySites
              .filter((x) => x.faiths.includes(r.id))
              .map((x) => `${x.name} (${settlementById.get(x.settlement)?.name ?? x.settlement})`),
          ),
        },
        {
          label: t('ency.orders'),
          value: list(religiousOrders.filter((x) => x.religion === r.id).map((x) => x.name)),
        },
        {
          label: t('ency.movements'),
          value: list(
            movementDefs.filter((x) => x.religion === r.id).map((x) => `${x.name} (${x.fromYear})`),
          ),
        },
        {
          label: t('ency.claimants'),
          value: list(
            claimants
              .filter((x) => authorities.find((a) => a.id === x.office)?.religion === r.id)
              .map((x) => `${x.title} ${x.name} (${settlementById.get(x.seat)?.name ?? x.seat})`),
          ),
        },
        {
          label: t('ency.realms'),
          value: list(factions.filter((f) => f.religion === r.id).map((f) => f.name)),
        },
      ],
      provenance: prov(r.provenance),
    }))
    .sort(byName);
}

function unitEntries(): EncyclopediaEntryView[] {
  return units
    .map((u) => {
      const [chain, level] = u.recruitFrom;
      const facts = [
        { label: t('ency.culture'), value: cultureName(u.culture) },
        { label: t('ency.men'), value: String(u.men) },
        ...(['attack', 'defence', 'armour', 'morale', 'missile', 'charge'] as const).map((k) => ({
          label: t(`ency.stat.${k}`),
          value: String(u[k]),
        })),
        { label: t('ency.cost'), value: t('ency.coin', { n: u.cost }) },
        { label: t('ency.upkeep'), value: t('ency.coinYear', { n: u.upkeep }) },
        { label: t('ency.recruitTime'), value: t('ency.turns', { n: u.turns }) },
        {
          label: t('ency.recruitFrom'),
          value: u.tags.includes('bodyguard')
            ? t('ency.bodyguard')
            : level === 0
              ? t('ency.anyTown')
              : t('ency.buildingLevel', { name: buildingName(chain), level }),
        },
      ];
      if (u.requiresTech)
        facts.push({ label: t('ency.needsTech'), value: techName(u.requiresTech) });
      if (u.capacity !== undefined)
        facts.push({ label: t('ency.capacity'), value: String(u.capacity) });
      return {
        id: u.id,
        name: u.name,
        subtitle: u.tags.map((x) => t(`ency.tag.${x}`)).join(' · '),
        facts,
        text: u.description,
        provenance: prov(u.provenance),
      };
    })
    .sort(byName);
}

function buildingEntries(): EncyclopediaEntryView[] {
  return buildings
    .map((b) => {
      const needs = [
        b.cityOnly ? t('ency.cityOnly') : '',
        b.castleOnly ? t('ency.castleOnly') : '',
        b.coastal ? t('ency.coastal') : '',
        b.requiresResource.length
          ? t('ency.needsResource', { list: b.requiresResource.join(', ') })
          : '',
        b.requiresReligion ? religionName(b.requiresReligion) : '',
        b.requiresCulture ? cultureName(b.requiresCulture) : '',
        b.requiresFaction ? t('ency.landmarkOf', { realm: realmName(b.requiresFaction) }) : '',
      ].filter(Boolean);
      return {
        id: b.id,
        name: b.name,
        subtitle: t(`ency.category.${b.category}`),
        facts: [
          { label: t('ency.requires'), value: list(needs) },
          ...b.levels.map((l) => ({
            label: t('ency.level', { n: l.level, name: l.name }),
            value: [
              t('ency.levelCost', {
                cost: levelCost(l.cost, l.level),
                years: l.years,
                tier: l.minTier,
              }),
              l.requiresTech ? t('ency.needsTechShort', { name: techName(l.requiresTech) }) : '',
              ...l.effects.map((e) => effectText(e.kind, e.value)),
            ]
              .filter(Boolean)
              .join(' · '),
          })),
        ],
        provenance: prov(b.provenance),
      };
    })
    .sort(byName);
}

function techEntries(): EncyclopediaEntryView[] {
  return technologies
    .map((x) => ({
      id: x.id,
      name: x.name,
      subtitle: t(`era.${x.era}`),
      facts: [
        { label: t('ency.holders1000'), value: list(x.holders1000.map(cultureName)) },
        {
          label: t('ency.origins'),
          value: list(x.origins.map((o) => `${cultureName(o.culture)} (${o.year})`)),
        },
        {
          label: t('ency.effects'),
          value: list(
            x.effects.map((e) =>
              e.kind === 'deepWater' ? t('ency.deepWaterEffect') : effectText(e.kind, e.value),
            ),
          ),
        },
        { label: t('ency.spread'), value: `${x.spreadPct ?? 100}%` },
      ],
      text: x.description,
      provenance: prov(x.provenance),
    }))
    .sort(byName);
}

/** Phase 19: the 150 great buildings, with where they stand and what is known of their dates. */
function wonderEntries(): EncyclopediaEntryView[] {
  return monuments
    .map((m) => ({
      id: m.id,
      name: m.name,
      subtitle: `${t(`wonder.rank.${m.rank}`)} · ${t(`wonder.region.${m.region}`)}`,
      facts: [
        ...(m.localName ? [{ label: t('ency.localName'), value: m.localName.name }] : []),
        { label: t('ency.town'), value: placeName(m.settlement) },
        { label: t('ency.built'), value: wonderDates({ ...m, approx: m.datesApprox }) },
        {
          label: t('ency.standing1000'),
          value: yes(m.standing),
        },
        { label: t('ency.faiths'), value: list(m.faiths.map(religionName)) },
      ],
      text: `${m.history} ${m.why}`,
      provenance: prov(m.provenance),
    }))
    .sort(byName);
}

function sourceEntries(): EncyclopediaEntryView[] {
  return sources
    .map((s) => ({
      id: s.id,
      name: s.title,
      subtitle: s.author,
      facts: [
        { label: t('ency.year'), value: s.year ? String(s.year) : '—' },
        { label: t('ency.publisher'), value: s.publisher ?? '—' },
        { label: t('ency.url'), value: s.url ?? '—' },
        { label: t('ency.consulted'), value: t(`ency.consultedBy.${s.consultedBy}`) },
      ],
      provenance: { status: 'documented' as const, note: s.accessed ?? '', sources: [] },
    }))
    .sort(byName);
}

let cache: EncyclopediaSectionView[] | null = null;

/** Every section, built once from the bundled data. */
export function encyclopedia(): EncyclopediaSectionView[] {
  cache ??= [
    { id: 'realms', title: t('ency.section.realms'), entries: realms() },
    { id: 'cultures', title: t('ency.section.cultures'), entries: cultureEntries() },
    { id: 'religions', title: t('ency.section.religions'), entries: religionEntries() },
    { id: 'units', title: t('ency.section.units'), entries: unitEntries() },
    { id: 'buildings', title: t('ency.section.buildings'), entries: buildingEntries() },
    { id: 'wonders', title: t('wonder.title'), entries: wonderEntries() },
    { id: 'technologies', title: t('ency.section.technologies'), entries: techEntries() },
    {
      id: 'sources',
      title: t('ency.section.sources'),
      note: t('ency.sourcesNote', { n: sources.length }),
      entries: sourceEntries(),
    },
  ];
  return cache;
}
