import { ConfigPanel } from './components/ConfigPanel';
import { EventConsole } from './components/EventConsole';
import { KeyCap } from './components/KeyCap';
import { ModalLayer } from './components/ModalLayer';
import { PropagationLab } from './components/PropagationLab';
import { Sandbox } from './components/Sandbox';
import { ToastStack } from './components/ToastStack';
import { countAllOverrides, getEffectiveCombo } from './keybinding/binding';
import { AppProvider, useApp } from './state/AppProvider';

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function AppHeader() {
  const { state, toggleTheme, setHelpOpen, openModal } = useApp();
  const overrideCount = countAllOverrides(state.overrides);

  return (
    <header className="app-header">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">⌨</div>
        <div>
          <h1>Shortcut Scope Studio</h1>
          <p>浏览器内全局快捷键冲突配置器 · 命令索引 / 作用域 / 默认键位 / 传播模拟</p>
        </div>
      </div>
      <div className="header-actions">
        <span className="header-stat" title="已保存的作用域覆盖数量">
          <strong>{overrideCount}</strong> 个覆盖
        </span>
        <button type="button" className="button button-secondary header-button" onClick={() => openModal('modal:palette')}>
          命令面板
          <KeyCap combo={getEffectiveCombo('global.palette', state.overrides)} size="sm" />
        </button>
        <button type="button" className="button button-secondary header-button" onClick={() => setHelpOpen(true)}>
          帮助
          <KeyCap combo={getEffectiveCombo('global.help', state.overrides)} size="sm" />
        </button>
        <button
          type="button"
          className="button button-icon"
          onClick={toggleTheme}
          aria-label={state.theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
          title="切换主题"
        >
          {state.theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>
      </div>
    </header>
  );
}

function AppFooter() {
  return (
    <footer className="app-footer">
      <p>
        所有快捷键均在浏览器内通过真实 <code>KeyboardEvent</code> 监听与合成派发验证；覆盖配置保存在
        <code> localStorage</code>，不会上传。
      </p>
    </footer>
  );
}

function AppShell() {
  return (
    <div className="app-shell">
      <AppHeader />
      <main className="app-grid">
        <ConfigPanel />
        <div className="right-column">
          <Sandbox />
          <PropagationLab />
          <EventConsole />
        </div>
      </main>
      <AppFooter />
      <ModalLayer />
      <ToastStack />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
