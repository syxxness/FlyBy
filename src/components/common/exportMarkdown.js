// =============================================================================
// exportMarkdown: download da ficha em Markdown
// =============================================================================
// O QUE FAZ
//   Compartilha o download entre a lista de personagens e a ficha.
//
// FUNÇÕES
//   exportMarkdown(character, db, derived): gera e baixa o arquivo .md.
// -----------------------------------------------------------------------------

import { deriveFromDb } from '../../engine/resolve';
import { alert } from './dialog';

/** Carrega o modelo da ficha só ao exportar. */
export async function exportMarkdown(character, db, derived) {
  try {
    const { characterMarkdown } = await import('../../markdown/sheet');
    const body = characterMarkdown(character, derived ?? deriveFromDb(character, db), db);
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
