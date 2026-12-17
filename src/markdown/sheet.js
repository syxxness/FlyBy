// =============================================================================
// sheet: ficha do personagem em Markdown
// =============================================================================
// O QUE FAZ
//   Usa o modelo da ficha PDF (pdf/sheetModel) para gerar texto editável, sem o
//   renderizador PDF. As opções (markdown/markdownOptions) ligam as seções e os
//   campos e escolhem o detalhe: só nomes ou o texto completo das features, magias
//   em tabela ou em lista por nível, o texto dos itens e o flavour.
//
// FUNÇÕES
//   ordinal(n): "1st", "2nd", "3rd", "4th".
//   spellListLine(rows, label): uma linha da lista de magias de um nível.
//   characterMarkdown(character, derived, db, options): gera a ficha.
//
// DECISÕES E ARMADILHAS
//   - Sem opções vale o Compact, e a saída é a de antes das opções.
//   - No modo completo cada feature vira um título com o texto embaixo (uma lista não
//     comporta parágrafos e tabelas); com só os títulos, segue a lista de nomes.
//   - O texto de um item não cabe na célula da tabela: vem depois dela, sob o nome.
//   - Na lista de magias, as que o personagem conhece mas não preparou vão em itálico,
//     com a legenda uma vez só no topo da conjuração.
// -----------------------------------------------------------------------------

import { buildSheetModel } from '../pdf/sheetModel';
import { normalizeMarkdownOptions, toSheetOptions } from './markdownOptions';
import { blocksMarkdown, text } from './blocks';

