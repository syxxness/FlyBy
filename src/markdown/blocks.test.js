// =============================================================================
// blocks.test: testes dos blocos do livro em Markdown
// =============================================================================
// O QUE FAZ
//   Parágrafo com lead e ênfase, a pontuação do lead, listas aninhadas, quadros,
//   tabelas (com e sem cabeçalho) e a proteção do texto.
//
// FUNÇÕES
//   md(entries): as entries do livro, pelos blocos, em Markdown.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { toBlocks } from '../pdf/entries';
import { blocksMarkdown, runsMarkdown } from './blocks';

const md = (entries) => blocksMarkdown(toBlocks(entries)).join('\n');

describe('blocksMarkdown', () => {
  it('o nome do bloco vira o lead em negrito, com o ponto só quando falta', () => {
    expect(md([{ type: 'entries', name: 'Spellcasting', entries: ['You can cast.'] }]))
      .toBe('**Spellcasting.** You can cast.');
    expect(md([{ type: 'entries', name: 'Ability:', entries: ['Charisma'] }])).toBe('**Ability:** Charisma');
  });

  it('a ênfase fica colada no texto, com os espaços fora dos marcadores', () => {
    expect(runsMarkdown([{ text: 'Hit ' }, { text: 'and run ', b: true }, { text: 'away', i: true }]))
      .toBe('Hit **and run** *away*');
  });

  it('o item de lista com vários parágrafos recua e quadros viram citação', () => {
    const out = md([
      { type: 'list', items: ['One', { type: 'entries', entries: ['First', 'Second'] }] },
      { type: 'inset', name: 'Note', entries: ['Read this.'] },
    ]);
    expect(out).toContain('- One\n- First\n\n  Second');
    expect(out).toContain('> **Note**\n>\n> Read this.');
  });

  it('tabela do livro vira tabela Markdown; sem cabeçalho, ganha um vazio', () => {
    const withHead = md([{ type: 'table', colLabels: ['d6', 'Result'], rows: [['1', 'A | B']] }]);
    expect(withHead).toBe('| d6 | Result |\n| --- | --- |\n| 1 | A \\| B |');
    const noHead = md([{ type: 'table', rows: [['x', 'y']] }]);
    expect(noHead.split('\n')[0]).toBe('|   |   |');
  });

  it('protege o texto livre', () => {
    expect(md(['a <b> & *c*'])).toBe('a &lt;b&gt; &amp; \\*c\\*');
  });
});
