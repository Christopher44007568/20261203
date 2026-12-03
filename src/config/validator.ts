import {
  FIELD_SPECS,
  KNOWN_PATHS,
  SAFE_DEFAULT_CONFIG,
  getPath,
  hasPath,
  isPlainObject,
  previewValue,
  setPath,
  type FieldSpec,
} from './schema';
import { migrateConfig, detectVersion, UnsupportedVersionError } from './migrations';
import {
  SCHEMA_VERSION,
  SECTION_IDS,
  type AppConfig,
  type ConfigIssue,
  type SectionHealth,
  type SectionId,
  type UnknownField,
  type ValidationReport,
} from './types';

export interface ProcessResult {
  report: ValidationReport;
  resolved: AppConfig;
  effectiveRaw: unknown;
  migratedFrom: number | null;
  migrationSteps: string[];
}

export function parseConfigText(text: string): { ok: true; value: unknown } | { ok: false; message: string } {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (error) {
    return { ok: false, message: friendlyJsonError(text, error) };
  }
}

function friendlyJsonError(text: string, error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const positionMatch = raw.match(/position\s+(\d+)/i);
  if (positionMatch) {
    const position = Number(positionMatch[1]);
    const before = text.slice(0, position);
    const line = before.split('\n').length;
    const column = position - before.lastIndexOf('\n');
    return `JSON 解析失败（第 ${line} 行第 ${column} 列）：${raw}`;
  }
  return `JSON 解析失败：${raw}`;
}

export function emptyReport(): ValidationReport {
  return {
    issues: [],
    unknownFields: [],
    version: null,
    currentVersion: SCHEMA_VERSION,
    migratedFrom: null,
    migrationSteps: [],
    sectionHealth: {
      app: 'ok', theme: 'ok', features: 'ok', api: 'ok', locale: 'ok', dashboard: 'ok',
    },
    errorCount: 0,
    warningCount: 0,
    infoCount: 0,
  };
}

export function buildParseErrorReport(message: string): ValidationReport {
  const report = emptyReport();
  report.issues.push({
    id: 'parse-error:root',
    code: 'parse-error',
    severity: 'error',
    path: '',
    section: 'meta',
    title: '配置不是合法 JSON',
    message,
    suggestion: '检查逗号、括号与引号；可在编辑器中粘贴修正后的 JSON，或点击“载入健康示例”。当前所有模块已使用安全默认值运行。',
    autoFixable: false,
  });
  report.errorCount = 1;
  for (const id of SECTION_IDS) report.sectionHealth[id] = 'defaulted';
  return report;
}

export function buildLoadErrorReport(message: string): ValidationReport {
  const report = emptyReport();
  report.issues.push({
    id: 'load-error:root',
    code: 'load-error',
    severity: 'error',
    path: '',
    section: 'meta',
    title: '运行时配置加载失败',
    message,
    suggestion: '确认 /runtime-config.json 可访问；也可以在配置中心直接粘贴配置后应用。应用已切换到安全默认值。',
    autoFixable: false,
  });
  report.errorCount = 1;
  for (const id of SECTION_IDS) report.sectionHealth[id] = 'defaulted';
  return report;
}

function sectionOfPath(path: string): SectionId | 'meta' | 'diagnostics' {
  const head = path.split('.')[0];
  return (SECTION_IDS as readonly string[]).includes(head) ? (head as SectionId) : path === 'schemaVersion' ? 'meta' : 'diagnostics';
}

function issueId(code: string, path: string): string {
  return `${code}:${path || 'root'}`;
}

function missingIssue(spec: FieldSpec): ConfigIssue {
  return {
    id: issueId('missing-required', spec.path),
    code: 'missing-required',
    severity: 'error',
    path: spec.path,
    section: spec.section,
    title: `缺少必填项「${spec.label}」`,
    message: `配置中缺少 ${spec.path}（${spec.label}），该字段为必填项。`,
    expected: describeExpected(spec),
    actual: 'undefined（字段缺失）',
    suggestion: `已为该字段准备安全默认值 ${previewValue(spec.defaultValue)}；点击“应用修复”会把默认值写回配置。`,
    fix: { kind: 'set', path: spec.path, value: spec.defaultValue, label: `填入默认值 ${previewValue(spec.defaultValue)}` },
    autoFixable: true,
  };
}