/** O ordinal em inglês ("1st", "2nd", "3rd", "4th"). */
export function ordinal(n) {
  const s = { 1: 'st', 2: 'nd', 3: 'rd' }[n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th';
  return `${n}${s}`;
}

/** Uma linha da lista de magias de um nível; as não preparadas em itálico. */
function spellListLine(rows, label) {
  const names = rows.map((r) => {
    const tags = [r.c && 'C', r.r && 'R', r.notes].filter(Boolean).join(', ');
    const name = text(r.name) + (tags ? ` (${text(tags)})` : '');
    return r.prepared === 'no' ? `*${name}*` : name;
  });
  return `- **${label}:** ${names.join(', ')}`;
}

/**
 * A ficha de construção, sem o estado temporário de jogo.
 * @param {object} character
 * @param {object} derived
 * @param {object} db
 * @param {object} [options] as opções do markdownOptions; sem elas, o Compact
 */
export function characterMarkdown(character, derived, db, options) {
  const o = normalizeMarkdownOptions(options);
  const m = buildSheetModel(character, derived, db, toSheetOptions(o));
  const { header: h, combat: c, spellcasting: sc, inventory: inv, biography: bio } = m;
  const lines = [`# ${text(h.name) || 'Unnamed character'}`, ''];
  const heading = (title, depth = 2) => lines.push('#'.repeat(depth) + ' ' + text(title), '');
  const fields = (entries) => {
    for (const [key, value] of entries) {
      if (text(value)) lines.push(`- **${text(key)}:** ${text(value)}`);
    }
    lines.push('');
  };
  const table = (columns, rows) => {
    for (const row of [columns, columns.map(() => '---'), ...rows]) {
      lines.push('| ' + row.map(text).join(' | ') + ' |');
    }
    lines.push('');
  };
  const prose = (blocks) => {
    const md = blocksMarkdown(blocks);
    if (md.length) lines.push(...md, '');
  };

  fields([['Level', h.level], ['Class', h.classLine], ['Species', h.species],
    ['Background', h.background], ['Alignment', h.alignment], ['Size', c.size]]);
  if (o.sections.combat) {
    heading('Combat');
    fields([
      ['Armor Class', c.ac], ['Max HP', c.hpMax], ['Hit Dice', c.hitDice],
      ['Initiative', c.initiative], ['Proficiency bonus', c.profBonus],
      ['Speed', [c.speed, ...c.otherSpeeds].filter(Boolean).join(', ')], ['Darkvision', c.darkvision],
      ['Resistances', c.defenses.resist.join(', ')], ['Immunities', c.defenses.immune.join(', ')],
      ['Vulnerabilities', c.defenses.vulnerable.join(', ')],
      ['Passive Perception', c.passives.perception], ['Passive Insight', c.passives.insight],
      ['Passive Investigation', c.passives.investigation],
    ]);
  }
  if (o.fields.attacks && m.attacks.length) {
    heading('Attacks', 3);
    table(['Attack', 'To hit / DC', 'Damage', 'Notes'], m.attacks.map(a => [a.name, a.bonus, a.damage, a.notes]));
  }
  if (o.fields.resources && m.resources.length) {
    heading('Resources', 3);
    table(['Resource', 'Max uses', 'Recovery'], m.resources.map(r => [r.name, r.max, r.recovery]));
  }
  if (o.sections.combat) {
    heading('Abilities and saving throws');
    table(['Ability', 'Score', 'Modifier', 'Save', 'Save proficiency'],
      m.abilities.map(a => [a.name, a.score, a.mod, a.save, a.saveProf ? 'Yes' : '']));
  }
  if (o.fields.skills) {
    heading('Skills');
    table(['Skill', 'Ability', 'Bonus', 'Training'],
      m.skills.map(s => [s.name, s.ability, s.value, ['', 'Proficient', 'Expertise'][s.prof]]));
  }
  if (o.fields.proficiencies && Object.values(m.proficiencies).some(Boolean)) {
    heading('Proficiencies and languages');
    fields([['Armor', m.proficiencies.armor], ['Weapons', m.proficiencies.weapons],
      ['Tools', m.proficiencies.tools], ['Languages', m.proficiencies.languages]]);
  }
  for (const group of o.sections.features ? m.featureGroups : []) {
    if (!group.items.length) continue;
    heading(group.title);
    if (group.flavor) prose(group.flavor);
    for (const item of group.items) {
      const details = [item.tag, ...item.notes].filter(Boolean).join('; ');
      const title = `${text(item.name)}${details ? ' (' + text(details) + ')' : ''}`;
      if (group.detail !== 'full') {
        lines.push(`- ${title}`);
        continue;
      }
      lines.push(`### ${title}`, '');
      prose(item.blocks);
      for (const opt of item.options ?? []) {
        heading(opt.name, 4);
        prose(opt.blocks);
      }
    }
    if (group.detail !== 'full') lines.push('');
  }
  if (o.sections.spells && (sc.slots.length || sc.pact || sc.origins.length)) {
    heading('Spellcasting');
    if (sc.slots.length || sc.pact) {
      fields([['Spell slots', sc.slots.map(s => `Level ${s.level} × ${s.total}`).join(', ')],
        ['Pact slots', sc.pact && `Level ${sc.pact.level} × ${sc.pact.total}`]]);
    }
    const asList = o.detail.spells === 'list';
    if (asList && sc.origins.some((x) => x.rows.some((r) => r.prepared === 'no'))) {
      lines.push('*Spells in italics are known but not prepared.*', '');
    }
    for (const origin of sc.origins) {
      heading(origin.title, 3);
      if (asList) {
        const stats = [['Ability', [origin.ability, origin.mod].join(' ')], ['Spell save DC', origin.dc], ['Spell attack', origin.attack]]
          .filter(([, v]) => text(v))
          .map(([k, v]) => `**${k}:** ${text(v)}`);
        if (stats.length) lines.push(stats.join(' · '), '');
      } else if (origin.ability || origin.dc || origin.attack) {
        fields([['Ability', [origin.ability, origin.mod].join(' ')], ['Spell save DC', origin.dc], ['Spell attack', origin.attack]]);
      }
      if (asList) {
        const levels = [...new Set(origin.rows.map((r) => r.level))];
        for (const lvl of levels) {
          const rows = origin.rows.filter((r) => r.level === lvl);
          lines.push(spellListLine(rows, lvl === 'C' ? 'Cantrips' : `${ordinal(Number(lvl))} level`));
        }
        lines.push('');
        continue;
      }
      table(['Level', 'Spell', 'Prepared', 'Time', 'Range', 'Notes'], origin.rows.map(r => [
        r.level === 'C' ? 'Cantrip' : r.level, r.name, { yes: 'Yes', no: 'No', always: 'Always' }[r.prepared],
        r.time, r.range, [r.c && 'Concentration', r.r && 'Ritual', r.m && 'Material', r.notes].filter(Boolean).join(', '),
      ]));
    }
  }
  if (o.sections.inventory) {
    heading('Inventory');
    fields([['Coins', Object.entries(inv.coins).map(([k, n]) => `${n} ${k}`).join(', ')],
      ['Weight', inv.totalWeight != null ? `${+inv.totalWeight.toFixed(2)} lb` : ''],
      ['Capacity', inv.capacity != null ? `${inv.capacity} lb` : '']]);
    for (const group of inv.groups) {
      heading(group.title, 3);
      table(['Item', 'Quantity', 'Weight', 'Notes'], group.items.map(i => [i.name, i.quantity, i.weight, i.tags.join(', ')]));
      for (const item of group.items) {
        if (!item.flavor && !item.blocks) continue;
        heading(item.name, 4);
        if (item.flavor) prose(item.flavor);
        if (item.blocks) prose(item.blocks);
      }
    }
  }
  const { details, ...sections } = bio;
  if (o.sections.biography && (details.length || Object.values(sections).some(Boolean))) {
    heading('Biography');
    if (details.length) fields(details.map(d => [d.label, d.value]));
    for (const [key, value] of Object.entries(sections)) {
      if (!value) continue;
      heading(key[0].toUpperCase() + key.slice(1), 3);
      lines.push(value.split(/\r?\n/).map(text).join('  \n'), '');
    }
  }
  return lines.join('\n').trimEnd() + '\n';
}
