// =============================================================================
// MarkdownExportPanel: as opções do Export Markdown e o texto para o Discord
// =============================================================================
// O QUE FAZ
//   O corpo do diálogo "Export Markdown", no molde do PdfExportPanel. No alto, o
//   formato: o arquivo .md ou o Discord. No arquivo, o atalho de conteúdo (Compact,
//   o padrão, Standard, Complete) e o "Customize" com as seções, os campos, o detalhe
//   por grupo (magias em tabela ou lista) e o flavour. No Discord, as mensagens
//   prontas, cada uma com o botão de copiar. Cada mudança grava na hora no settingsStore.
//
// FUNÇÕES
//   Seg(props): um controle segmentado (escolha única).
//   Check(props): uma caixa de marcar com rótulo.
//   DiscordParts(props): as mensagens do Discord e os botões de copiar.
//   MarkdownExportPanel(props): o painel (aberto por showMarkdownExport).
//
// DECISÕES E ARMADILHAS
//   - O "Custom" não é clicável: só acende quando as escolhas não batem com um
//     atalho, e então o Customize já vem aberto (como no PDF).
//   - O arquivo baixa DEPOIS de fechar o diálogo. O Discord não fecha: com várias
//     mensagens, o jogador copia uma, cola no chat e volta para a próxima.
//   - O texto do Discord só é montado quando esse formato aparece, e o modelo dele é
//     fixo: as opções do arquivo não valem para ele.
// -----------------------------------------------------------------------------

import Button from './Button';
import PanelFoot from './PanelFoot';
import { useEffect, useState } from 'react';
import useSettingsStore from '../../store/settingsStore';
import { FEATURE_GROUPS } from '../../pdf/pdfOptions';
import { applyMarkdownPreset, markdownPresetOf } from '../../markdown/markdownOptions';
import { copyText } from './exportMarkdown';
import { useDialogClose } from './dialogContext';
import Collapse from './Collapse';
import SegmentedControl from './SegmentedControl';
import pdfStyles from './PdfExportPanel.module.css';
import styles from './MarkdownExportPanel.module.css';
import Toggle from './Toggle';

const FEATURE_LABEL = {
  classFeatures: 'Class features',
  subclassFeatures: 'Subclass features',
  speciesTraits: 'Species traits',
  feats: 'Feats',
};

const DETAIL = [['off', 'Off'], ['titles', 'Titles'], ['full', 'Full text']];

/** Um controle segmentado. */
function Seg({ value, options, onChange, small = false }) {
  return (
    <SegmentedControl value={value} options={options} onChange={onChange} size={small ? 'sm' : 'md'} role="radiogroup" />
  );
}

/** Uma caixa de marcar com rótulo. */
function Check({ checked, label, onChange }) {
  return <Toggle className={pdfStyles.check} checked={checked} onChange={onChange} label={label} />;
}

/**
 * As mensagens do Discord, cada uma com o botão de copiar.
 * @param {{ load: () => Promise<string[]> }} props
 */
