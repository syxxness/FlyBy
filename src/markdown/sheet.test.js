// =============================================================================
// sheet.test: testes da ficha Markdown
// =============================================================================
// O QUE FAZ
//   Verifica a ficha incompleta, texto livre e magias de classe e de talento.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { createCharacter } from '../schema/character';
import { prepareDb } from '../engine/prepareDb';
import { deriveFromDb } from '../engine/resolve';
import bundle from '../data/srdBundle.json';
import { characterMarkdown } from './sheet';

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
});
