import { configStore } from '../config/store';
import { useConfigState } from '../config/useConfig';
import { ShieldIcon, TrashIcon, WarnIcon } from './icons';

export function DiagnosticsPanel() {
  const { report } = useConfigState();
  const unknowns = report.unknownFields;

  return (
    <section className="panel" aria-label="未知字段诊断">
      <header className="panel-head">
        <span className="module-icon" style={{ width: 30, height: 30, background: 'var(--warn-soft)', color: 'var(--warn)', borderColor: 'rgba(251,191,36,0.3)' }}>
          <WarnIcon size={15} />
        </span>
        <div>
          <h3 className="panel-title">未知字段保留区</h3>
          <p className="panel-sub">仅诊断，不参与启动与模块渲染</p>
        </div>
        <span className="spacer" />
        <span className={`tag${unknowns.length > 0 ? ' warn' : ' ok'}`}>{unknowns.length}</span>
      </header>
      <div className="panel-body">
        {unknowns.length === 0 ? (
          <div className="empty-hint" style={{ padding: '10px 4px' }}>
            <ShieldIcon size={22} style={{ margin: '0 auto 8px', color: 'var(--ok)' }} />
            未发现 schema 之外的字段。<br />可在顶部「故障注入 → 未知字段」查看保留效果。
          </div>
        ) : (
          <>
            <div className="unknown-list">
              {unknowns.map((field) => (
                <div className="unknown-row" key={field.path}>
                  <div className="unknown-path">
                    <WarnIcon size={13} />
                    {field.path}
                  </div>
                  <div className="unknown-value">{field.valuePreview}</div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => configStore.removeUnknown(field.path)}
                      title="从配置中移除该字段（不会重载业务模块）"
                    >
                      <TrashIcon size={12} />
                      移除
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => configStore.removeAllUnknowns()}>
                <TrashIcon size={12} />
                移除全部未知字段
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
