import type { MigrationReport, UrlNotice } from '../url-state/types';

interface NoticeBannerProps {
  notices: UrlNotice[];
  migration: MigrationReport | null;
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
  onCopyCleanLink: () => void;
  copyFeedback: string;
}

function NoticeIcon({ kind }: { kind: UrlNotice['kind'] }) {
  if (kind === 'migration') {
    return (
      <svg className="notice-icon" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <path
          fill="currentColor"
          d="M10 1.5a8.5 8.5 0 1 0 8.5 8.5A8.5 8.5 0 0 0 10 1.5Zm.75 4.25v5.2l3.4 2.05-.75 1.24L9 11.6V5.75Z"
        />
      </svg>
    );
  }
  return (
    <svg className="notice-icon" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M10 1.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm.75 4.5v5.25h-1.5V6Zm0 7.25v1.5h-1.5v-1.5Z"
      />
    </svg>
  );
}

/**
 * URL 解析提示区：非法参数 / 未知参数 / 版本迁移均逐条渲染，
 * 提供“复制清理后的链接”与单条 / 全部关闭的恢复出口。
 */
export function NoticeBanner({
  notices,
  migration,
  onDismiss,
  onDismissAll,
  onCopyCleanLink,
  copyFeedback,
}: NoticeBannerProps) {
  if (notices.length === 0) return null;

  const migrationNotice = notices.find((notice) => notice.kind === 'migration');
  const problemNotices = notices.filter((notice) => notice.kind !== 'migration');

  return (
    <section
      className="notice-banner"
      role="region"
      aria-label="链接参数校验与迁移提示"
      aria-live="polite"
      data-testid="notice-banner"
    >
      <div className="notice-banner-head">
        <div className="notice-banner-title">
          <span className="notice-badge" aria-hidden="true">!</span>
          <h2>
            {migrationNotice
              ? '旧版链接已迁移，部分参数需要你确认'
              : `链接中有 ${problemNotices.length} 项参数无法识别，已安全忽略`}
          </h2>
        </div>
        <div className="notice-banner-actions">
          <button type="button" className="btn btn-small btn-outline" data-action="copy-clean-link" onClick={onCopyCleanLink}>
            {copyFeedback || '复制清理后的链接'}
          </button>
          <button type="button" className="btn btn-small btn-ghost" data-action="dismiss-all-notices" onClick={onDismissAll}>
            全部忽略
          </button>
        </div>
      </div>

      {migrationNotice && <p className="notice-summary" data-notice-kind="migration">{migrationNotice.message}</p>}

      {migration && migration.fields.length > 0 && (
        <ul className="migration-fields" aria-label="字段迁移明细">
          {migration.fields.map((field) => (
            <li key={`${field.rawKey}-${field.canonicalField}`} className="migration-field-chip">
              <code>{field.rawKey}</code>
              <span aria-hidden="true">→</span>
              <code>{String(field.canonicalField)}</code>
              <span className="migration-note">{field.mappingNote}</span>
            </li>
          ))}
        </ul>
      )}

      {problemNotices.length > 0 && (
        <ul className="notice-list">
          {problemNotices.map((notice) => (
            <li
              key={notice.id}
              className={`notice-item notice-item-${notice.kind}`}
              data-notice-field={notice.field}
              data-notice-kind={notice.kind}
            >
              <NoticeIcon kind={notice.kind} />
              <p className="notice-message">{notice.message}</p>
              <button
                type="button"
                className="notice-dismiss"
                aria-label={`关闭提示：${notice.message.slice(0, 24)}…`}
                onClick={() => onDismiss(notice.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
