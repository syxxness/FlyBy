// =============================================================================
// discord: o resumo do personagem para colar num chat do Discord
// =============================================================================
// O QUE FAZ
//   Puro. Um modelo fixo e curto, montado do mesmo pdf/sheetModel da ficha: nome e
//   classes, a linha de combate, atributos e salvaguardas num bloco de código, os
//   ataques das armas empunhadas e as magias que o personagem pode lançar, por nível. O splitDiscord corta
//   o texto em mensagens que cabem no limite do Discord.
//
// FUNÇÕES
//   discordText(value): o texto livre protegido para o Discord.
//   abilityBlock(abilities): atributos e salvaguardas em colunas, num bloco de código.
//   attackLine(a): a linha de um ataque do catálogo de jogo.
//   discordMarkdown(character, derived, db): o texto inteiro.
//   splitLine(line, limit): uma linha longa demais em pedaços, nas vírgulas.
//   splitDiscord(text, limit): as mensagens, cada uma com no máximo `limit` caracteres.
//
// DECISÕES E ARMADILHAS
//   - O Discord não desenha tabela Markdown (sai o texto cru com as barras): nada de
//     tabela aqui. As colunas dos atributos vão num bloco de código, que é monoespaçado.
//   - O Discord não decodifica entidades HTML: "&amp;" sairia literal. A proteção aqui
//     é só a barra invertida, e não o `text()` da ficha .md.
//   - Um "@everyone" ou "@here" no nome ou nas notas chamaria o canal todo: o `@` leva
//     um espaço de largura zero depois.
//   - Fica de fora o que alonga sem servir à mesa no chat: recursos, features, perícias,
//     proficiências, inventário e biografia. Das magias, só as que dá para lançar (as
//     conhecidas e não preparadas ficam de fora).
//   - Os ataques vêm do catálogo de jogo (engine/playCatalog), como no play mode: o
//     Martial Arts do monge e o tipo de dano dos talentos já aplicados. Só as armas
//     EQUIPADAS; sem nenhuma, o Unarmed Strike (e a variante natural da espécie, se
//     houver). Os cantrips de ataque ficam só nas magias.
//   - O limite de uma mensagem é 2.000 caracteres (4.000 com Nitro). O corte é nos
//     títulos de seção; uma seção maior que o limite corta nas linhas, e um bloco de
//     código cortado é fechado e reaberto, para cada parte ficar válida sozinha.
// -----------------------------------------------------------------------------

import { buildSheetModel, signed } from '../pdf/sheetModel';
import { derivePlayCatalog } from '../engine/playCatalog';
import { toSheetOptions } from './markdownOptions';
import { ordinal } from './sheet';

export const DISCORD_LIMIT = 2000;