function DiscordParts({ load }) {
  const [parts, setParts] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(null);

  useEffect(() => {
    let live = true;
    load().then(
      (list) => live && setParts(list),
      (e) => live && setError(String(e?.message ?? e)),
    );
    return () => {
      live = false;
    };
  }, [load]);

  useEffect(() => {
    if (copied == null) return undefined;
    const t = setTimeout(() => setCopied(null), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async (i) => setCopied((await copyText(parts[i])) ? i : -1);

  if (error) return <p className={pdfStyles.hint}>Could not prepare the text: {error}</p>;
  if (!parts) return <p className={pdfStyles.hint}>Preparing the text…</p>;
  return (
    <div className={styles.parts}>
      {parts.map((part, i) => (
        <div key={i} className={styles.part}>
          <span className={styles.partMeta}>
            {parts.length > 1 ? `Message ${i + 1} of ${parts.length}` : 'One message'}
            <span className={styles.partSize}>{part.length.toLocaleString()} characters</span>
          </span>
          <Button size="sm" variant={copied === i ? 'default' : 'primary'} onClick={() => copy(i)}>
            {copied === i ? 'Copied' : parts.length > 1 ? `Copy part ${i + 1}` : 'Copy for Discord'}
          </Button>
        </div>
      ))}
      {copied === -1 && <p className={styles.error}>The browser blocked copying. Try again, or use the file export.</p>}
    </div>
  );
}

/**
 * O painel de opções do Markdown.
 * @param {{ onExport: (options: object) => void, loadDiscord: () => Promise<string[]> }} props
 */
export default function MarkdownExportPanel({ onExport, loadDiscord }) {
  const opts = useSettingsStore((s) => s.markdown);
  const setOpts = useSettingsStore((s) => s.setMarkdownOptions);
  const close = useDialogClose();
  const preset = markdownPresetOf(opts);
  const [open, setOpen] = useState(preset === 'custom');
  const [load] = useState(() => loadDiscord);
  const discord = opts.format === 'discord';

  const patch = (key, sub, value) => setOpts({ ...opts, [key]: { ...opts[key], [sub]: value } });

  return (
    <div className={pdfStyles.panel}>
      <div className={pdfStyles.row}>
        <span className={pdfStyles.label}>Format</span>
        <Seg value={opts.format} options={[['markdown', 'Markdown file'], ['discord', 'Discord']]} onChange={(v) => setOpts({ ...opts, format: v })} />
      </div>

      {discord ? (
        <>
          <p className={pdfStyles.hint}>
            A short summary to paste into a Discord message: core stats, abilities, attacks and the spells you can
            cast. Discord does not show tables, so none are used. Long sheets are split to fit the 2,000-character limit.
          </p>
          <DiscordParts load={load} />
        </>
      ) : (
        <>
          <div className={pdfStyles.row}>
            <span className={pdfStyles.label}>Content</span>
            <Seg
              value={preset}
              options={[['compact', 'Compact'], ['standard', 'Standard'], ['complete', 'Complete'], ['custom', 'Custom', true]]}
              onChange={(v) => setOpts(applyMarkdownPreset(opts, v))}
            />
          </div>
          <p className={pdfStyles.hint}>
            {preset === 'compact' && 'Feature names, a spell table and item names.'}
            {preset === 'standard' && 'Full feature text, a spell list by level, magic item text and the species and subclass lore.'}
            {preset === 'complete' && 'Every description, a spell list by level and all the lore: long at high levels.'}
            {preset === 'custom' && 'Your own mix, below.'}
          </p>

          <Button variant="link" className={pdfStyles.more} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? 'Hide options' : 'Customize'}
          </Button>
          <Collapse open={open}>
            <div className={pdfStyles.custom}>
              <h4 className={pdfStyles.heading}>Sections</h4>
              <div className={pdfStyles.checks}>
                <Check checked={opts.sections.combat} label="Combat & abilities" onChange={(v) => patch('sections', 'combat', v)} />
                <Check checked={opts.sections.features} label="Features & traits" onChange={(v) => patch('sections', 'features', v)} />
                <Check checked={opts.sections.spells} label="Spellcasting" onChange={(v) => patch('sections', 'spells', v)} />
                <Check checked={opts.sections.inventory} label="Equipment" onChange={(v) => patch('sections', 'inventory', v)} />
                <Check checked={opts.sections.biography} label="Biography" onChange={(v) => patch('sections', 'biography', v)} />
              </div>

              <h4 className={pdfStyles.heading}>Also include</h4>
              <div className={pdfStyles.checks}>
                <Check checked={opts.fields.attacks} label="Attacks" onChange={(v) => patch('fields', 'attacks', v)} />
                <Check checked={opts.fields.resources} label="Resources" onChange={(v) => patch('fields', 'resources', v)} />
                <Check checked={opts.fields.skills} label="Skills" onChange={(v) => patch('fields', 'skills', v)} />
                <Check checked={opts.fields.proficiencies} label="Proficiencies" onChange={(v) => patch('fields', 'proficiencies', v)} />
              </div>

              <h4 className={pdfStyles.heading}>Detail</h4>
              {FEATURE_GROUPS.map((g) => (
                <div key={g} className={pdfStyles.row}>
                  <span className={pdfStyles.label}>{FEATURE_LABEL[g]}</span>
                  <Seg small value={opts.detail[g]} options={DETAIL} onChange={(v) => patch('detail', g, v)} />
                </div>
              ))}
              <div className={pdfStyles.row}>
                <span className={pdfStyles.label}>Spells</span>
                <Seg small value={opts.detail.spells} options={[['table', 'Table'], ['list', 'List']]} onChange={(v) => patch('detail', 'spells', v)} />
              </div>
              <div className={pdfStyles.row}>
                <span className={pdfStyles.label}>Items</span>
                <Seg small value={opts.detail.items} options={[['names', 'Names'], ['magic', 'Magic text'], ['all', 'All text']]} onChange={(v) => patch('detail', 'items', v)} />
              </div>

              <h4 className={pdfStyles.heading}>Flavor text</h4>
              <div className={pdfStyles.checks}>
                <Check checked={opts.flavor.species} label="Species lore" onChange={(v) => patch('flavor', 'species', v)} />
                <Check checked={opts.flavor.classes} label="Class introduction" onChange={(v) => patch('flavor', 'classes', v)} />
                <Check checked={opts.flavor.subclasses} label="Subclass introduction" onChange={(v) => patch('flavor', 'subclasses', v)} />
                <Check checked={opts.flavor.items} label="Item lore" onChange={(v) => patch('flavor', 'items', v)} />
              </div>
            </div>
          </Collapse>
        </>
      )}

      <PanelFoot>
        <Button onClick={() => close()}>{discord ? 'Done' : 'Cancel'}</Button>
        {!discord && (
          <Button
            variant="primary"
            onClick={() => {
              close();
              onExport(opts);
            }}
          >
            Export Markdown
          </Button>
        )}
      </PanelFoot>
    </div>
  );
}
