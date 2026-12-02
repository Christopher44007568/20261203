import type { ReactNode } from 'react';
import { getEffectiveCombo } from '../keybinding/binding';
import { useApp } from '../state/AppProvider';
import { KeyCap } from './KeyCap';

interface SurfaceActionProps {
  commandId: string;
  children: ReactNode;
  variant?: 'primary' | 'ghost';
}

function SurfaceAction({ commandId, children, variant = 'ghost' }: SurfaceActionProps) {
  const { state, executeCommand } = useApp();
  const combo = getEffectiveCombo(commandId, state.overrides);
  return (
    <button
      type="button"
      className={`button button-small button-${variant}`}
      onClick={() => executeCommand(commandId)}
    >
      <span>{children}</span>
      <KeyCap combo={combo} size="sm" />
    </button>
  );
}

export function EditorSurface() {
  const { state, updateEditorText } = useApp();
  const editor = state.editor;

  return (
    <section
      className="surface editor-surface"
      data-scope-anchor="page:editor"
      tabIndex={-1}
      aria-label="文档编辑器页面作用域"
    >
      <header className="surface-header">
        <div>
          <h3>文档编辑器</h3>
          <p>页面作用域 `page:editor` · 快捷键只在此页面激活时参与解析</p>
        </div>
        <div className="surface-actions">
          <SurfaceAction commandId="editor.save" variant="primary">保存</SurfaceAction>
          <SurfaceAction commandId="editor.runChecks">运行检查</SurfaceAction>
          <SurfaceAction commandId="editor.format">格式化</SurfaceAction>
        </div>
      </header>

      <textarea
        className="editor-textarea"
        value={editor.text}
        aria-label="模拟文档内容"
        spellCheck={false}
        onChange={(event) => updateEditorText(event.target.value)}
      />

      <div className="editor-status" aria-live="polite">
        <span className={editor.savedAt ? 'status-dot status-ok' : 'status-dot'} />
        <span>{editor.savedAt ? `已保存 ${editor.savedAt}` : '尚未保存'}</span>
        <span>检查运行 {editor.checksRun} 次</span>
        {editor.formatted ? <span className="badge badge-scope">已格式化</span> : null}
      </div>

      <div className="terminal" data-node-label="编辑器终端">
        <div className="terminal-bar">
          <span className="terminal-dot terminal-dot-red" />
          <span className="terminal-dot terminal-dot-yellow" />
          <span className="terminal-dot terminal-dot-green" />
          <span>terminal — scope:editor</span>
        </div>
        <div className="terminal-log" aria-live="polite">
          {editor.terminal.map((line, index) => (
            <div key={`${index}-${line}`}>{line}</div>
          ))}
        </div>
        <input
          className="terminal-input"
          data-editor-terminal-input
          aria-label="编辑器终端输入"
          placeholder="点击或按 Alt+T 聚焦；输入仅为模拟"
        />
      </div>
    </section>
  );
}

function LineChart() {
  const points = '0,92 42,70 84,78 126,48 168,56 210,30 252,38 294,18';
  return (
    <svg className="chart-svg" viewBox="0 0 300 110" role="img" aria-label="模拟折线图">
      <defs>
        <linearGradient id="lineFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline points={`0,110 ${points} 294,110`} fill="url(#lineFill)" stroke="none" />
      <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {points.split(' ').map((point) => {
        const [x, y] = point.split(',').map(Number);
        return <circle key={point} cx={x} cy={y} r="3.5" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2" />;
      })}
    </svg>
  );
}

function BarChart({ refreshCount }: { refreshCount: number }) {
  const values = [42, 68, 55, 82, 61, 90, 74];
  return (
    <div className="bar-chart" role="img" aria-label="模拟柱状图">
      {values.map((value, index) => (
        <div className="bar-column" key={index}>
          <div
            className="bar-value"
            style={{ height: `${Math.min(96, value + (refreshCount % 5) * 3)}%` }}
          />
          <span>{['一', '二', '三', '四', '五', '六', '日'][index]}</span>
        </div>
      ))}
    </div>
  );
}

export function DashboardSurface() {
  const { state } = useApp();
  const dashboard = state.dashboard;

  return (
    <section
      className="surface dashboard-surface"
      data-scope-anchor="page:dashboard"
      tabIndex={-1}
      aria-label="数据看板页面作用域"
    >
      <header className="surface-header">
        <div>
          <h3>数据看板</h3>
          <p>页面作用域 `page:dashboard` · 刷新、图表和导出键位仅在此页面生效</p>
        </div>
        <div className="surface-actions">
          <SurfaceAction commandId="dashboard.refresh" variant="primary">刷新</SurfaceAction>
          <SurfaceAction commandId="dashboard.toggleChart">切换图表</SurfaceAction>
          <SurfaceAction commandId="dashboard.export">导出</SurfaceAction>
        </div>
      </header>

      <div className="metric-grid">
        <article className="metric-card">
          <span>活跃用户</span>
          <strong>{(12840 + dashboard.refreshes * 37).toLocaleString('zh-CN')}</strong>
          <em>模拟实时指标</em>
        </article>
        <article className="metric-card">
          <span>转化率</span>
          <strong>{(4.8 + (dashboard.refreshes % 5) * 0.1).toFixed(1)}%</strong>
          <em>较上周 +0.6%</em>
        </article>
        <article className="metric-card">
          <span>导出份数</span>
          <strong>{dashboard.exports}</strong>
          <em>仅记录操作，不下载文件</em>
        </article>
      </div>

      <div className="chart-card">
        <div className="chart-header">
          <h4>{dashboard.chart === 'line' ? '访问趋势（折线）' : '每日访问（柱状）'}</h4>
          <span className="muted-label">{dashboard.updatedAt ? `更新 ${dashboard.updatedAt}` : '等待刷新'}</span>
        </div>
        {dashboard.chart === 'line' ? <LineChart /> : <BarChart refreshCount={dashboard.refreshes} />}
      </div>
    </section>
  );
}