function describeExpected(spec: FieldSpec): string {
  switch (spec.type) {
    case 'number':
      return `number（${spec.min ?? '-∞'} ~ ${spec.max ?? '+∞'}）`;
    case 'boolean':
      return 'boolean（true / false）';
    case 'enum':
      return `枚举：${(spec.enumValues ?? []).join(' | ')}`;
    case 'color':
      return '十六进制颜色，如 #6366f1';
    case 'url':
      return '合法 URL（允许空字符串表示未配置）';
    case 'stringArray':
      return `字符串数组，元素取自：${(spec.enumValues ?? []).join(', ')}`;
    default:
      return 'string';
  }
}

function typeIssue(spec: FieldSpec, value: unknown, fixValue: unknown, coerced: boolean): ConfigIssue {
  const actualType = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  return {
    id: issueId('type-mismatch', spec.path),
    code: 'type-mismatch',
    severity: 'error',
    path: spec.path,
    section: spec.section,
    title: `「${spec.label}」类型错误`,
    message: `${spec.path} 期望 ${describeExpected(spec)}，实际收到 ${actualType}：${previewValue(value)}。`,
    expected: describeExpected(spec),
    actual: `${actualType} ${previewValue(value)}`,
    suggestion: coerced
      ? `检测到可安全转换的值，修复将把 ${previewValue(value)} 转换为 ${previewValue(fixValue)}；运行时暂用安全默认值。`
      : `请将 ${spec.path} 改为 ${describeExpected(spec)}；修复会写入安全默认值 ${previewValue(spec.defaultValue)}。`,
    fix: { kind: 'set', path: spec.path, value: fixValue, label: coerced ? `转换为 ${previewValue(fixValue)}` : `重置为默认 ${previewValue(spec.defaultValue)}` },
    autoFixable: true,
  };
}

function semanticIssue(
  spec: FieldSpec,
  code: ConfigIssue['code'],
  value: unknown,
  message: string,
  suggestion: string,
  fixValue: unknown,
  fixLabel: string,
): ConfigIssue {
  return {
    id: issueId(code, spec.path),
    code,
    severity: 'error',
    path: spec.path,
    section: spec.section,
    title: `「${spec.label}」取值不合法`,
    message,
    expected: describeExpected(spec),
    actual: previewValue(value),
    suggestion,
    fix: { kind: 'set', path: spec.path, value: fixValue, label: fixLabel },
    autoFixable: true,
  };
}

const COLOR_RE = /^#([0-9a-fA-F]{6})$/;

function checkType(spec: FieldSpec, value: unknown): boolean {
  switch (spec.type) {
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'enum':
    case 'color':
    case 'url':
    case 'string':
      return typeof value === 'string';
    case 'stringArray':
      return Array.isArray(value) && value.every((item) => typeof item === 'string');
    default:
      return false;
  }
}

function clamp(value: number, min: number | undefined, max: number | undefined): number {
  let result = value;
  if (min !== undefined) result = Math.max(min, result);
  if (max !== undefined) result = Math.min(max, result);
  return result;
}

