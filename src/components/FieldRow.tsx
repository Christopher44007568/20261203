import type { KeyboardEvent, PointerEvent } from 'react';
import type { FieldDef, FieldSide, Mapping } from '../mapping/types';
import { TYPE_COLOR, TYPE_LABEL } from '../mapping/engine';
import { anchorKey } from '../mapping/anchors';

interface FieldRowProps {
  side: FieldSide;
  field: FieldDef;
  relatedMappings: Mapping[];
  hasConflict: boolean;
  fanOutCount: number;
  armed: boolean;
  flash: boolean;
  selected: boolean;
  hovered: boolean;
  registerAnchor: (key: string, el: HTMLElement | null) => void;
  onHoverKey: (key: string | null) => void;
  onSourcePointerDown: (event: PointerEvent<HTMLButtonElement>, fieldId: string) => void;
  onSourceKeyDown: (event: KeyboardEvent<HTMLButtonElement>, fieldId: string) => void;
  onTargetAnchorClick: (fieldId: string) => void;
  onRowActivate: (field: FieldDef) => void;
}

export default function FieldRow(props: FieldRowProps) {
  const {
    side,
    field,
    relatedMappings,
    hasConflict,
    fanOutCount,
    armed,
    flash,
    selected,
    hovered,
    registerAnchor,
    onHoverKey,
    onSourcePointerDown,
    onSourceKeyDown,
    onTargetAnchorClick,
    onRowActivate,
  } = props;

  const key = anchorKey(side, field.id);
  const linked = relatedMappings.length > 0;

  const anchor = (
    <button
      type="button"
      className={`anchor-handle anchor-${side} ${linked ? 'is-linked' : ''} ${armed ? 'is-armed' : ''}`}
      data-anchor-key={key}
      data-anchor-side={side}
      data-field-id={field.id}
      data-testid={`anchor-${side}-${field.id}`}
      aria-label={
        side === 'source'
          ? `从来源字段「${field.label}」拖拽或按回车开始连线`
          : `目标字段「${field.label}」的连线锚点`
      }
      title={side === 'source' ? '拖拽到右侧目标字段建立映射；单击进入连线模式' : '单击以完成连线'}
      ref={(el) => registerAnchor(key, el)}
      onPointerDown={side === 'source' ? (event) => onSourcePointerDown(event, field.id) : undefined}
      onKeyDown={side === 'source' ? (event) => onSourceKeyDown(event, field.id) : undefined}
      onClick={side === 'target' ? () => onTargetAnchorClick(field.id) : undefined}
      onFocus={() => onHoverKey(key)}
      onBlur={() => onHoverKey(null)}
    >
      <span className="anchor-dot" />
    </button>
  );

  return (
    <div
      className={[
        'field-row',
        `field-row-${side}`,
        hasConflict ? 'has-conflict' : '',
        flash ? 'is-flash' : '',
        selected ? 'is-selected' : '',
        hovered ? 'is-hovered' : '',
      ].join(' ')}
      data-field-row
      data-field-id={field.id}
      data-side={side}
      data-row-conflict={hasConflict ? 'true' : 'false'}
      data-fan-out={fanOutCount}
      data-testid={`field-row-${side}-${field.id}`}
      onMouseEnter={() => onHoverKey(key)}
      onMouseLeave={() => onHoverKey(null)}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('.anchor-handle')) return;
        onRowActivate(field);
      }}
    >
      {side === 'target' ? anchor : null}
      <span className={`row-stripe stripe-${field.category}`} aria-hidden="true" />
      <div className="row-text">
        <div className="row-title-line">
          <span className="row-label">{field.label}</span>
          {field.required ? <span className="required-mark" title="必填字段">*</span> : null}
          <span
            className="type-badge"
            style={{ color: TYPE_COLOR[field.type], borderColor: `${TYPE_COLOR[field.type]}55`, background: `${TYPE_COLOR[field.type]}14` }}
          >
            {TYPE_LABEL[field.type]}
          </span>
        </div>
        <div className="row-sub-line">
          <code className="row-name">{field.name}</code>
          <span className="row-category">{field.categoryLabel}</span>
        </div>
      </div>
      <div className="row-badges">
        {fanOutCount >= 2 ? (
          <span
            className="fan-badge"
            data-testid={`fan-badge-${field.id}`}
            title={`该目标字段汇聚了 ${fanOutCount} 个来源，多源映射允许但需关注合并口径`}
          >
            {fanOutCount} 源
          </span>
        ) : null}
        {hasConflict ? (
          <span
            className="row-conflict-flag"
            data-testid={`row-conflict-${side}-${field.id}`}
            title="该字段参与的映射存在转换冲突"
            aria-label="存在转换冲突"
          >
            !
          </span>
        ) : null}
        {linked ? <span className="linked-count" title={`${relatedMappings.length} 条映射`}>{relatedMappings.length}</span> : null}
      </div>
      {side === 'source' ? anchor : null}
    </div>
  );
}
