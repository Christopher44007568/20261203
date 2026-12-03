import { useState } from 'react';
import { configStore } from './config/store';
import { useConfigState } from './config/useConfig';
import { TopBar } from './components/TopBar';
import { ConfigCenter } from './components/ConfigCenter';
import { ModuleCard } from './components/ModuleCard';
import { ReloadLog } from './components/ReloadLog';
import { DiagnosticsPanel } from './components/DiagnosticsPanel';
import { PipelineCard } from './components/PipelineCard';
import { AppIdentityModule } from './components/modules/AppIdentityModule';
import { ThemeModule } from './components/modules/ThemeModule';
import { FeaturesModule } from './components/modules/FeaturesModule';
import { ApiModule } from './components/modules/ApiModule';
import { LocaleModule } from './components/modules/LocaleModule';
import { DashboardModule } from './components/modules/DashboardModule';
import {
  AlertIcon,
  GlobeIcon,
  GridIcon,
  LayersIcon,
  PaletteIcon,
  PlugIcon,
  SlidersIcon,
} from './components/icons';

export function App() {
  const [centerOpen, setCenterOpen] = useState(false);
  const { loadError } = useConfigState();

  const handlePresetLoaded = (id: string) => {
    if (id !== 'healthy') setCenterOpen(true);
  };

  return (
    <div className="app-shell">
      <TopBar onOpenCenter={() => setCenterOpen(true)} onPreset={handlePresetLoaded} />

      {loadError && (
        <div className="global-banner error" role="alert">
          <AlertIcon size={15} />
          <span>{loadError}；已保留当前有效配置或安全默认值，应用不会白屏。</span>
          <span style={{ flex: 1 }} />
          <button type="button" className="btn btn-sm" onClick={() => configStore.dismissLoadError()}>
            关闭
          </button>
        </div>
      )}

      <main className="workspace">
        <div className="modules-grid">
          <ModuleCard section="app" icon={<LayersIcon size={17} />}>
            <AppIdentityModule />
          </ModuleCard>
          <ModuleCard section="theme" icon={<PaletteIcon size={17} />}>
            <ThemeModule />
          </ModuleCard>
          <ModuleCard section="features" icon={<SlidersIcon size={17} />}>
            <FeaturesModule />
          </ModuleCard>
          <ModuleCard section="api" icon={<PlugIcon size={17} />}>
            <ApiModule />
          </ModuleCard>
          <ModuleCard section="locale" icon={<GlobeIcon size={17} />}>
            <LocaleModule />
          </ModuleCard>
          <ModuleCard section="dashboard" icon={<GridIcon size={17} />}>
            <DashboardModule />
          </ModuleCard>
        </div>

        <aside className="side-rail">
          <ReloadLog />
          <DiagnosticsPanel />
          <PipelineCard />
        </aside>
      </main>

      <footer className="page-footer">
        Runtime Config Console · React 19 + TypeScript + Vite ·
        单错误隔离 · 安全默认值 · 未知字段保留诊断 · 修复后仅重载受影响模块
      </footer>

      <ConfigCenter open={centerOpen} onClose={() => setCenterOpen(false)} />
    </div>
  );
}
