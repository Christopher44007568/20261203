import { configStore } from '../config/store';
import { useConfigState } from '../config/useConfig';
import type { ConfigIssue, Severity } from '../config/types';
import { AlertIcon, CheckIcon, InfoIcon, TrashIcon, WarnIcon, WrenchIcon } from './icons';

const SEVERITY_META: Record<Severity, { cls: string; label: string; icon: typeof AlertIcon }> = {
  error: { cls: 'sev-error', label: '错误', icon: AlertIcon },
  warning: { cls: 'sev-warning', label: '警告', icon: WarnIcon },
  info: { cls: 'sev-info', label: '信息', icon: InfoIcon },
};

const CODE_LABEL: Record<string, string> = {
  'parse-error': 'PARSE',
  'load-error': 'LOAD',
  'root-not-object': 'ROOT',
  'version-missing': 'VERSION',
  'version-stale': 'STALE',
  'version-unsupported': 'UNSUPPORTED',
  'missing-required': 'MISSING',
  'type-mismatch': 'TYPE',
  'enum-invalid': 'ENUM',
  'range-invalid': 'RANGE',
  'format-invalid': 'FORMAT',
  'unknown-field': 'UNKNOWN',
  'migration-applied': 'MIGRATED',
};

function IssueCard({ issue }: { issue: ConfigIssue }) {
  const meta = SEVERITY_META[issue.severity];
  const Icon = meta.icon;

  const handleFix = () => {
    if (issue.code === 'unknown-field') {
      configStore.removeUnknown(issue.path);
    } else {
      configStore.applyIssue(issue.id);
    }
  };

  const fixLabel = issue.fix?.label ?? '应用修复';
  const canFix = Boolean(issue.fix) && issue.code !== 'migration-applied';

  return (
    <article className={`issue-card ${meta.cls}`}>
      <div className="issue-top">
        <span className="issue-icon"><Icon size={17} /></span>
        <div style={{ minWidth: 0 }}>
          <div className="issue-title">{issue.title}</div>
          <div className="issue-path">
            <code>{issue.path || '(root)'}</code>
            {' · '}
            <span className="tag" style={{ padding: '0 6px', fontSize: 10 }}>{CODE_LABEL[issue.code] ?? issue.code}</span>
            {' · '}{meta.label}
          </div>
        </div>
      </div>
      <p className="issue-body">{issue.message}</p>
      {(issue.expected || issue.actual) && (
        <dl className="issue-meta">
          {issue.expected && (<><dt>期望</dt><dd>{issue.expected}</dd></>)}
          {issue.actual && (<><dt>实际</dt><dd>{issue.actual}</dd></>)}
        </dl>
      )}
      <div className="issue-suggestion">修复提示：{issue.suggestion}</div>
      {canFix && (
        <div className="issue-actions">
          <button
            type="button"
            className={`btn btn-sm ${issue.severity === 'error' ? 'btn-primary' : ''}`}
            onClick={handleFix}
          >
            {issue.code === 'unknown-field' ? <TrashIcon size={13} /> : <WrenchIcon size={13} />}
            {fixLabel}
          </button>
        </div>
      )}
      {issue.code === 'migration-applied' && (
        <div className="issue-actions">
          <span className="tag info"><CheckIcon size={12} /> 已自动处理，无需操作</span>
        </div>
      )}
    </article>
  );
}

export function IssueList() {
  const { report } = useConfigState();
  const issues = report.issues;
  if (issues.length === 0) {
    return (
      <div className="panel" style={{ padding: '26px 18px', textAlign: 'center' }}>
        <span className="tag ok" style={{ fontSize: 13, padding: '6px 14px' }}>
          <CheckIcon size={15} />
          配置校验通过
        </span>
        <p style={{ color: 'var(--text-muted)', fontSize: 12.5, margin: '12px 0 0' }}>
          未发现缺失项、类型错误、未知字段或版本问题，全部模块按配置运行。
        </p>
      </div>
    );
  }
  return (
    <div className="issue-list">
      {issues.map((issue) => <IssueCard key={issue.id} issue={issue} />)}
    </div>
  );
}
