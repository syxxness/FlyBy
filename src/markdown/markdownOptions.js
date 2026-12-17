// =============================================================================
// markdownOptions: o que o jogador escolhe pôr na ficha Markdown
// =============================================================================
// O QUE FAZ
//   Puro. A forma das opções do "Export Markdown", os padrões, os atalhos e a
//   normalização de um valor gravado, no molde do pdf/pdfOptions:
//     format      'markdown' (o arquivo .md) | 'discord' (texto para colar no chat)
//     sections    combat, features, spells, inventory, biography
//     fields      skills, attacks, resources, proficiencies
//     detail      classFeatures, subclassFeatures, speciesTraits, feats em
//                 'off' | 'titles' | 'full'; spells em 'table' | 'list';
//                 items em 'names' | 'magic' | 'all'
//     flavor      species, classes, subclasses, items
//
// FUNÇÕES
//   fromPdfPreset(p): um atalho do PDF nos termos do Markdown.
//   pick(value, allowed, fallback), flags(raw, defaults): a validação campo a campo.
//   normalizeMarkdownOptions(raw): as opções completas e válidas.
//   applyMarkdownPreset(opts, preset): as opções com um atalho aplicado (o formato fica).
//   markdownPresetOf(opts): o atalho que as opções reproduzem, ou 'custom'.
//   toSheetOptions(opts): as opções do pdf/sheetModel que o Markdown usa.
//
// DECISÕES E ARMADILHAS
//   - O padrão é o Compact: era o que o export sem opções gerava, e a saída dele não muda.
//   - O que só faz sentido no papel fica de fora: tema, papel, retrato, as caixas de jogo
//     e a seção Summons & forms (os blocos de criatura pedem o bestiário e ficam longos).
//   - Magias só em tabela ou lista: o Markdown não leva os cartões com o texto da magia.
//     Os atalhos Standard e Complete do PDF usam cartões, que aqui viram a lista.
//   - Gravado no aparelho pelo settingsStore, como as opções do PDF; um valor antigo
//     ou corrompido cai no padrão, campo a campo.
// -----------------------------------------------------------------------------

import { FEATURE_GROUPS, PDF_PRESETS, normalizePdfOptions } from '../pdf/pdfOptions';

const FEATURE_DETAIL = ['off', 'titles', 'full'];
const SPELL_DETAIL = ['table', 'list'];
const ITEM_DETAIL = ['names', 'magic', 'all'];
const FIELD_KEYS = ['skills', 'attacks', 'resources', 'proficiencies'];

/** Um atalho do PDF nos termos do Markdown. */
const fromPdfPreset = (p) => ({
  sections: {
    combat: p.sections.combat,
    features: p.sections.features,
    spells: p.sections.spells,
    inventory: p.sections.inventory,
    biography: p.sections.biography,
  },
  fields: Object.fromEntries(FIELD_KEYS.map((k) => [k, p.fields[k]])),
  detail: { ...p.detail, spells: p.detail.spells === 'cards' ? 'list' : 'table' },
  flavor: { ...p.flavor },
});

export const MARKDOWN_PRESETS = {
  compact: fromPdfPreset(PDF_PRESETS.compact),
  standard: fromPdfPreset(PDF_PRESETS.standard),
  complete: fromPdfPreset(PDF_PRESETS.complete),
};

export const DEFAULT_MARKDOWN_OPTIONS = { format: 'markdown', ...structuredClone(MARKDOWN_PRESETS.compact) };

/** O valor se for um dos permitidos. */
const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);

/** Um mapa de booleanos com as chaves do padrão. */
const flags = (raw, defaults) =>
  Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, typeof raw?.[k] === 'boolean' ? raw[k] : d]));

/**
 * As opções completas e válidas, a partir de um valor gravado qualquer.
 * @param {object} [raw]
 */
export function normalizeMarkdownOptions(raw) {
  const d = DEFAULT_MARKDOWN_OPTIONS;
  const detail = raw?.detail ?? {};
  return {
    format: pick(raw?.format, ['markdown', 'discord'], d.format),
    sections: flags(raw?.sections, d.sections),
    fields: flags(raw?.fields, d.fields),
    detail: {
      ...Object.fromEntries(FEATURE_GROUPS.map((g) => [g, pick(detail[g], FEATURE_DETAIL, d.detail[g])])),
      spells: pick(detail.spells, SPELL_DETAIL, d.detail.spells),
      items: pick(detail.items, ITEM_DETAIL, d.detail.items),
    },
    flavor: flags(raw?.flavor, d.flavor),
  };
}

/** As opções com um atalho aplicado; o formato continua o do jogador. */
export function applyMarkdownPreset(opts, preset) {
  const p = MARKDOWN_PRESETS[preset];
  if (!p) return normalizeMarkdownOptions(opts);
  return normalizeMarkdownOptions({ ...opts, ...structuredClone(p) });
}

/** O atalho que as opções reproduzem, ou 'custom'. */
export function markdownPresetOf(opts) {
  const strip = ({ sections, fields, detail, flavor }) => JSON.stringify({ sections, fields, detail, flavor });
  const o = strip(normalizeMarkdownOptions(opts));
  for (const [id, p] of Object.entries(MARKDOWN_PRESETS)) {
    if (o === strip(normalizeMarkdownOptions(p))) return id;
  }
  return 'custom';
}

/** As opções do modelo da ficha (pdf/sheetModel) para estas escolhas. */
export function toSheetOptions(opts) {
  const o = normalizeMarkdownOptions(opts);
  return normalizePdfOptions({
    sections: { ...o.sections, creatures: false },
    fields: { ...o.fields, portrait: false, tableBoxes: false },
    detail: { ...o.detail, spells: 'table' },
    flavor: o.flavor,
  });
}
