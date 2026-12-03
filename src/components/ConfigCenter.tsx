import { useEffect } from 'react';
import { configStore } from '../config/store';
import { useConfigState } from '../config/useConfig';
import { IssueList } from './IssueList';
import { RawConfigEditor } from './RawConfigEditor';
import {
  CloseIcon,
  FileJsonIcon,
  RefreshIcon,
  ShieldIcon,
  SparkIcon,
  TrashIcon,
} from './icons';

interface ConfigCenterProps {
  open: boolean;
  onClose: () => void;
}

function formatLoadedAt(at: number): string {
  const date = new Date(at);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function ConfigCenter({ open, onClose }: ConfigCenterProps) {
  const state = useConfigState();
  const { report, source, fetching } = state;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const autoFixableCount = report.issues.filter((issue) => issue.autoFixable).length;
  const unknownCount = report.unknownFields.length;

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="运行时配置中心">
        <header className="drawer-head">
          <span className="brand-mark" style={{ width: 38, height: 38 }}>
            <FileJsonIcon size={19} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2>运行时配置中心</h2>
            <p>加载 · 校验 · 修复 · 定向重载</p>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="关闭配置中心">
            <CloseIcon size={17} />
          </button>
        </header>

        <div className="drawer-body">
          <div className="summary-grid">
            <div className="stat-card error"><div className="num">{report.errorCount}</div><div className="label">错误（已兜底）</div></div>
            <div className="stat-card warn"><div className="num">{report.warningCount}</div><div className="label">警告</div></div>
            <div className="stat-card info"><div className="num">{report.infoCount}</div><div className="label">迁移/信息</div></div>
            <div className="stat-card unknown"><div className="num">{unknownCount}</div><div className="label">未知字段（保留）</div></div>
          </div>

          <div className="source-card">
            <div className="source-line">
              <span className={`tag ${source?.kind === 'local' ? 'info' : source?.kind === 'editor' ? 'accent' : 'ok'}`}>
                {source?.kind === 'local' ? 'localStorage 覆盖' : source?.kind === 'editor' ? '编辑器草稿' : '运行时文件'}
              </span>
              <strong style={{ fontSize: 12.5 }}>{source?.label ?? '加载中…'}</strong>
              {source?.loadedAt && <span className="log-time">加载于 {formatLoadedAt(source.loadedAt)}</span>}
              <span className="spacer" style={{ flex: 1 }} />
              <button type="button" className="btn btn-sm" onClick={() => void configStore.refetch()} disabled={fetching}>
                <RefreshIcon size={13} className={fetching ? 'spin' : undefined} />
                重新拉取
              </button>
            </div>
            {source?.url && <div className="source-url">{source.url}</div>}
            {source?.kind === 'local' && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => void configStore.clearLocalOverrideAndReload()}>
                <RefreshIcon size={13} />
                清除本地覆盖并重新加载文件
              </button>
            )}
          </div>

          {state.lastCommit && (
            <div className="health-note" style={{ margin: 0 }}>
              <SparkIcon size={14} style={{ color: 'var(--accent)', flex: 'none', marginTop: 2 }} />
              <span>最近操作：{state.lastCommit.note}</span>
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={autoFixableCount === 0}
              onClick={() => configStore.applyAllFixes()}
            >
              <ShieldIcon size={15} />
              一键应用全部安全修复{autoFixableCount > 0 ? `（${autoFixableCount}）` : ''}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={unknownCount === 0}
              onClick={() => configStore.removeAllUnknowns()}
            >
              <TrashIcon size={14} />
              移除全部未知字段{unknownCount > 0 ? `（${unknownCount}）` : ''}
            </button>
            <button type="button" className="btn" onClick={() => configStore.resetToDefaults()}>
              重置为安全默认
            </button>
            <button type="button" className="btn" onClick={() => configStore.saveLocalOverride()}>
              保存到本地
            </button>
          </div>

          <div>
            <div className="section-title-row">
              <h3>校验诊断</h3>
              <span className="spacer" />
              <span className="tag">{report.issues.length} 项</span>
            </div>
            <IssueList />
          </div>

          <RawConfigEditor />
        </div>

        <footer className="drawer-foot">
          <span style={{ fontSize: 11.5, color: 'var(--text-faint)' }}>
            修复提交后仅按配置分片重载对应模块；单个模块异常由错误边界隔离，不产生空白页。
          </span>
          <span className="spacer" style={{ flex: 1 }} />
          <button type="button" className="btn btn-primary" onClick={onClose}>完成</button>
        </footer>
      </aside>
    </>
  );
}
