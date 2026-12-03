import { useMemo, useState } from 'react';
import type { FieldDef, MergeStrategy, TransformId } from '../mapping/types';
import type { EvaluatedMapping } from '../mapping/engine';
import { MERGE_LABEL } from '../mapping/engine';

interface MappingDrawerProps {
  open: boolean;
  onClose: () => void;
  evaluated: EvaluatedMapping[];
  targetsById: Map<string, FieldDef>;
  visibleSourceIds: Set<string>;
  visibleTargetIds: Set<string>;
  mergeStrategies: Record<string, MergeStrategy>;
  fanOut: Map<string, number>;
  onTransform: (mappingId: string, transform: TransformId) => void;
  onMerge: (targetId: string, strategy: MergeStrategy) => void;
  onRemove: (mappingId: string) => void;
  onLocate: (item: EvaluatedMapping) => void;
}

type Tab = 'all' | 'conflict';

export default function MappingDrawer(props: MappingDrawerProps) {
  const {
    open,
    onClose,
    evaluated,
    targetsById,
    visibleSourceIds,
    visibleTargetIds,
    mergeStrategies,
    fanOut,
    onTransform,
    onMerge,
    onRemove,
    onLocate,
  } = props;
  const [tab, setTab] = useState<Tab>('all');

  const conflictItems = useMemo(() => evaluated.filter((item) => item.assessment.level !== 'ok'), [evaluated]);
  const multiTargets = useMemo(
    () => [...fanOut.entries()].filter(([, count]) => count >= 2),
    [fanOut],
  );
  const list = tab === 'conflict' ? conflictItems : evaluated;
  const hiddenCount = evaluated.filter(
    (item) =>
      !visibleSourceIds.has(item.mapping.sourceId) || !visibleTargetIds.has(item.mapping.targetId),
  ).length;

  return (
    <>
      <div
        className={`drawer-backdrop ${open ? 'is-open' : ''}`}
        data-testid="drawer-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`mapping-drawer ${open ? 'is-open' : ''}`}
        data-testid="mapping-drawer"
        aria-label="映射清单"
        aria-hidden={!open}
      >
        <header className="drawer-head">
          <div>
            <h2>映射清单</h2>
            <p>
              共 <strong data-testid="drawer-total">{evaluated.length}</strong> 条 · 冲突{' '}
              <strong className="text-danger" data-testid="drawer-conflict-count">{conflictItems.length}</strong>
              {' · '}筛选外保留 <strong data-testid="drawer-hidden-count">{hiddenCount}</strong>
            </p>
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="关闭映射清单" data-testid="drawer-close">
            ×
          </button>
        </header>

        <div className="drawer-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'all'}
            className={`drawer-tab ${tab === 'all' ? 'is-active' : ''}`}
            data-testid="drawer-tab-all"
            onClick={() => setTab('all')}
          >
            全部映射（{evaluated.length}）
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'conflict'}
            className={`drawer-tab drawer-tab-conflict ${tab === 'conflict' ? 'is-active' : ''}`}
            data-testid="drawer-tab-conflict"
            onClick={() => setTab('conflict')}
          >
            转换冲突（{conflictItems.length}）
          </button>
        </div>

        <div className="drawer-body">
          {multiTargets.length > 0 ? (
            <section className="merge-section" data-testid="merge-section">
              <h3>多源汇聚策略</h3>
              {multiTargets.map(([targetId, count]) => {
                const target = targetsById.get(targetId);
                const strategy = mergeStrategies[targetId] ?? 'coalesce';
                return (
                  <div className="merge-row" key={targetId} data-testid={`merge-row-${targetId}`}>
                    <div className="merge-row-text">
                      <span className="merge-target-label">{target?.label ?? targetId}</span>
                      <span className="merge-fan-count">{count} 个来源</span>
                    </div>
                    <select
                      className="merge-select"
                      data-testid={`merge-select-${targetId}`}
                      value={strategy}
                      onChange={(event) => onMerge(targetId, event.target.value as MergeStrategy)}
                      aria-label={`${target?.label ?? targetId} 的多源合并策略`}
                    >
                      {(Object.keys(MERGE_LABEL) as MergeStrategy[]).map((value) => (
                        <option key={value} value={value}>{MERGE_LABEL[value]}</option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </section>
          ) : null}

          {list.length === 0 ? (
            <div className="drawer-empty">
              {tab === 'conflict' ? '没有转换冲突，所有映射均可安全转换 🎉' : '还没有映射，从左侧字段锚点拖拽开始吧'}
            </div>
          ) : (
            <ul className="mapping-list">
              {list.map((item) => {
                const { mapping, source, target, assessment } = item;
                const hidden =
                  !visibleSourceIds.has(mapping.sourceId) || !visibleTargetIds.has(mapping.targetId);
                return (
                  <li
                    key={mapping.id}
                    className={`mapping-card level-${assessment.level}`}
                    data-mapping-id={mapping.id}
                    data-visibility={hidden ? 'hidden' : 'visible'}
                    data-testid={`mapping-card-${mapping.id}`}
                  >
                    <div className="mapping-flow">
                      <div className="mapping-endpoint mapping-endpoint-source">
                        <span className="mapping-endpoint-label">{source?.label ?? mapping.sourceId}</span>
                        <code>{source?.name ?? mapping.sourceId}</code>
                      </div>
                      <span className="mapping-arrow" aria-hidden="true">→</span>
                      <div className="mapping-endpoint mapping-endpoint-target">
                        <span className="mapping-endpoint-label">{target?.label ?? mapping.targetId}</span>
                        <code>{target?.name ?? mapping.targetId}</code>
                      </div>
                    </div>

                    <div className="mapping-status-line">
                      <span className={`conflict-badge badge-${assessment.level}`} data-testid={`mapping-badge-${mapping.id}`}>
                        {assessment.level === 'ok' ? '✓ ' : assessment.level === 'error' ? '✕ ' : '⚠ '}
                        {assessment.title}
                      </span>
                      <span className={`visibility-tag ${hidden ? 'is-hidden' : 'is-visible'}`} data-testid={`visibility-${mapping.id}`}>
                        {hidden ? '筛选外 · 已保留' : '当前可见'}
                      </span>
                    </div>
                    <p className="mapping-message">{assessment.message}</p>

                    <div className="mapping-actions">
                      <label className="transform-select-wrap">
                        <span className="transform-label">转换</span>
                        <select
                          className="transform-select"
                          data-testid={`transform-select-${mapping.id}`}
                          value={mapping.transform}
                          onChange={(event) => onTransform(mapping.id, event.target.value as TransformId)}
                          aria-label={`映射 ${source?.label ?? ''} 到 ${target?.label ?? ''} 的转换规则`}
                        >
                          {assessment.availableTransforms.map((option) => (
                            <option key={option.id} value={option.id} disabled={!option.applicable && option.id !== mapping.transform}>
                              {option.label}{option.applicable ? '' : '（不适用）'}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="mapping-action-buttons">
                        <button
                          type="button"
                          className="mapping-locate-btn"
                          data-testid={`locate-${mapping.id}`}
                          onClick={() => onLocate(item)}
                        >
                          定位
                        </button>
                        <button
                          type="button"
                          className="mapping-delete-btn"
                          data-testid={`delete-mapping-${mapping.id}`}
                          onClick={() => onRemove(mapping.id)}
                          aria-label={`删除映射 ${source?.label ?? ''} 到 ${target?.label ?? ''}`}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </>
  );
}
