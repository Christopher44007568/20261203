import { CONFIG_APP_ID, FLAG_CATALOG } from '../data/catalog';
import { SCOPE_MAP, isScopeId } from '../data/scopes';
import type {
  DecisionChoice,
  ImportPlan,
  ImportPlanItem,
  OverrideMap,
  PersistedConfig,
  ScopeId,
} from '../types';
import { createEmptyOverrides } from './engine';

export interface ExportPayload {
  app: string;
  version: 1;
  exportedAt: string;
  activeScope: ScopeId;
  overrides: OverrideMap;
}

export function buildExportPayload(config: PersistedConfig): ExportPayload {
  return {
    app: CONFIG_APP_ID,
    version: 1,
    exportedAt: new Date().toISOString(),
    activeScope: config.activeScope,
    overrides: JSON.parse(JSON.stringify(config.overrides)) as OverrideMap,
  };
}

export function serializeExport(config: PersistedConfig): string {
  return JSON.stringify(buildExportPayload(config), null, 2);
}

/** 解析并校验导入文本，失败时抛出带中文信息的错误 */
export function parseImportText(text: string): ExportPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('文件不是合法的 JSON，请选择本面板导出的配置文件。');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('配置内容为空或格式不正确。');
  }
  const payload = parsed as Partial<ExportPayload>;
  if (payload.app !== CONFIG_APP_ID || payload.version !== 1) {
    throw new Error('配置文件标识或版本不受支持，可能不是本面板导出的文件。');
  }
  if (!payload.overrides || typeof payload.overrides !== 'object') {
    throw new Error('配置中缺少 overrides 作用域数据。');
  }
  return payload as ExportPayload;
}

function itemId(scope: ScopeId, key: string): string {
  return `${scope}__${key}`;
}

/**
 * 对比当前配置与导入配置，生成逐项决策计划：
 * - conflict：同一作用域同一开关两边都有值且布尔值不同，必须逐项决定
 * - new：本地不存在的覆盖项
 * - unknown：目录中不存在的 key（仅展示，应用时忽略）
 */
export function buildImportPlan(
  current: PersistedConfig,
  payload: ExportPayload,
  catalog = FLAG_CATALOG,
  fileName = 'import.json',
): ImportPlan {
  const items: ImportPlanItem[] = [];
  const knownKeys = new Map(catalog.map((flag) => [flag.key, flag]));

  (Object.keys(SCOPE_MAP) as ScopeId[]).forEach((scope) => {
    const incomingLayer = payload.overrides?.[scope];
    if (!incomingLayer || typeof incomingLayer !== 'object') return;
    for (const [key, incomingValueRaw] of Object.entries(incomingLayer)) {
      if (typeof incomingValueRaw !== 'boolean') continue;
      const id = itemId(scope, key);
      const def = knownKeys.get(key);
      const label = def ? def.name : key;
      const scopeLabel = SCOPE_MAP[scope].label;
      const localValue = current.overrides[scope]?.[key];

      if (!def) {
        items.push({
          id,
          scope,
          key,
          kind: 'unknown',
          label,
          scopeLabel,
          incomingValue: incomingValueRaw,
        });
      } else if (typeof localValue === 'boolean' && localValue !== incomingValueRaw) {
        items.push({
          id,
          scope,
          key,
          kind: 'conflict',
          label,
          scopeLabel,
          localValue,
          incomingValue: incomingValueRaw,
          def,
        });
      } else if (typeof localValue !== 'boolean') {
        items.push({
          id,
          scope,
          key,
          kind: 'new',
          label,
          scopeLabel,
          incomingValue: incomingValueRaw,
          def,
        });
      }
      // 两边值相同的项无需决策，直接视为一致
    }
  });

  return {
    fileName,
    importedAt: typeof payload.exportedAt === 'string' ? payload.exportedAt : undefined,
    items,
    conflictCount: items.filter((item) => item.kind === 'conflict').length,
    newCount: items.filter((item) => item.kind === 'new').length,
    unknownCount: items.filter((item) => item.kind === 'unknown').length,
  };
}

/** 计划项的默认选择：冲突保留本地，新增采用导入，未知跳过 */
export function defaultChoices(plan: ImportPlan): Record<string, DecisionChoice> {
  const choices: Record<string, DecisionChoice> = {};
  for (const item of plan.items) {
    if (item.kind === 'conflict') choices[item.id] = 'keep-local';
    else if (item.kind === 'new') choices[item.id] = 'use-import';
    else choices[item.id] = 'skip';
  }
  return choices;
}

/** 按逐项决策把导入结果合并进当前覆盖表，返回新的 OverrideMap */
export function applyImportDecisions(
  current: OverrideMap,
  plan: ImportPlan,
  choices: Record<string, DecisionChoice>,
): OverrideMap {
  const next: OverrideMap = {
    global: { ...current.global },
    project: { ...current.project },
    user: { ...current.user },
  };

  for (const item of plan.items) {
    const choice = choices[item.id] ?? (item.kind === 'conflict' ? 'keep-local' : 'skip');
    if (item.kind === 'unknown') continue;
    if (choice === 'use-import') {
      next[item.scope][item.key] = item.incomingValue;
    } else if (choice === 'keep-local' && typeof item.localValue === 'boolean') {
      next[item.scope][item.key] = item.localValue;
    }
    // skip：保持现状（冲突项即保留本地）
  }
  return next;
}

export function downloadJsonFile(fileName: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 读取导入文件文本：优先使用现代 Blob.text()，旧环境回退到 FileReader */
export function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('读取导入文件失败'));
    reader.readAsText(file);
  });
}

export function timestampFileName(prefix: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(
    now.getHours(),
  )}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${prefix}-${stamp}.json`;
}

export { isScopeId };
export { createEmptyOverrides };
