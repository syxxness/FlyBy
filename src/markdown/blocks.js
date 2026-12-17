// =============================================================================
// blocks: os blocos do texto do livro (pdf/entries) em Markdown
// =============================================================================
// O QUE FAZ
//   Puro. O pdf/entries já converte as `entries` do 5etools em blocos (parágrafo com
//   lead, lista, tabela, quadro); aqui eles viram linhas de Markdown para a ficha .md:
//   o lead em negrito, os runs em negrito e itálico, listas aninhadas, tabelas
//   Markdown e o quadro como citação.
//
// FUNÇÕES
//   escape(value): protege o texto livre, sem aparar.
//   text(value): uma linha de texto literal (título, lista, célula).
//   runsMarkdown(runs): os runs de um parágrafo com a ênfase deles.
//   blockLines(block): as linhas de um bloco.
//   blocksMarkdown(blocks): as linhas de uma lista de blocos, separadas por linha vazia.
//
// DECISÕES E ARMADILHAS
//   - `<`, `>` e `&` viram entidades: um visualizador que aceita HTML não engole o texto.
//   - Os espaços de um run em negrito ou itálico ficam FORA dos marcadores: "** x**"
//     não é ênfase em Markdown.
//   - Tabela sem cabeçalho no livro ganha um cabeçalho vazio: a tabela Markdown exige um.
//   - O lead ganha o ponto do livro ("Spellcasting."), menos quando já termina em
//     pontuação ("Ability:" das ferramentas).
// -----------------------------------------------------------------------------

/** O texto livre protegido, sem aparar. */
export function escape(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replace(/[\\|`*_{}[\]~#]/g, '\\$&');
}

/** Uma linha de texto literal, inclusive dentro das tabelas. */
export function text(value) {
  return escape(String(value ?? '').trim().replace(/\s*[\r\n]+\s*/g, ' '));
}

/** Os runs de um parágrafo com a ênfase deles. */
export function runsMarkdown(runs) {
  return (runs ?? [])
    .map((r) => {
      const t = escape(String(r.text ?? '').replace(/\s*[\r\n]+\s*/g, ' '));
      const mark = (r.b ? '**' : '') + (r.i ? '*' : '');
      const [, lead, inner, trail] = t.match(/^(\s*)([\s\S]*?)(\s*)$/);
      return mark && inner ? `${lead}${mark}${inner}${mark}${trail}` : t;
    })
    .join('')
    .trim();
}

/** As linhas de um bloco. */
function blockLines(b) {
  if (b.type === 'p') {
    const body = runsMarkdown(b.runs);
    const lead = b.lead ? `**${text(b.lead)}${/[.:!?]$/.test(b.lead.trim()) ? '' : '.'}**` : '';
    return [[lead, body].filter(Boolean).join(' ')].filter(Boolean);
  }
  if (b.type === 'list') {
    return b.items.flatMap((item) =>
      blocksMarkdown(item).map((line, i) => (i === 0 ? `- ${line}` : line ? `  ${line}` : '')),
    );
  }
  if (b.type === 'inset') {
    const inner = [...(b.name ? [`**${text(b.name)}**`, ''] : []), ...blocksMarkdown(b.blocks)];
    return inner.map((line) => (line ? `> ${line}` : '>'));
  }
  if (b.type === 'table') {
    const width = Math.max(b.head?.length ?? 0, ...b.rows.map((r) => r.length));
    if (!width) return [];
    const cells = (row) => Array.from({ length: width }, (_, i) => runsMarkdown(row?.[i]) || ' ');
    const out = b.caption ? [`**${text(b.caption)}**`, ''] : [];
    for (const row of [cells(b.head), Array(width).fill('---'), ...b.rows.map(cells)]) {
      out.push('| ' + row.join(' | ') + ' |');
    }
    return out;
  }
  return [];
}

/** As linhas de uma lista de blocos, com uma linha vazia entre eles. */
export function blocksMarkdown(blocks) {
  const out = [];
  for (const b of blocks ?? []) {
    const lines = blockLines(b);
    if (!lines.length) continue;
    if (out.length) out.push('');
    out.push(...lines);
  }
  return out;
}
