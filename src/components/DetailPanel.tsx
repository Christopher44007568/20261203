import { KIND_LABEL, type IndexedNode } from '../tree/types';

interface DetailPanelProps {
  selectedRecord: IndexedNode | null;
  totalNodes: number;
}

function DetailItem({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="detail-item">
      <dt>{label}</dt>
      <dd className={mono ? 'detail-mono' : ''}>{value}</dd>
    </div>
  );
}

const KEY_HINTS: Array<{ keys: string; action: string }> = [
  { keys: '↑ / ↓', action: '移动焦点行' },
  { keys: '→', action: '展开分支 / 进入子级' },
  { keys: '←', action: '折叠分支 / 回到父级' },
  { keys: 'Home / End', action: '跳到首行 / 末行' },
  { keys: 'PgUp / PgDn', action: '整屏滚动并移动' },
  { keys: 'Enter / Space', action: '选择当前节点' },
  { keys: 'Esc', action: '清除关键字筛选' },
];

export function DetailPanel({ selectedRecord, totalNodes }: DetailPanelProps) {
  if (!selectedRecord) {
    return (
      <aside className="detail-panel" aria-label="节点详情">
        <div className="detail-empty">
          <div className="detail-empty-icon" aria-hidden="true">📁</div>
          <p>尚未选择档案节点</p>
          <span>在左侧 TreeGrid 中点击行，或用键盘移动后按 Enter 选择</span>
        </div>
        <KeyboardGuide />
      </aside>
    );
  }

  const node = selectedRecord.node;
  const path = [...selectedRecord.ancestorTitles, node.title];
  const childCount = node.children?.length ?? 0;

  return (
    <aside className="detail-panel" aria-label="选中节点详情">
      <div className="detail-head">
        <span className={`tg-kind-badge kind-badge-${node.kind}`}>{KIND_LABEL[node.kind]}</span>
        <h2 className="detail-title">{node.title}</h2>
      </div>

      <nav className="detail-path" aria-label="层级路径">
        {path.map((title, index) => (
          <span key={`${title}-${index}`} className="detail-path-seg">
            {index > 0 && <span className="detail-path-sep" aria-hidden="true">/</span>}
            <span className={index === path.length - 1 ? 'is-current' : ''}>{title}</span>
          </span>
        ))}
      </nav>

      <dl className="detail-list">
        <DetailItem label="档号" value={node.code} mono />
        <DetailItem label="层级" value={`${KIND_LABEL[node.kind]}（第 ${selectedRecord.depth + 1} 级）`} />
        <DetailItem label="形成单位" value={node.origin} />
        <DetailItem label="形成日期" value={node.date} />
        <DetailItem label="密级" value={node.security} />
        <DetailItem label="保管期限" value={node.retention} />
        {node.kind === 'document' && (
          <DetailItem label="页数" value={typeof node.pages === 'number' ? `${node.pages} 页` : '—'} />
        )}
        {node.kind !== 'document' && (
          <DetailItem label="直接下级" value={`${childCount} 个${KIND_LABEL[node.kind === 'volume' ? 'case' : 'document']}`} />
        )}
        <DetailItem label="节点 ID" value={node.id} mono />
      </dl>

      <div className="detail-scale">
        <span>数据集规模</span>
        <strong>{totalNodes.toLocaleString('zh-CN')} 个节点</strong>
        <small>虚拟滚动仅渲染可视区域内的行</small>
      </div>

      <KeyboardGuide />
    </aside>
  );
}

function KeyboardGuide() {
  return (
    <section className="keyboard-guide" aria-label="键盘操作指南">
      <h3>键盘操作</h3>
      <ul>
        {KEY_HINTS.map((hint) => (
          <li key={hint.keys}>
            <kbd>{hint.keys}</kbd>
            <span>{hint.action}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
