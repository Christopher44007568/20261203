import { FIELD_MAP, getOperatorDef, operatorsFor } from '../engine/fields';
import type { RuleCondition } from '../engine/types';

interface ConditionRowProps {
  node: RuleCondition;
  focused: boolean;
  invalidMessage: string | null;
  onFocus: () => void;
  onChange: (patch: Partial<Omit<RuleCondition, 'id' | 'kind'>>) => void;
}

export function ConditionRow({ node, focused, invalidMessage, onFocus, onChange }: ConditionRowProps) {
  const field = FIELD_MAP.get(node.field);
  const operatorDef = getOperatorDef(node.operator);

  return (
    <div
      className={`rule-row condition-row ${focused ? 'focused' : ''} ${invalidMessage ? 'invalid' : ''}`}
      data-node-id={node.id}
      onFocus={(event) => {
        const owner = (event.target as HTMLElement).closest('[data-node-id]');
        if (owner === event.currentTarget) onFocus();
      }}
      tabIndex={-1}
    >
      <select
        aria-label="字段"
        value={node.field}
        onChange={(event) => {
          const nextField = FIELD_MAP.get(event.target.value)!;
          const nextOperator = operatorsFor(nextField.type)[0]!;
          onChange({ field: event.target.value, operator: nextOperator.value, value: '', value2: '', multiValue: [] });
        }}
      >
        {[...FIELD_MAP.values()].map((item) => (
          <option key={item.key} value={item.key}>
            {item.label}
          </option>
        ))}
      </select>

      <select
        aria-label="操作符"
        value={node.operator}
        onChange={(event) =>
          onChange({ operator: event.target.value as RuleCondition['operator'], value: '', value2: '', multiValue: [] })
        }
      >
        {operatorsFor(field!.type).map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>

      {operatorDef.needsValue && (
        <ValueEditor field={node.field} value={node.value} onCommit={(value) => onChange({ value })} />
      )}
      {operatorDef.needsValue2 && (
        <>
          <span className="range-sep">至</span>
          <ValueEditor field={node.field} value={node.value2} onCommit={(value2) => onChange({ value2 })} />
        </>
      )}
      {operatorDef.needsMulti && (
        <MultiEditor
          options={field!.options ?? []}
          selected={node.multiValue}
          onCommit={(multiValue) => onChange({ multiValue })}
        />
      )}

      {invalidMessage && <span className="invalid-badge" title={invalidMessage}>⚠ {invalidMessage}</span>}
    </div>
  );
}

interface ValueEditorProps {
  field: string;
  value: string;
  onCommit: (value: string) => void;
}

function ValueEditor({ field, value, onCommit }: ValueEditorProps) {
  const def = FIELD_MAP.get(field)!;
  if (def.type === 'number') {
    return <input aria-label="条件值" type="number" value={value} onChange={(e) => onCommit(e.target.value)} placeholder="数字" />;
  }
  if (def.type === 'date') {
    return <input aria-label="条件值" type="date" value={value} onChange={(e) => onCommit(e.target.value)} />;
  }
  if (def.type === 'select') {
    return (
      <select aria-label="条件值" value={value} onChange={(e) => onCommit(e.target.value)}>
        <option value="">请选择…</option>
        {def.options!.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  }
  return <input aria-label="条件值" type="text" value={value} onChange={(e) => onCommit(e.target.value)} placeholder="输入文本" />;
}

interface MultiEditorProps {
  options: string[];
  selected: string[];
  onCommit: (values: string[]) => void;
}

function MultiEditor({ options, selected, onCommit }: MultiEditorProps) {
  return (
    <div className="multi-editor" aria-label="候选值">
      {options.map((option) => {
        const checked = selected.includes(option);
        return (
          <label key={option} className="chip">
            <input
              type="checkbox"
              checked={checked}
              onChange={() =>
                onCommit(checked ? selected.filter((item) => item !== option) : [...selected, option])
              }
            />
            {option}
          </label>
        );
      })}
    </div>
  );
}
