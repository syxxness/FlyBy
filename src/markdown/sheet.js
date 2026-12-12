// =============================================================================
// sheet: ficha do personagem em Markdown
// =============================================================================
// O QUE FAZ
//   Usa o modelo compacto da ficha para gerar texto editável, sem o renderizador PDF.
//
// FUNÇÕES
//   text(value): protege o texto livre em títulos, listas e células.
//   characterMarkdown(character, derived, db): gera a ficha com tabelas Markdown.
// -----------------------------------------------------------------------------

import { buildSheetModel } from '../pdf/sheetModel';
import { PDF_PRESETS } from '../pdf/pdfOptions';

/** Uma linha de texto literal, inclusive dentro das tabelas. */
function text(value) {
  return String(value ?? '').trim().replace(/\s*[\r\n]+\s*/g, ' ')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replace(/[\\|`*_{}[\]~#]/g, '\\$&');
}

/** A ficha de construção, sem o estado temporário de jogo. */
export function characterMarkdown(character, derived, db) {
  const m = buildSheetModel(character, derived, db, PDF_PRESETS.compact);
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

  fields([['Level', h.level], ['Class', h.classLine], ['Species', h.species],
    ['Background', h.background], ['Alignment', h.alignment], ['Size', c.size]]);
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
  if (m.attacks.length) {
    heading('Attacks', 3);
    table(['Attack', 'To hit / DC', 'Damage', 'Notes'], m.attacks.map(a => [a.name, a.bonus, a.damage, a.notes]));
  }
  if (m.resources.length) {
    heading('Resources', 3);
    table(['Resource', 'Max uses', 'Recovery'], m.resources.map(r => [r.name, r.max, r.recovery]));
  }
  heading('Abilities and saving throws');
  table(['Ability', 'Score', 'Modifier', 'Save', 'Save proficiency'],
    m.abilities.map(a => [a.name, a.score, a.mod, a.save, a.saveProf ? 'Yes' : '']));
  heading('Skills');
  table(['Skill', 'Ability', 'Bonus', 'Training'],
    m.skills.map(s => [s.name, s.ability, s.value, ['', 'Proficient', 'Expertise'][s.prof]]));
  if (Object.values(m.proficiencies).some(Boolean)) {
    heading('Proficiencies and languages');
    fields([['Armor', m.proficiencies.armor], ['Weapons', m.proficiencies.weapons],
      ['Tools', m.proficiencies.tools], ['Languages', m.proficiencies.languages]]);
  }
  for (const group of m.featureGroups) {
    if (!group.items.length) continue;
    heading(group.title);
    for (const item of group.items) {
      const details = [item.tag, ...item.notes].filter(Boolean).join('; ');
      lines.push(`- ${text(item.name)}${details ? ' (' + text(details) + ')' : ''}`);
    }
    lines.push('');
  }
  if (sc.slots.length || sc.pact || sc.origins.length) {
    heading('Spellcasting');
    if (sc.slots.length || sc.pact) {
      fields([['Spell slots', sc.slots.map(s => `Level ${s.level} × ${s.total}`).join(', ')],
        ['Pact slots', sc.pact && `Level ${sc.pact.level} × ${sc.pact.total}`]]);
    }
    for (const o of sc.origins) {
      heading(o.title, 3);
      if (o.ability || o.dc || o.attack) {
        fields([['Ability', [o.ability, o.mod].join(' ')], ['Spell save DC', o.dc], ['Spell attack', o.attack]]);
      }
      table(['Level', 'Spell', 'Prepared', 'Time', 'Range', 'Notes'], o.rows.map(r => [
        r.level === 'C' ? 'Cantrip' : r.level, r.name, { yes: 'Yes', no: 'No', always: 'Always' }[r.prepared],
        r.time, r.range, [r.c && 'Concentration', r.r && 'Ritual', r.m && 'Material', r.notes].filter(Boolean).join(', '),
      ]));
    }
  }
  heading('Inventory');
  fields([['Coins', Object.entries(inv.coins).map(([k, n]) => `${n} ${k}`).join(', ')],
    ['Weight', inv.totalWeight != null ? `${+inv.totalWeight.toFixed(2)} lb` : ''],
    ['Capacity', inv.capacity != null ? `${inv.capacity} lb` : '']]);
  for (const group of inv.groups) {
    heading(group.title, 3);
    table(['Item', 'Quantity', 'Weight', 'Notes'], group.items.map(i => [i.name, i.quantity, i.weight, i.tags.join(', ')]));
  }
  const { details, ...sections } = bio;
  if (details.length || Object.values(sections).some(Boolean)) {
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