/** Validate one field, record issues and write a sanitized value into resolved. */
function validateField(
  spec: FieldSpec,
  root: Record<string, unknown>,
  issues: ConfigIssue[],
  resolved: AppConfig,
  markDefaulted: (section: SectionId) => void,
): void {
  const exists = hasPath(root, spec.path);
  const value = getPath(root, spec.path);
  const writeResolved = (next: unknown) => setPath(resolved as unknown as Record<string, unknown>, spec.path, next);

  if (!exists || value === undefined) {
    issues.push(missingIssue(spec));
    writeResolved(spec.defaultValue);
    markDefaulted(spec.section);
    return;
  }

  if (!checkType(spec, value)) {
    const coerced = spec.coerce ? spec.coerce(value) : undefined;
    const fixValue = coerced !== undefined ? coerced : spec.defaultValue;
    issues.push(typeIssue(spec, value, fixValue, coerced !== undefined));
    writeResolved(spec.defaultValue);
    markDefaulted(spec.section);
    return;
  }

  if (spec.type === 'enum' && !spec.enumValues?.includes(value)) {
    issues.push(semanticIssue(
      spec, 'enum-invalid', value,
      `${spec.path} 的值 ${previewValue(value)} 不在允许范围内（${(spec.enumValues ?? []).join(', ')}）。`,
      `请改用枚举值之一；修复将重置为安全默认值 ${previewValue(spec.defaultValue)}。`,
      spec.defaultValue, `重置为 ${previewValue(spec.defaultValue)}`,
    ));
    writeResolved(spec.defaultValue);
    markDefaulted(spec.section);
    return;
  }

  if (spec.type === 'number' && typeof value === 'number') {
    if ((spec.min !== undefined && value < spec.min) || (spec.max !== undefined && value > spec.max)) {
      const clamped = clamp(value, spec.min, spec.max);
      issues.push(semanticIssue(
        spec, 'range-invalid', value,
        `${spec.path}=${value} 超出允许区间 [${spec.min ?? '-∞'}, ${spec.max ?? '+∞'}]。`,
        `修复会把数值收敛到安全区间内（${value} → ${clamped}），运行时也按收敛值生效。`,
        clamped, `收敛到 ${clamped}`,
      ));
      writeResolved(clamped);
      markDefaulted(spec.section);
      return;
    }
    writeResolved(value);
    return;
  }

  if (spec.type === 'color' && typeof value === 'string' && !COLOR_RE.test(value)) {
    issues.push(semanticIssue(
      spec, 'format-invalid', value,
      `${spec.path}=${previewValue(value)} 不是合法的 #RRGGBB 十六进制颜色。`,
      `请改为形如 #6366f1 的颜色值；修复将写入安全默认色 ${spec.defaultValue}。`,
      spec.defaultValue, `重置为 ${spec.defaultValue}`,
    ));
    writeResolved(spec.defaultValue);
    markDefaulted(spec.section);
    return;
  }

  if (spec.type === 'url' && typeof value === 'string' && value.trim() !== '') {
    try {
      // eslint-disable-next-line no-new
      new URL(value);
    } catch {
      issues.push(semanticIssue(
        spec, 'format-invalid', value,
        `${spec.path}=${previewValue(value)} 不是合法 URL。`,
        '请填写完整的 http(s) 端点；修复将清空基址并启用模拟模式。',
        spec.defaultValue, '重置为空基址',
      ));
      writeResolved(spec.defaultValue);
      markDefaulted(spec.section);
      return;
    }
    writeResolved(value.trim());
    return;
  }

  if (spec.type === 'stringArray' && Array.isArray(value) && spec.enumValues) {
    const valid = value.filter((item): item is string => typeof item === 'string' && spec.enumValues!.includes(item));
    const invalid = value.filter((item) => !spec.enumValues?.includes(item));
    if (invalid.length > 0 || valid.length !== value.length) {
      issues.push(semanticIssue(
        spec, 'enum-invalid', value,
        `${spec.path} 包含未知组件标识：${invalid.map((item) => previewValue(item)).join(', ')}。`,
        `修复会移除无效标识并保留合法顺序，结果为 ${previewValue(valid)}。`,
        valid, `过滤为 ${previewValue(valid)}`,
      ));
      writeResolved(valid);
      markDefaulted(spec.section);
      return;
    }
    writeResolved(value);
    return;
  }

  writeResolved(value);
}

