import { useConfigState } from '../config/useConfig';

const STEPS = [
  { title: '运行时拉取', desc: 'fetch /runtime-config.json，超时与 HTTP 错误兜底' },
  { title: '解析与版本迁移', desc: 'JSON 解析；v1/v2 自动迁移到 v3 并保留未知字段' },
  { title: 'Schema 校验', desc: '缺失、类型、枚举、区间、格式、未知字段结构化诊断' },
  { title: '安全默认合并', desc: '逐字段 sanitize，每个配置段独立回退默认值' },
  { title: '分片定向重载', desc: '按 section 版本号仅重挂载受影响模块并记录日志' },
];

export function PipelineCard() {
  const { report } = useConfigState();
  return (
    <section className="panel" aria-label="加载管线">
      <header className="panel-head">
        <div>
          <h3 className="panel-title">加载与防护管线</h3>
          <p className="panel-sub">
            当前版本 v{report.version ?? '?'} → schema v{report.currentVersion}
            {report.migratedFrom !== null ? `（已从 v${report.migratedFrom} 迁移）` : ''}
          </p>
        </div>
      </header>
      <div className="panel-body">
        <div className="pipeline-steps">
          {STEPS.map((step, index) => (
            <div className="pipeline-step" key={step.title}>
              <span className="pipeline-num">{index + 1}</span>
              <div>
                <b>{step.title}</b>
                <span>{step.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
