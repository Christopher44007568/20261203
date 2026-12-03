import { useConfigSection } from '../../config/useConfig';

function FlagRow({ name, label, enabled }: { name: string; label: string; enabled: boolean }) {
  return (
    <div className="flag-row">
      <span>
        <span className="flag-name mono" style={{ display: 'block', fontSize: 11 }}>{name}</span>
        {label}
      </span>
      <span className={`switch${enabled ? ' on' : ''}`} role="switch" aria-checked={enabled} aria-label={label} />
    </div>
  );
}

export function FeaturesModule() {
  const features = useConfigSection('features');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {features.maintenanceMode && (
        <div className="health-note is-defaulted" style={{ margin: 0 }}>
          <span>维护模式已开启：普通用户将看到维护页（由 `features.maintenanceMode` 驱动）。</span>
        </div>
      )}
      <FlagRow name="newDashboard" label="新版仪表盘" enabled={features.newDashboard} />
      <FlagRow name="betaSearch" label="Beta 搜索" enabled={features.betaSearch} />
      <FlagRow name="maintenanceMode" label="维护模式" enabled={features.maintenanceMode} />
      <div className="kv-grid" style={{ marginTop: 2 }}>
        <span className="kv-key">最近项上限</span>
        <span className="kv-val mono">{features.maxRecentItems} 条</span>
      </div>
    </div>
  );
}
