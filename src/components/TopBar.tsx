import { useEffect, useRef, useState } from 'react';
import { configStore } from '../config/store';
import { useConfigState } from '../config/useConfig';
import {
  AlertIcon,
  BugIcon,
  CheckIcon,
  FileJsonIcon,
  LogoIcon,
  RefreshIcon,
  SparkIcon,
} from './icons';

// Chevron icon kept local to avoid widening the icon module.
function ChevronDownIcon(props: { size?: number }) {
  return (
    <svg width={props.size ?? 14} height={props.size ?? 14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

interface PresetEntry {
  id: string;
  label: string;
  desc: string;
}

const PRESETS: PresetEntry[] = [
  { id: 'healthy', label: '健康配置', desc: 'runtime-config.json · 全部通过' },
  { id: 'missing', label: '缺失必填项', desc: 'dashboard 段缺少 3 个字段' },
  { id: 'types', label: '类型错误', desc: 'api 段数字/布尔被写成字符串' },
  { id: 'unknown', label: '未知字段', desc: '4 个 schema 外字段保留诊断' },
  { id: 'stale', label: '过期版本 v2', desc: '自动迁移 v2 → v3 并提示修复' },
  { id: 'ancient', label: '远古版本 v1', desc: '扁平旧结构，全链路迁移' },
  { id: 'unsupported', label: '不受支持版本 v99', desc: '拒绝迁移并回退安全默认' },
  { id: 'corrupt', label: '损坏的 JSON', desc: '解析失败，全量安全兜底' },
];

function FaultMenu({ onPreset }: { onPreset?: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const { faults } = useConfigState();
  const faultCount = Object.keys(faults).length;

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const loadPreset = (id: string) => {
    setOpen(false);
    void configStore.loadPreset(id);
    onPreset?.(id);
  };

  return (
    <div className="menu-wrap" ref={wrapRef}>
      <button type="button" className={`btn${open ? ' btn-primary' : ''}`} onClick={() => setOpen((value) => !value)} aria-haspopup="menu" aria-expanded={open}>
        <BugIcon size={15} />
        故障注入
        {faultCount > 0 && <span className="badge-count" style={{ background: 'var(--error)' }}>{faultCount}</span>}
        <ChevronDownIcon size={13} />
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <div className="dropdown-label">运行时配置预设（真实 fetch public/configs）</div>
          {PRESETS.map((preset) => (
            <button key={preset.id} type="button" className="dropdown-item" role="menuitem" onClick={() => loadPreset(preset.id)}>
              {preset.id === 'healthy' ? <CheckIcon size={15} style={{ color: 'var(--ok)', flex: 'none' }} /> : <AlertIcon size={15} style={{ color: 'var(--warn)', flex: 'none' }} />}
              <span>
                {preset.label}
                <span className="item-desc">{preset.desc}</span>
              </span>
            </button>
          ))}
          <div className="dropdown-divider" />
          <div className="dropdown-label">模块级运行时异常（验证错误隔离）</div>
          <button
            type="button"
            className="dropdown-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              configStore.setModuleFault('dashboard', '故障注入：DashboardModule 渲染过程中抛出异常');
            }}
          >
            <BugIcon size={15} style={{ color: 'var(--error)', flex: 'none' }} />
            <span>注入 Dashboard 渲染异常<span className="item-desc">仅该卡片进入错误边界兜底</span></span>
          </button>
          <button
            type="button"
            className="dropdown-item"
            role="menuitem"
            disabled={faultCount === 0}
            onClick={() => {
              setOpen(false);
              configStore.clearAllFaults();
            }}
          >
            <SparkIcon size={15} style={{ color: 'var(--ok)', flex: 'none' }} />
            <span>清除全部模块故障<span className="item-desc">恢复所有模块正常渲染</span></span>
          </button>
        </div>
      )}
    </div>
  );
}

export function TopBar({ onOpenCenter, onPreset }: { onOpenCenter: () => void; onPreset?: (id: string) => void }) {
  const { report, phase, fetching } = useConfigState();
  const issueBadge = report.errorCount + report.warningCount;

  const pillClass = phase === 'loading'
    ? 'status-pill'
    : report.errorCount > 0
      ? 'status-pill is-error'
      : report.warningCount > 0
        ? 'status-pill is-warn'
        : 'status-pill is-ok';
  const pillText = phase === 'loading'
    ? '正在加载运行时配置…'
    : report.errorCount > 0
      ? `${report.errorCount} 个错误 · 安全默认运行`
      : report.warningCount > 0
        ? `${report.warningCount} 个警告 · 已启动`
        : '配置健康 · 全部模块正常';

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark"><LogoIcon size={21} /></span>
        <div className="brand-text">
          <div className="brand-title">Runtime Config Console</div>
          <div className="brand-sub">运行时配置加载 · 校验 · 定向重载</div>
        </div>
      </div>
      <span className="topbar-spacer" />
      <span className={pillClass} role="status">
        <span className="dot" />
        {pillText}
      </span>
      <button type="button" className="btn btn-icon" title="重新拉取当前配置" onClick={() => void configStore.refetch()} disabled={fetching}>
        <RefreshIcon size={16} className={fetching ? 'spin' : undefined} />
      </button>
      <FaultMenu onPreset={onPreset} />
      <button type="button" className="btn btn-primary" onClick={onOpenCenter}>
        <FileJsonIcon size={15} />
        配置中心
        {issueBadge > 0 && <span className="badge-count">{issueBadge > 99 ? '99+' : issueBadge}</span>}
      </button>
    </header>
  );
}
