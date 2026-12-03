import { useEffect } from 'react';

interface HelpDialogProps {
  open: boolean;
  onClose: () => void;
}

const V2_ROWS: Array<{ key: string; meaning: string; values: string }> = [
  { key: 'v', meaning: '协议版本', values: '2（当前）' },
  { key: 'q', meaning: '关键字', values: '自由文本，自动编码' },
  { key: 'status', meaning: '状态多选', values: 'open / in_progress / resolved / closed，逗号分隔' },
  { key: 'pri', meaning: '优先级多选', values: 'low / normal / high / urgent' },
  { key: 'cat', meaning: '分类多选', values: 'billing / account / product / logistics / technical' },
  { key: 'sort', meaning: '排序字段', values: 'created_at / updated_at / priority / id / title' },
  { key: 'dir', meaning: '排序方向', values: 'asc / desc' },
  { key: 'open', meaning: '展开的工单', values: 'T-1001 形式 ID，逗号分隔' },
];

const V1_ROWS: Array<{ legacy: string; current: string; note: string }> = [
  { legacy: 'ver=1 / v=1', current: 'v=2', note: '版本标记升级' },
  { legacy: 'kw', current: 'q', note: '关键字键名变更' },
  { legacy: 'st=new / processing / done / closed', current: 'status=open / in_progress / resolved / closed', note: '状态码重命名' },
  { legacy: 'pr=med', current: 'pri=normal', note: '优先级码 med → normal' },
  { legacy: 'cat=pay / acc / prod / logi / tech', current: 'cat=billing / account / product / logistics / technical', note: '分类码改为完整英文' },
  { legacy: 'orderBy=time / prio', current: 'sort=created_at / priority', note: '排序字段重命名' },
  { legacy: 'order=descending', current: 'dir=desc', note: '方向值规范化' },
  { legacy: 'expanded=1001', current: 'open=T-1001', note: '数字 ID 增加 T- 前缀' },
];

export function HelpDialog({ open, onClose }: HelpDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" data-testid="help-dialog-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <h2 id="help-dialog-title">链接状态协议与迁移说明</h2>
          <button type="button" className="modal-close" aria-label="关闭说明" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="modal-body">
          <p>
            页面的筛选、排序与展开状态全部编码在 URL 查询参数中。刷新页面或把链接发给同事，
            都会恢复完全一致的视图。所有写入都通过 History API：离散操作产生一条历史，
            关键字连续输入与旧链接清洗使用 <code>replaceState</code>，前进 / 后退只读取 URL，
            不会产生额外历史。
          </p>

          <h3>当前协议 v2</h3>
          <div className="table-scroll">
            <table className="protocol-table">
              <thead>
                <tr><th>参数</th><th>含义</th><th>合法取值</th></tr>
              </thead>
              <tbody>
                {V2_ROWS.map((row) => (
                  <tr key={row.key}>
                    <td><code>{row.key}</code></td>
                    <td>{row.meaning}</td>
                    <td>{row.values}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>旧版 v1 自动迁移</h3>
          <p>打开含 <code>ver=1</code> 或旧键名的链接时，应用会自动迁移到 v2；无法映射的
            枚举值、不存在的工单 ID 与未知参数会在页面顶部逐条提示，不会静默丢弃。</p>
          <div className="table-scroll">
            <table className="protocol-table">
              <thead>
                <tr><th>旧版参数</th><th>新版参数</th><th>说明</th></tr>
              </thead>
              <tbody>
                {V1_ROWS.map((row) => (
                  <tr key={row.legacy}>
                    <td><code>{row.legacy}</code></td>
                    <td><code>{row.current}</code></td>
                    <td>{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>非法参数处理</h3>
          <ul className="help-list">
            <li>非法枚举项（如 <code>status=bogus</code>）逐项忽略，合法项照常生效。</li>
            <li>非法排序字段 / 方向回退默认值，并在提示中给出支持列表。</li>
            <li>格式错误或不存在的展开 ID 单独提示，不影响其他展开项。</li>
            <li>加载时地址栏会被替换为清理后的规范链接（不新增历史），可一键复制分享。</li>
          </ul>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-primary" onClick={onClose}>我知道了</button>
        </div>
      </div>
    </div>
  );
}
