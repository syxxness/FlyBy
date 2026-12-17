// =============================================================================
// sheet.test: testes da ficha Markdown
// =============================================================================
// O QUE FAZ
//   Verifica a ficha incompleta, texto livre e magias de classe e de talento, e as
//   opções: magias em lista, texto completo das features, seções desligadas e o
//   texto dos itens.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { createCharacter } from '../schema/character';
import { prepareDb } from '../engine/prepareDb';
import { deriveFromDb } from '../engine/resolve';
import bundle from '../data/srdBundle.json';
import { characterMarkdown, ordinal } from './sheet';
import { applyMarkdownPreset, normalizeMarkdownOptions } from './markdownOptions';
import models from '../dev/playModels.json';

const db = prepareDb(bundle);

describe('characterMarkdown', () => {
  it('exports a partial character and preserves literal biography text', () => {
    const c = createCharacter({ name: 'Éva *Star*' });
    c.identity.backstory = 'One <two>\n\n[Three](link)';
    const md = characterMarkdown(c, deriveFromDb(c, db), db);
    expect(md).toContain('# Éva \\*Star\\*');
    expect(md).toContain('One &lt;two&gt;');
    expect(md).toContain('\\[Three\\](link)');
    expect(md).not.toMatch(/undefined|NaN|\[object Object\]|## Spellcasting/);
  });

  it('keeps class and feat spell stats separate and escapes table delimiters', () => {
    const c = createCharacter();
    Object.assign(c.classes[0], { classId: 'wizard', source: 'XPHB', level: 5,
      spells: [{ id: 'Fireball', source: 'XPHB', prepared: true }] });
    const derived = deriveFromDb(c, db);
    derived.spellcasting.origins.push({
      kind: 'feat', label: 'Evocation Adept', ability: 'int', abilityMod: 4, saveDc: 15, attackBonus: 7,
      alwaysPrepared: [{ raw: { name: 'Orb | Burst', source: 'AU', level: 1 } }],
    });
    const md = characterMarkdown(c, derived, db);
    expect(md).toContain('Wizard 5');
    expect(md).toContain('Level 3 × 2');
    expect(md).toContain('| 3 | Fireball | Yes |');
    const feat = md.split('### Evocation Adept')[1];
    expect(feat).toContain('**Spell save DC:** 15');
    expect(feat).toContain('**Spell attack:** +7');
    expect(feat).toContain('| 1 | Orb \\| Burst | Always |');
  });

  it('sem opções é o Compact', () => {
    const c = models.find((x) => x.id === 'model-m24-wizard-11');
    const derived = deriveFromDb(c, db);
    expect(characterMarkdown(c, derived, db)).toBe(characterMarkdown(c, derived, db, applyMarkdownPreset({}, 'compact')));
  });

  it('magias em lista por nível, sem a tabela, com as não preparadas em itálico', () => {
    const c = createCharacter();
    Object.assign(c.classes[0], { classId: 'wizard', source: 'XPHB', level: 5,
      spells: [{ id: 'Fireball', source: 'XPHB', prepared: true }, { id: 'Fly', source: 'XPHB', prepared: false }] });
    const md = characterMarkdown(c, deriveFromDb(c, db), db, normalizeMarkdownOptions({ detail: { spells: 'list' } }));
    expect(md).toContain('*Spells in italics are known but not prepared.*');
    expect(md).toMatch(/\*\*Spell save DC:\*\* \d+/);
    expect(md).toContain('- **3rd level:** Fireball, *Fly (C)*');
    expect(md).not.toContain('| Level | Spell |');
  });

  it('o Standard traz o texto das features como título e parágrafos', () => {
    const c = models.find((x) => x.id === 'model-m24-warlock-11');
    const md = characterMarkdown(c, deriveFromDb(c, db), db, applyMarkdownPreset({}, 'standard'));
    expect(md).toContain('### Magical Cunning (Level 2)\n\nYou can perform an esoteric rite');
    expect(md).toContain('#### Misty Visions');
    expect(md).not.toMatch(/undefined|NaN|\[object Object\]|:\.\*\*/);
  });

  it('seções e campos desligados somem', () => {
    const c = models.find((x) => x.id === 'model-m24-warlock-11');
    const off = normalizeMarkdownOptions({
      sections: { combat: false, features: false, spells: false, inventory: false, biography: false },
      fields: { skills: false, attacks: false, resources: false, proficiencies: false },
    });
    const md = characterMarkdown(c, deriveFromDb(c, db), db, off);
    expect(md).not.toMatch(/^##+ /m);
    expect(md).toContain('- **Class:** Warlock 11');
  });

  it('o texto do item vem depois da tabela, sob o nome', () => {
    const c = models.find((x) => x.id === 'model-m24-fighter-3');
    const md = characterMarkdown(c, deriveFromDb(c, db), db, normalizeMarkdownOptions({ detail: { items: 'all' } }));
    const inv = md.split('## Inventory')[1];
    expect(inv).toMatch(/\| --- \|[\s\S]*\n#### \S/);
  });

  it('ordinal em inglês', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st']);
  });
});