/** Recursively find keys that are not part of the schema; they stay as diagnostics. */
function scanUnknownFields(
  node: unknown,
  basePath: string,
  issues: ConfigIssue[],
  unknownFields: UnknownField[],
): void {
  if (!isPlainObject(node)) return;
  for (const key of Object.keys(node)) {
    const path = basePath ? `${basePath}.${key}` : key;
    const value = node[key];
    if (KNOWN_PATHS.has(path)) {
      if (isPlainObject(value)) scanUnknownFields(value, path, issues, unknownFields);
      continue;
    }
    const issue: ConfigIssue = {
      id: issueId('unknown-field', path),
      code: 'unknown-field',
      severity: 'warning',
      path,
      section: sectionOfPath(path),
      title: `未知字段「${key}」`,
      message: `配置中存在 schema 未定义的字段 ${path}（值：${previewValue(value)}）。该字段不会被任何模块读取。`,
      expected: '该字段不在当前版本 schema 中',
      actual: previewValue(value),
      suggestion: '未知字段会原样保留在诊断与原始配置中，不影响启动；如确认是废弃字段，可点击“移除”清理，或在编辑器中删除。',
      fix: { kind: 'remove', path, label: `移除未知字段 ${path}` },
      autoFixable: false,
    };
    issues.push(issue);
    unknownFields.push({ path, valuePreview: previewValue(value), value });
  }
}

function finalizeReport(issues: ConfigIssue[], unknownFields: UnknownField[], version: number | null, migratedFrom: number | null, steps: string[]): ValidationReport {
  const sectionHealth = {
    app: 'ok', theme: 'ok', features: 'ok', api: 'ok', locale: 'ok', dashboard: 'ok',
  } as Record<SectionId, SectionHealth>;
  let errorCount = 0;
  let warningCount = 0;
  let infoCount = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') errorCount += 1;
    if (issue.severity === 'warning') warningCount += 1;
    if (issue.severity === 'info') infoCount += 1;
    if (issue.section !== 'meta' && issue.section !== 'diagnostics') {
      const current = sectionHealth[issue.section];
      if (issue.severity === 'error') sectionHealth[issue.section] = 'defaulted';
      else if (issue.severity === 'warning' && current === 'ok') sectionHealth[issue.section] = 'warning';
    }
  }
  return {
    issues, unknownFields, version, currentVersion: SCHEMA_VERSION,
    migratedFrom, migrationSteps: steps, sectionHealth,
    errorCount, warningCount, infoCount,
  };
}

/**
 * Full pipeline: version detection -> migration -> schema validation -> safe merge.
 * Never throws for malformed input; every failure degrades to safe defaults.
 */
