// =============================================================================
// exportMarkdown: download da ficha em Markdown e o texto para o Discord
// =============================================================================
// O QUE FAZ
//   Compartilha o export entre a lista de personagens e a ficha: o arquivo .md
//   com as opções escolhidas, e as mensagens do modelo do Discord.
//
// FUNÇÕES
//   exportMarkdown(character, db, derived, options): gera e baixa o arquivo .md.
//   discordParts(character, db, derived): as mensagens do Discord, já cortadas.
//   copyText(value): põe o texto na área de transferência; devolve se deu certo.
//
// DECISÕES E ARMADILHAS
//   - Os módulos da ficha só carregam ao exportar, como antes.
//   - A API de área de transferência só existe em contexto seguro (https ou
//     localhost): o self-hosted em http na rede local cai no execCommand('copy')
//     de um textarea escondido.
// -----------------------------------------------------------------------------

import { deriveFromDb } from '../../engine/resolve';
import { alert } from './dialog';

/** Carrega o modelo da ficha só ao exportar. */
export async function exportMarkdown(character, db, derived, options) {
  try {
    const { characterMarkdown } = await import('../../markdown/sheet');
    const body = characterMarkdown(character, derived ?? deriveFromDb(character, db), db, options);
    const blob = new Blob([body], { type: 'text/markdown;charset=utf-8' });
    const link = document.createElement('a');
    link.download = (character.meta?.name?.trim() || 'character').replace(/[^\p{L}\p{N}.-]+/gu, '_') + '.md';
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch (error) {
    await alert({ title: 'Could not export Markdown', message: String(error?.message ?? error) });
  }
}

/** As mensagens do modelo do Discord, cada uma dentro do limite. */
export async function discordParts(character, db, derived) {
  const { discordMarkdown, splitDiscord } = await import('../../markdown/discord');
  return splitDiscord(discordMarkdown(character, derived ?? deriveFromDb(character, db), db));
}

/** Põe o texto na área de transferência; devolve se deu certo. */
export async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}
