// =============================================================================
// ClassProgression: as features de classe e subclasse por nível, com a tabela
// =============================================================================
// O QUE FAZ
//   A visão da página de classe do 5e.tools, dentro da aba Class. Três modos pelos
//   botões Current e Full (nenhum marcado é o padrão): o padrão mostra o
//   DESBLOQUEADO (níveis até o atual); Current só o nível atual; Full de 1 a 20
//   (futuros esmaecidos). Tocar num botão ativo volta ao padrão. Cada nível
//   colapsa; feature de SUBCLASSE tem borda accent e tag; listas LONGAS começam
//   fechadas; a tabela mostra a linha atual e expande. No padrão, os níveis
//   futuros ficam num divisor "Available at higher levels (N)" ao pé da lista,
//   fechado, que abre os níveis esmaecidos (N conta as features). Com subclasse
//   escolhida, num nível FUTURO o card genérico "Subclass Feature" da classe dá
//   lugar às features da subclasse; sem ela, o genérico fica.
//
// FUNÇÕES
//   ClassProgression(props): a progressão.
//   FeatureCard(props): uma feature colapsável.
//
// DECISÕES E ARMADILHAS
//   - O nome da feature é texto do livro: leva `data-entries`, como o EntryContent (a restrição aos anões da
//     Battlerager do SCAG tem um travessão no nome, que não é texto nosso; o lint da U1 só cobra o nosso, DDL-0354).
//   - O genérico é a ref de classFeatures com `gainSubclassFeature`, casada por nome e nível. Só sai
//     se a subclasse tiver feature naquele nível, e só nos níveis futuros. A troca fica na UI para o
//     motor seguir igual ao do upstream.
// -----------------------------------------------------------------------------

import SegmentedControl from '../common/SegmentedControl';
import { useState } from 'react';
import { classFeatureLevels, isLongFeature } from '../../engine/classProgression';
import { parseFeatureRef } from '../../engine/classData';
import EntryContent from '../common/EntryContent';
import ClassTableView from '../common/ClassTableView';
import styles from './ClassProgression.module.css';
import Icon from '../common/Icon';
import Collapse from '../common/Collapse';
import Tag from '../common/Tag';

export default function ClassProgression({ db, classId, classObj, subclass, level }) {
  const [mode, setMode] = useState('default');
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [higherOpen, setHigherOpen] = useState(false);

  const toggleLevel = (lvl) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(lvl)) next.delete(lvl);
      else next.add(lvl);
      return next;
    });

  const subclassSlots = new Set(
    (classObj?.classFeatures ?? [])
      .map(parseFeatureRef)
      .filter((r) => r.gainsSubclass)
      .map((r) => `${r.name.toLowerCase()}|${r.level}`),
  );
  const levels = classFeatureLevels(db, classId, classObj, subclass).map((l) =>
    l.level > level && l.features.some((f) => f.from === 'subclass')
      ? {
          ...l,
          features: l.features.filter((f) => f.from !== 'class' || !subclassSlots.has(`${f.name.toLowerCase()}|${l.level}`)),
        }
      : l,
  );
  const shown =
    mode === 'full'
      ? levels
      : mode === 'current'
        ? levels.filter((l) => l.level === level)
        : levels.filter((l) => l.level <= level);
  const higher = mode === 'default' ? levels.filter((l) => l.level > level) : [];
  const higherCount = higher.reduce((n, l) => n + l.features.length, 0);

  const levelBlock = (l) => {
    const isCollapsed = collapsed.has(l.level);
    return (
      <div key={l.level} className={l.level > level ? `${styles.levelBlock} ${styles.future}` : styles.levelBlock}>
        <button
          type="button"
          className={styles.levelHead}
          onClick={() => toggleLevel(l.level)}
          aria-expanded={!isCollapsed}
        >
          <span className={isCollapsed ? `${styles.levelChevron} ${styles.levelChevronClosed}` : styles.levelChevron}>
            <Icon name="chevron" />
          </span>
          Level {l.level}
          {l.level > level && <Tag>Locked</Tag>}
        </button>
        <Collapse open={!isCollapsed}>
          <div className={styles.levelFeatures}>
            {l.features.map((f) => (
              <FeatureCard key={f.key} feature={f} subclassName={subclass?.shortName} />
            ))}
          </div>
        </Collapse>
      </div>
    );
  };

  return (
    <section className={styles.progression}>
      <div className={styles.head}>
        <h3 className={styles.title}>Features</h3>
        <SegmentedControl
          size="sm"
          ariaLabel="Which levels to show"
          value={mode}
          onChange={setMode}
          options={[['current', 'This level'], ['default', 'Unlocked'], ['full', 'All']]}
        />
      </div>

      <ClassTableView classObj={classObj} subclass={subclass} level={level} />

      {shown.length === 0 ? <p className={styles.empty}>No features yet.</p> : shown.map(levelBlock)}

      {higher.length > 0 && (
        <div className={styles.higher}>
          <button
            type="button"
            className={styles.higherHead}
            onClick={() => setHigherOpen((v) => !v)}
            aria-expanded={higherOpen}
          >
            <span className={higherOpen ? styles.levelChevron : `${styles.levelChevron} ${styles.levelChevronClosed}`}>
              <Icon name="chevron" />
            </span>
            Available at higher levels ({higherCount})
          </button>
          <Collapse open={higherOpen}>
            <div className={styles.levelFeatures}>{higher.map(levelBlock)}</div>
          </Collapse>
        </div>
      )}
    </section>
  );
}

/** Card colapsável de uma feature. */
function FeatureCard({ feature, subclassName }) {
  const long = isLongFeature(feature.entries);
  const [open, setOpen] = useState(!long);
  const sub = feature.from === 'subclass';

  return (
    <div className={sub ? `${styles.feature} ${styles.featureSub}` : styles.feature}>
      <button type="button" className={styles.featureHead} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={styles.featureName} data-entries>{feature.name}</span>
        {sub && <Tag tone="accent">{subclassName ?? 'Subclass'}</Tag>}
        {!open && long && <span className={styles.longHint}>Options</span>}
        <span className={open ? `${styles.chevron} ${styles.chevronOpen}` : styles.chevron}><Icon name="chevron" /></span>
      </button>
      <Collapse open={open}>
        <div className={styles.featureBody}>
          <EntryContent entries={feature.entries} />
        </div>
      </Collapse>
    </div>
  );
}