export function processConfig(raw: unknown): ProcessResult {
  const fallbackResolved = structuredClone(SAFE_DEFAULT_CONFIG) as AppConfig;

  if (!isPlainObject(raw)) {
    const issues: ConfigIssue[] = [{
      id: 'root-not-object:root',
      code: 'root-not-object',
      severity: 'error',
      path: '',
      section: 'meta',
      title: '配置根节点不是对象',
      message: `配置根必须是 JSON 对象，实际为 ${Array.isArray(raw) ? 'array' : raw === null ? 'null' : typeof raw}。`,
      suggestion: '请将配置改为 { ... } 结构；应用已启用安全默认值，也可一键重置为默认配置。',
      fix: { kind: 'reset-defaults', label: '重置为安全默认配置' },
      autoFixable: true,
    }];
    return { report: finalizeReport(issues, [], null, null, []), resolved: fallbackResolved, effectiveRaw: SAFE_DEFAULT_CONFIG, migratedFrom: null, migrationSteps: [] };
  }

  const issues: ConfigIssue[] = [];
  const version = detectVersion(raw);
  let effectiveRaw: unknown = raw;
  let migratedFrom: number | null = null;
  const migrationSteps: string[] = [];

  if (version === null) {
    issues.push({
      id: 'version-missing:schemaVersion',
      code: 'version-missing',
      severity: 'warning',
      path: 'schemaVersion',
      section: 'meta',
      title: '未声明配置版本',
      message: '配置缺少 schemaVersion（或旧版 version）字段，将按当前 v3 schema 校验。',
      expected: `schemaVersion = ${SCHEMA_VERSION}`,
      suggestion: `建议在根节点添加 "schemaVersion": ${SCHEMA_VERSION}，便于后续版本迁移。`,
      fix: { kind: 'set', path: 'schemaVersion', value: SCHEMA_VERSION, label: `写入 schemaVersion: ${SCHEMA_VERSION}` },
      autoFixable: true,
    });
  } else if (version > SCHEMA_VERSION || version < 1) {
    issues.push({
      id: 'version-unsupported:schemaVersion',
      code: 'version-unsupported',
      severity: 'error',
      path: 'schemaVersion',
      section: 'meta',
      title: `配置版本 v${version} 不受支持`,
      message: `当前运行时支持迁移范围为 v1–v${SCHEMA_VERSION}，无法安全处理 v${version} 配置。`,
      expected: `版本号在 1–${SCHEMA_VERSION} 之间`,
      actual: `schemaVersion = ${version}`,
      suggestion: '该配置可能来自更新版本的部署或已严重过期。已加载安全默认值；点击修复可重置为 v3 默认配置，再按业务需要修改。',
      fix: { kind: 'reset-defaults', label: '重置为 v3 安全默认配置' },
      autoFixable: true,
    });
    return { report: finalizeReport(issues, [], version, null, []), resolved: fallbackResolved, effectiveRaw: SAFE_DEFAULT_CONFIG, migratedFrom: null, migrationSteps: [] };
  } else if (version < SCHEMA_VERSION) {
    try {
      const migrated = migrateConfig(raw);
      effectiveRaw = migrated.value;
      migratedFrom = migrated.from;
      migrationSteps.push(...migrated.steps);
      issues.push({
        id: 'version-stale:schemaVersion',
        code: 'version-stale',
        severity: 'warning',
        path: 'schemaVersion',
        section: 'meta',
        title: `配置版本 v${version} 已过期`,
        message: `配置基于旧 schema v${version}，当前为 v${SCHEMA_VERSION}；已自动执行迁移并按新 schema 校验。`,
        expected: `schemaVersion = ${SCHEMA_VERSION}`,
        actual: `schemaVersion = ${version}`,
        suggestion: '迁移保留了全部业务值与未知字段。点击“应用版本迁移”可把迁移后的 v3 配置写回编辑器，消除过期告警。',
        fix: { kind: 'migrate', label: `应用迁移并升级到 v${SCHEMA_VERSION}` },
        autoFixable: true,
      });
      for (const step of migrated.steps) {
        issues.push({
          id: `migration-applied:${step.slice(0, 24)}`,
          code: 'migration-applied',
          severity: 'info',
          path: 'schemaVersion',
          section: 'meta',
          title: '已执行自动迁移',
          message: step,
          suggestion: '迁移为幂等操作；迁移结果可通过配置中心查看与保存。',
          autoFixable: false,
        });
      }
    } catch (error) {
      const badVersion = error instanceof UnsupportedVersionError ? error.version : version;
      issues.push({
        id: 'version-unsupported:schemaVersion',
        code: 'version-unsupported',
        severity: 'error',
        path: 'schemaVersion',
        section: 'meta',
        title: `配置版本 v${badVersion} 无法迁移`,
        message: '迁移链无法处理该版本，已回退到安全默认值。',
        suggestion: '重置为 v3 默认配置后重新填写，或联系配置提供方更新。',
        fix: { kind: 'reset-defaults', label: '重置为 v3 安全默认配置' },
        autoFixable: true,
      });
      return { report: finalizeReport(issues, [], version, null, []), resolved: fallbackResolved, effectiveRaw: SAFE_DEFAULT_CONFIG, migratedFrom: null, migrationSteps: [] };
    }
  }

  const effectiveObject = effectiveRaw as Record<string, unknown>;
  const resolved = structuredClone(SAFE_DEFAULT_CONFIG) as AppConfig;
  const markDefaulted = (section: SectionId) => {
    // Health is finalized from issues afterwards; placeholder kept for clarity.
    void section;
  };
  for (const spec of FIELD_SPECS) {
    validateField(spec, effectiveObject, issues, resolved, markDefaulted);
  }

  const unknownFields: UnknownField[] = [];
  scanUnknownFields(effectiveObject, '', issues, unknownFields);

  const report = finalizeReport(issues, unknownFields, version, migratedFrom, migrationSteps);
  return { report, resolved, effectiveRaw, migratedFrom, migrationSteps };
}
