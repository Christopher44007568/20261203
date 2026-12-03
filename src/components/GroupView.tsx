import { movementState } from '../hooks/useTreeKeyboard';
import type { RuleBuilderApi } from '../hooks/useRuleBuilder';
import type { RuleGroup, RuleNode } from '../engine/types';
import { ConditionRow } from './ConditionRow';

interface GroupViewProps {
  node: RuleGroup;
  depth: number;
  isRoot: boolean;
  api: RuleBuilderApi;
  invalidMap: Map<string, string>;
}

export function GroupView({ node, depth, isRoot, api, invalidMap }: GroupViewProps) {
  const focused = api.focusId === node.id;

  return (
    <div
      className={`rule-group ${focused ? 'focused' : ''}`}
      data-node-id={node.id}
      tabIndex={-1}
      onFocus={(event) => {
        if (event.target === event.currentTarget) api.setFocusId(node.id);
      }}
      style={{ marginLeft: depth === 0 ? 0 : 18 }}
    >
      <div className="group-toolbar">
        <div className="combinator" role="group" aria-label="组合方式">
          <button
            type="button"
            className={node.combinator === 'and' ? 'active' : ''}
            onClick={() => node.combinator !== 'and' && api.toggleCombinator(node.id)}
          >
            AND
          </button>
          <button
            type="button"
            className={node.combinator === 'or' ? 'active' : ''}
            onClick={() => node.combinator !== 'or' && api.toggleCombinator(node.id)}
          >
            OR
          </button>
        </div>

        <div className="group-actions">
          <button type="button" title="新增条件（Enter）" onClick={() => api.addCondition(node.id)}>
            + 条件
          </button>
          <button type="button" title="新增嵌套分组（Ctrl/⌘+G）" onClick={() => api.addGroup(node.id)}>
            + 分组
          </button>
          {isRoot && (
            <button type="button" className="danger" title="清空全部条件" onClick={() => api.removeNode(node.id)}>
              清空
            </button>
          )}
        </div>
      </div>

      {invalidMap.has(node.id) && <div className="group-invalid">⚠ {invalidMap.get(node.id)}</div>}

      <div className="group-children">
        {node.children.length === 0 && <div className="empty-hint">空分组 — 添加条件或嵌套分组后生效</div>}
        {node.children.map((child) => (
          <NodeRow key={child.id} child={child} depth={depth} api={api} invalidMap={invalidMap} />
        ))}
      </div>
    </div>
  );
}

interface NodeRowProps {
  child: RuleNode;
  depth: number;
  api: RuleBuilderApi;
  invalidMap: Map<string, string>;
}

function NodeRow({ child, depth, api, invalidMap }: NodeRowProps) {
  if (child.kind === 'group') {
    return (
      <div className="node-slot">
        <div className="row-actions">
          <NodeActions id={child.id} api={api} isRoot={false} />
        </div>
        <GroupView node={child} depth={depth + 1} isRoot={false} api={api} invalidMap={invalidMap} />
      </div>
    );
  }

  return (
    <div className="node-slot">
      <div className="row-actions">
        <NodeActions id={child.id} api={api} isRoot={false} />
      </div>
      <ConditionRow
        node={child}
        focused={api.focusId === child.id}
        invalidMessage={invalidMap.get(child.id) ?? null}
        onFocus={() => api.setFocusId(child.id)}
        onChange={(patch) => api.updateCondition(child.id, patch)}
      />
    </div>
  );
}

function NodeActions({ id, api, isRoot }: { id: string; api: RuleBuilderApi; isRoot: boolean }) {
  const state = movementState(api.tree, id);
  return (
    <div className="icon-actions" aria-label="节点操作">
      {!isRoot && (
        <>
          <button type="button" title="上移（Ctrl/⌘+↑）" disabled={!state.canUp} onClick={() => api.moveUp(id)}>
            ↑
          </button>
          <button type="button" title="下移（Ctrl/⌘+↓）" disabled={!state.canDown} onClick={() => api.moveDown(id)}>
            ↓
          </button>
          <button type="button" title="嵌套进新分组（Ctrl/⌘+→）" onClick={() => api.wrapInGroup(id)}>
            →组
          </button>
          <button type="button" title="提升一级（Ctrl/⌘+←）" disabled={!state.canOutdent} onClick={() => api.outdent(id)}>
            ←级
          </button>
        </>
      )}
      <button
        type="button"
        className="danger"
        title={isRoot ? '清空全部条件' : '删除（Ctrl/⌘+D 或 Delete）'}
        onClick={() => api.removeNode(id)}
      >
        {isRoot ? '清空' : '删除'}
      </button>
    </div>
  );
}
