import type { FieldDef, FieldSide, Mapping } from '../mapping/types';
import type { AnchorRegistry } from '../mapping/anchors';
import FieldRow from './FieldRow';

interface FieldPanelProps {
  side: FieldSide;
  title: string;
  caption: string;
  fields: FieldDef[];
  totalCount: number;
  mappings: Mapping[];
  conflictFieldIds: Set<string>;
  fanOut: Map<string, number>;
  anchorRegistry: AnchorRegistry;
  registerAnchor: (key: string, el: HTMLElement | null) => void;
  hoverKey: string | null;
  onHoverKey: (key: string | null) => void;
  armedSourceId: string | null;
  flashFieldId: string | null;
  selectedMappingId: string | null;
  mappingByField: Map<string, Mapping[]>;
  onSourcePointerDown: (event: React.PointerEvent<HTMLButtonElement>, fieldId: string) => void;
  onSourceKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>, fieldId: string) => void;
  onTargetAnchorClick: (fieldId: string) => void;
  onRowActivate: (field: FieldDef) => void;
  onClearFilter: () => void;
}

export default function FieldPanel(props: FieldPanelProps) {
  const {
    side,
    title,
    caption,
    fields,
    totalCount,
    conflictFieldIds,
    fanOut,
    registerAnchor,
    hoverKey,
    onHoverKey,
    armedSourceId,
    flashFieldId,
    selectedMappingId,
    mappingByField,
    onSourcePointerDown,
    onSourceKeyDown,
    onTargetAnchorClick,
    onRowActivate,
    onClearFilter,
  } = props;

  return (
    <section className={`field-panel field-panel-${side}`} data-panel={side} data-testid={`panel-${side}`}>
      <header className="panel-head">
        <div className="panel-head-text">
          <h2 className="panel-title">
            <span className={`panel-side-dot panel-side-dot-${side}`} aria-hidden="true" />
            {title}
          </h2>
          <p className="panel-caption">{caption}</p>
        </div>
        <span className="panel-count" data-testid={`panel-count-${side}`} title="当前可见字段 / 全部字段">
          <strong>{fields.length}</strong>
          <span className="panel-count-sep">/</span>
          {totalCount}
        </span>
      </header>

      <div className="panel-body" data-panel-scroll={side}>
        {fields.length === 0 ? (
          <div className="panel-empty" data-testid={`panel-empty-${side}`}>
            <div className="panel-empty-icon" aria-hidden="true">⌕</div>
            <p>当前筛选下没有可见字段</p>
            <button type="button" className="panel-empty-reset" onClick={onClearFilter}>
              清除全部筛选
            </button>
          </div>
        ) : (
          <div className="panel-rows">
            {fields.map((field) => {
              const related = mappingByField.get(field.id) ?? [];
              const isSelectedRow = related.some((m) => m.id === selectedMappingId);
              return (
                <FieldRow
                  key={field.id}
                  side={side}
                  field={field}
                  relatedMappings={related}
                  hasConflict={conflictFieldIds.has(field.id)}
                  fanOutCount={fanOut.get(field.id) ?? 0}
                  armed={side === 'source' && armedSourceId === field.id}
                  flash={flashFieldId === field.id}
                  selected={isSelectedRow}
                  hovered={hoverKey === `${side}:${field.id}`}
                  registerAnchor={registerAnchor}
                  onHoverKey={onHoverKey}
                  onSourcePointerDown={onSourcePointerDown}
                  onSourceKeyDown={onSourceKeyDown}
                  onTargetAnchorClick={onTargetAnchorClick}
                  onRowActivate={onRowActivate}
                />
              );
            })}
          </div>
        )}
      </div>

      <footer className="panel-foot">
        {side === 'source'
          ? '拖动字段右侧圆点到目标锚点，或单击圆点后再点目标'
          : '一个目标可接收多个来源；类型不兼容时会标记转换冲突'}
      </footer>
    </section>
  );
}
