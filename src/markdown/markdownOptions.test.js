// =============================================================================
// markdownOptions.test: testes das opções do Export Markdown
// =============================================================================
// O QUE FAZ
//   O padrão (Compact), a normalização campo a campo, os atalhos (mantendo o
//   formato), a detecção do "Custom" e a tradução para as opções do sheetModel.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import {
  DEFAULT_MARKDOWN_OPTIONS, MARKDOWN_PRESETS, applyMarkdownPreset, markdownPresetOf,
  normalizeMarkdownOptions, toSheetOptions,
} from './markdownOptions';

describe('markdownOptions', () => {
  it('nada gravado vira o Compact em arquivo .md', () => {
    const o = normalizeMarkdownOptions(undefined);
    expect(o).toEqual(DEFAULT_MARKDOWN_OPTIONS);
    expect(o.format).toBe('markdown');
    expect(markdownPresetOf(o)).toBe('compact');
  });

  it('valor inválido cai no padrão campo a campo, sem perder os válidos', () => {
    const o = normalizeMarkdownOptions({
      format: 'slack',
      sections: { spells: false, creatures: true },
      fields: { portrait: false, skills: false },
      detail: { feats: 'full', spells: 'cards' },
      flavor: { items: 'yes' },
    });
    expect(o.format).toBe('markdown');
    expect(o.sections.spells).toBe(false);
    expect(o.sections).not.toHaveProperty('creatures');
    expect(o.fields).not.toHaveProperty('portrait');
    expect(o.fields.skills).toBe(false);
    expect(o.detail.feats).toBe('full');
    expect(o.detail.spells).toBe('table');
    expect(o.flavor.items).toBe(false);
  });

  it('os atalhos do PDF trocam os cartões de magia pela lista', () => {
    expect(MARKDOWN_PRESETS.compact.detail.spells).toBe('table');
    expect(MARKDOWN_PRESETS.standard.detail.spells).toBe('list');
    expect(MARKDOWN_PRESETS.complete.detail.spells).toBe('list');
  });

  it('o atalho mantém o formato e é reconhecido de volta; uma mudança vira Custom', () => {
    const o = applyMarkdownPreset({ format: 'discord' }, 'complete');
    expect(o.format).toBe('discord');
    expect(markdownPresetOf(o)).toBe('complete');
    expect(markdownPresetOf({ ...o, detail: { ...o.detail, items: 'names' } })).toBe('custom');
  });

  it('para o sheetModel: sem criaturas, retrato nem caixas, e magias sempre em tabela', () => {
    const s = toSheetOptions(applyMarkdownPreset({}, 'complete'));
    expect(s.sections.creatures).toBe(false);
    expect(s.fields.portrait).toBe(false);
    expect(s.fields.tableBoxes).toBe(false);
    expect(s.detail.spells).toBe('table');
    expect(s.detail.classFeatures).toBe('full');
  });
});
