// =============================================================================
// discord.test: testes do resumo para o Discord
// =============================================================================
// O QUE FAZ
//   Os personagens modelo (SRD) no modelo do Discord: sem tabela, sem entidade HTML,
//   sem as seções de fora, os ataques só das armas equipadas (ou o desarmado), e o corte em mensagens que cabem no limite com os blocos
//   de código fechados em cada parte.
//
// FUNÇÕES
//   render(c): o texto do Discord de um personagem.
//   fences(part): quantas cercas de bloco de código uma parte tem.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { prepareDb } from '../engine/prepareDb';
import { deriveFromDb } from '../engine/resolve';
import { createCharacter } from '../schema/character';
import bundle from '../data/srdBundle.json';
import models from '../dev/playModels.json';
import { DISCORD_LIMIT, discordMarkdown, discordText, splitDiscord } from './discord';

const db = prepareDb(bundle);
const render = (c) => discordMarkdown(c, deriveFromDb(c, db), db);
const fences = (part) => (part.match(/^```/gm) ?? []).length;

describe('discordMarkdown', () => {
  it('um conjurador sai com combate, atributos, ataques e as magias que lança', () => {
    const t = render(models.find((c) => c.id === 'model-m24-warlock-11'));
    expect(t).toMatch(/^# Model 2024 Warlock 11\n/);
    expect(t).toContain('### Combat\n**AC** ');
    expect(t).toContain('### Abilities\n```\nSTR ');
    expect(t).toContain('### Attacks\n- **');
    expect(t).toContain('**Warlock Spells** · DC ');
    expect(t).toMatch(/- \*\*Cantrips:\*\* /);
    expect(t).not.toMatch(/^\|.*\|$/m);
    expect(t).not.toMatch(/### (Features|Resources|Skills|Inventory|Biography)/);
  });

  it('nenhum modelo tem tabela, entidade HTML ou valor quebrado, e cada parte cabe', () => {
    for (const c of models) {
      const t = render(c);
      expect(t, c.id).not.toMatch(/\|\s*---|&amp;|&lt;|&gt;|undefined|NaN|\[object Object\]/);
      for (const part of splitDiscord(t)) {
        expect(part.length, c.id).toBeLessThanOrEqual(DISCORD_LIMIT);
        expect(fences(part) % 2, c.id).toBe(0);
      }
    }
  });

  it('ataques só das armas equipadas, sem os cantrips', () => {
    const attacks = (c) => render(c).split('### Attacks\n')[1].split('\n\n')[0].trim();
    const wizard = models.find((c) => c.id === 'model-m24-wizard-11');
    const list = attacks(wizard);
    expect(list).toMatch(/^- \*\*Dagger\*\* \+\d+ · 1d4\+\d+ piercing/m);
    expect(list).toMatch(/^- \*\*Quarterstaff\*\* /m);
    expect(list).not.toContain('Cantrip');
    expect(list.split('\n')).toHaveLength(2);
  });

  it('sem arma equipada, o Unarmed Strike; o do monge com o dado do Martial Arts', () => {
    const attacks = (c) => render(c).split('### Attacks\n')[1].split('\n\n')[0].trim();
    const bare = (id) => {
      const c = structuredClone(models.find((x) => x.id === id));
      for (const e of c.inventory) e.equipped = false;
      return c;
    };
    expect(attacks(bare('model-m24-fighter-3'))).toMatch(/^- \*\*Unarmed Strike\*\* \+\d+ · \d+ bludgeoning$/);
    expect(attacks(bare('model-m24-monk-11'))).toMatch(/^- \*\*Unarmed Strike\*\* \+\d+ · 1d10\+\d+ bludgeoning$/);
  });

  it('sem conjuração, não há seção de magias', () => {
    const t = render(models.find((c) => c.id === 'model-m24-barbarian-3'));
    expect(t).not.toContain('### Spells');
  });

  it('protege o texto sem entidades e desarma as menções', () => {
    expect(discordText('Tom & *Jerry* @everyone')).toBe('Tom & \\*Jerry\\* @\u200beveryone');
    const c = createCharacter({ name: 'A <b> @here' });
    expect(render(c)).toMatch(/^# A <b> @\u200bhere\n/);
  });
});

describe('splitDiscord', () => {
  it('texto curto é uma mensagem só', () => {
    expect(splitDiscord('# Hi\nthere')).toEqual(['# Hi\nthere']);
  });

  it('corta nos títulos de seção e fecha e reabre o bloco de código cortado', () => {
    const t = render(models.find((c) => c.id === 'model-m24-wizard-20'));
    const parts = splitDiscord(t, 300);
    expect(parts.length).toBeGreaterThan(3);
    for (const part of parts) {
      expect(part.length).toBeLessThanOrEqual(300);
      expect(fences(part) % 2).toBe(0);
    }
    const joined = parts.join('\n').replace(/\n```\n```\n/g, '\n');
    for (const name of ['STR', 'CHA', 'Cantrips']) expect(joined).toContain(name);
    expect(parts.filter((p) => p.startsWith('### ')).length).toBeGreaterThan(1);
  });

  it('uma linha longa demais corta nas vírgulas', () => {
    const line = '- **1st:** ' + Array.from({ length: 200 }, (_, i) => `Spell ${i}`).join(', ');
    const parts = splitDiscord(`# X\n\n### Spells\n${line}`, 500);
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(500);
    expect(parts.join(' ')).toContain('Spell 199');
  });
});
