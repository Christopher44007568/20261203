import { countNodes } from '../engine/evaluate';
import type { RuleBuilderApi } from '../hooks/useRuleBuilder';
import type { RuleGroup } from '../engine/types';

interface ResultPanelProps {
  api: RuleBuilderApi;
  tree: RuleGroup;
}

const TOTAL_RECORDS = 12;

export function ResultPanel({ api, tree }: ResultPanelProps) {
  const { result } = api;
  const counts = countNodes(tree);

  return (
    <aside className="result-panel">
      <h2>实时结果</h2>
      <div className="stat-grid">
        <div className="stat">
          <span className="stat-value">{result.hasEffectiveRules ? result.matchCount : '—'}</span>
          <span className="stat-label">命中记录 / {TOTAL_RECORDS}</span>
        </div>
        <div className="stat">
          <span className={`stat-value ${result.invalid.length > 0 ? 'warn' : ''}`}>{result.invalid.length}</span>
          <span className="stat-label">无效规则</span>
        </div>
        <div className="stat">
          <span className="stat-value">{counts.conditions}</span>
          <span className="stat-label">条件数</span>
        </div>
        <div className="stat">
          <span className="stat-value">{counts.groups}</span>
          <span className="stat-label">分组数</span>
        </div>
      </div>

      {!result.hasEffectiveRules && (
        <p className="notice">当前没有可参与筛选的有效条件，命中数不计。</p>
      )}

      {result.invalid.length > 0 && (
        <div className="invalid-list">
          <h3>无效规则</h3>
          <ul>
            {result.invalid.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => api.setFocusId(item.id)}>
                  {item.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3>命中数据</h3>
      <div className="matched-table">
        <table>
          <thead>
            <tr>
              <th>姓名</th>
              <th>部门</th>
              <th>年龄</th>
              <th>月薪</th>
              <th>入职</th>
              <th>在职</th>
            </tr>
          </thead>
          <tbody>
            {result.matched.map((record) => (
              <tr key={String(record.id)}>
                <td>{String(record.name)}</td>
                <td>{String(record.department)}</td>
                <td>{String(record.age)}</td>
                <td>{String(record.salary)}</td>
                <td>{String(record.joinedAt)}</td>
                <td>{record.active ? '是' : '否'}</td>
              </tr>
            ))}
            {result.matched.length === 0 && (
              <tr>
                <td colSpan={6} className="empty-cell">
                  暂无命中
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </aside>
  );
}
