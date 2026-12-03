import { useEffect, useRef, useState, type ReactNode } from 'react';
import { configStore } from '../config/store';
import { useConfigState } from '../config/useConfig';
import { SECTION_META } from '../config/schema';
import type { SectionId } from '../config/types';
import { ModuleErrorBoundary } from './ErrorBoundary';
import { BugIcon, RefreshIcon, WarnIcon, AlertIcon } from './icons';
import { formatAge, useMountAge } from '../hooks/useMountAge';

/** A component that always throws during render — used by fault injection. */
function FaultThrow({ message }: { message: string }): never {
  throw new Error(message);
}

interface ModuleCardProps {
  section: SectionId;
  icon: ReactNode;
  children: ReactNode;
}

export function ModuleCard({ section, icon, children }: ModuleCardProps) {
  const state = useConfigState();
  const revision = state.revisions[section];
  const meta = SECTION_META[section];
  const health = state.report.sectionHealth[section];
  const sectionIssues = state.report.issues.filter((issue) => issue.section === section);
  const faultMessage = state.faults[section];
  const age = useMountAge(1000);

  const [flash, setFlash] = useState(false);
  const previousRevision = useRef(revision);
  useEffect(() => {
    if (previousRevision.current !== revision) {
      previousRevision.current = revision;
      setFlash(true);
      const timer = window.setTimeout(() => setFlash(false), 780);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [revision]);

  const errorCount = sectionIssues.filter((i) => i.severity === 'error').length;
  const warningCount = sectionIssues.filter((i) => i.severity === 'warning').length;

  const toggleFault = () => {
    if (faultMessage) {
      configStore.clearModuleFault(section);
    } else {
      configStore.setModuleFault(section, `故障注入：${meta.moduleName} 渲染过程中抛出异常`);
    }
  };

  return (
    <section
      className={`module-card panel${health === 'defaulted' ? ' is-defaulted' : ''}${faultMessage ? ' is-fault' : ''}`}
      aria-label={`${meta.title}模块`}
    >
      <header className="module-head">
        <span className="module-icon">{icon}</span>
        <div className="module-title-wrap">
          <div className="module-title">
            {meta.title}
            {health === 'defaulted' && <span className="tag error">安全默认</span>}
            {health === 'warning' && <span className="tag warn">诊断警告</span>}
          </div>
          <div className="module-module-id">
            {meta.moduleName} · 实例 {formatAge(age)}
          </div>
        </div>
        <span className={`gen-badge${flash ? ' flash' : ''}`} title="该模块配置分片的重载世代">
          gen #{revision}
        </span>
        <button
          type="button"
          className={`icon-btn${faultMessage ? ' is-active' : ''}`}
          title={faultMessage ? '清除注入的模块异常' : '注入模块运行时异常（验证错误隔离）'}
          onClick={toggleFault}
          aria-pressed={Boolean(faultMessage)}
        >
          <BugIcon size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title={`仅重载 ${meta.moduleName}`}
          onClick={() => configStore.reloadModule(section)}
        >
          <RefreshIcon size={15} className={flash ? 'spin' : undefined} />
        </button>
      </header>

      <div className="module-body">
        <div className={`reload-bar${flash ? ' is-reloading' : ''}`} aria-hidden="true" />

        {health === 'defaulted' && (
          <div className="health-note is-defaulted" role="status">
            <AlertIcon size={14} />
            <span>
              本段有 {errorCount} 个配置错误，已按安全默认值渲染；修复配置后本模块将定向重载。
            </span>
          </div>
        )}
        {health === 'warning' && (
          <div className="health-note is-warning" role="status">
            <WarnIcon size={14} />
            <span>
              本段有 {warningCount} 个警告（未知字段或过期版本），不影响启动，详见配置中心。
            </span>
          </div>
        )}

        <ModuleErrorBoundary
          scope={meta.moduleName}
          key={faultMessage ? `fault-${revision}` : `healthy-${revision}`}
          onRetry={() => configStore.clearModuleFault(section)}
        >
          {faultMessage ? (
            <FaultThrow message={faultMessage} />
          ) : (
            <div key={revision} className="module-generation">
              {children}
            </div>
          )}
        </ModuleErrorBoundary>
      </div>
    </section>
  );
}
