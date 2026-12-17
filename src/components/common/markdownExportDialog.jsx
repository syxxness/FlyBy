// =============================================================================
// markdownExportDialog: abre as opções do Export Markdown num diálogo
// =============================================================================
// O QUE FAZ
//   O atalho que a Home e o Builder chamam no "Export Markdown": o painel de opções
//   (MarkdownExportPanel) dentro de um menu() do diálogo. O arquivo .md baixa com as
//   opções escolhidas; o formato Discord copia as mensagens sem fechar o diálogo.
//   Arquivo à parte por causa do react-refresh (um arquivo de componentes não
//   exporta funções), como o pdfExportDialog.
//
// FUNÇÕES
//   showMarkdownExport(character, db, derived): abre o painel do personagem.
// -----------------------------------------------------------------------------

import { menu } from './dialog';
import MarkdownExportPanel from './MarkdownExportPanel';
import { discordParts, exportMarkdown } from './exportMarkdown';

/** Abre o painel do Export Markdown de um personagem. */
export function showMarkdownExport(character, db, derived) {
  return menu({
    title: 'Export Markdown',
    maxWidth: 520,
    content: (
      <MarkdownExportPanel
        onExport={(options) => exportMarkdown(character, db, derived, options)}
        loadDiscord={() => discordParts(character, db, derived)}
      />
    ),
  });
}