/** O texto livre protegido para o Discord: barra invertida, sem entidades. */
export function discordText(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s*[\r\n]+\s*/g, ' ')
    .replace(/[\\*_~`|]/g, '\\$&')
    .replace(/@/g, '@\u200b');
}

/** Atributos e salvaguardas em colunas, num bloco de código. */
function abilityBlock(abilities) {
  const rows = abilities.map((a) => {
    const short = String(a.short ?? a.code).toUpperCase().padEnd(3);
    const score = String(a.score).padStart(2);
    return `${short} ${score} (${String(a.mod).padStart(2)})  save ${String(a.save).padStart(3)}${a.saveProf ? ' *' : ''}`;
  });
  return ['```', ...rows, '```', '`*` proficient save'];
}

/** A linha de um ataque do catálogo de jogo: bônus, dano e notas. */
function attackLine(a) {
  const dmg = a.damage;
  const damage = dmg
    ? `${dmg.dice ? dmg.dice + (dmg.bonus ? signed(dmg.bonus) : '') : (dmg.bonus ?? '')} ${(dmg.types ?? []).join('/')}`.trim()
    : '';
  const notes = [a.mastery && `Mastery: ${a.mastery}`, a.thrown && 'Thrown', a.versatile && `Versatile ${a.versatile}`,
    a.distance && `${a.distance} ft`].filter(Boolean).join(', ');
  const parts = [signed(a.toHit?.total), damage, notes].filter(Boolean).map(discordText);
  return `- **${discordText(a.name)}** ${parts.join(' · ')}`.trimEnd();
}

/** O resumo do personagem em Markdown do Discord. */
export function discordMarkdown(character, derived, db) {
  const m = buildSheetModel(character, derived, db, toSheetOptions({
    sections: { features: false, inventory: false, biography: false },
    fields: { resources: false },
  }));
  const { header: h, combat: c, spellcasting: sc } = m;
  const out = [`# ${discordText(h.name) || 'Unnamed character'}`];

  const multi = h.classLine.includes(' / ');
  const who = [h.classLine && discordText(h.classLine) + (multi ? ` (level ${h.level})` : ''),
    discordText(h.species), discordText(h.background)].filter(Boolean);
  if (who.length) out.push(who.join(' · '));

  const core = [['AC', c.ac], ['HP', c.hpMax], ['Initiative', c.initiative],
    ['Speed', [c.speed, ...c.otherSpeeds].filter(Boolean).join(', ')], ['PB', c.profBonus],
    ['Passive Perception', c.passives.perception]]
    .filter(([, v]) => v !== '' && v != null)
    .map(([k, v]) => `**${k}** ${discordText(v)}`);
  out.push('', '### Combat', core.join(' · '));

  out.push('', '### Abilities', ...abilityBlock(m.abilities));

  const catalog = derivePlayCatalog(character, db, { derived }).attacks ?? [];
  const equipped = catalog.filter((a) => a.kind === 'weapon' && a.equipped);
  const attacks = equipped.length ? equipped : catalog.filter((a) => a.kind === 'unarmed');
  if (attacks.length) out.push('', '### Attacks', ...attacks.map(attackLine));

  const origins = sc.origins
    .map((o) => ({ ...o, rows: o.rows.filter((r) => r.prepared !== 'no') }))
    .filter((o) => o.rows.length);
  if (origins.length) {
    out.push('', '### Spells');
    const slots = [...sc.slots.map((s) => `${ordinal(s.level)} ×${s.total}`),
      ...(sc.pact ? [`pact ${ordinal(sc.pact.level)} ×${sc.pact.total}`] : [])];
    if (slots.length) out.push(`**Slots** ${slots.join(' · ')}`);
    for (const o of origins) {
      const stats = [o.dc && `DC ${o.dc}`, o.attack && `attack ${o.attack}`].filter(Boolean).join(' · ');
      out.push(`**${discordText(o.title)}**${stats ? ` · ${stats}` : ''}`);
      for (const lvl of [...new Set(o.rows.map((r) => r.level))]) {
        const names = o.rows
          .filter((r) => r.level === lvl)
          .map((r) => discordText(r.name) + (r.notes ? ` (${discordText(r.notes)})` : ''));
        out.push(`- **${lvl === 'C' ? 'Cantrips' : ordinal(Number(lvl))}:** ${names.join(', ')}`);
      }
    }
  }
  return out.join('\n') + '\n';
}

/** Uma linha longa demais em pedaços, cortada nas vírgulas (ou seca, sem vírgula). */
function splitLine(line, limit) {
  const pieces = [];
  let cur = '';
  for (const word of line.split(/(?<=, )/)) {
    if (cur && (cur + word).length > limit) {
      pieces.push(cur.trimEnd());
      cur = '';
    }
    cur += word;
    while (cur.length > limit) {
      pieces.push(cur.slice(0, limit));
      cur = cur.slice(limit);
    }
  }
  if (cur) pieces.push(cur.trimEnd());
  return pieces;
}

/**
 * O texto em mensagens de no máximo `limit` caracteres, cortadas nos títulos de seção.
 * @param {string} text
 * @param {number} [limit]
 * @returns {string[]}
 */
export function splitDiscord(text, limit = DISCORD_LIMIT) {
  const body = String(text ?? '').trim();
  if (body.length <= limit) return body ? [body] : [];
  const sections = body.split(/\n+(?=### )/);
  const parts = [];
  let cur = '';
  const flush = () => {
    if (cur.trim()) parts.push(cur.trim());
    cur = '';
  };
  for (const section of sections) {
    const joined = cur ? `${cur}\n\n${section}` : section;
    if (joined.length <= limit) {
      cur = joined;
      continue;
    }
    flush();
    if (section.length <= limit) {
      cur = section;
      continue;
    }
    let fence = false;
    for (const raw of section.split('\n')) {
      const close = fence ? '\n```' : '';
      for (const line of splitLine(raw, limit - 8)) {
        const next = cur ? `${cur}\n${line}` : line;
        if (next.length + close.length > limit) {
          cur += close;
          flush();
          cur = fence ? `\`\`\`\n${line}` : line;
        } else {
          cur = next;
        }
      }
      if (raw.startsWith('```')) fence = !fence;
    }
  }
  flush();
  return parts;
}
