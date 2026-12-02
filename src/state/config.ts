import type { FieldStrategy } from '../sync/types';

export interface FieldConfig {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly kind: 'theme' | 'choice' | 'draft';
  readonly default: unknown;
  readonly options?: readonly string[];
}

/** 三类业务字段：主题、选择项、草稿。 */
export const FIELD_CONFIGS: readonly FieldConfig[] = [
  {
    key: 'theme',
    label: '主题',
    description: '亮色 / 暗色 / 跟随系统',
    kind: 'theme',
    default: 'light',
    options: ['light', 'dark', 'auto']
  },
  {
    key: 'selection',
    label: '选择项',
    description: '单选卡片，跨标签页收敛到最后一次有效写入',
    kind: 'choice',
    default: 'option-a',
    options: ['option-a', 'option-b', 'option-c']
  },
  {
    key: 'draft',
    label: '草稿',
    description: '文本草稿，可在任意字段上切换同步 / 隔离策略',
    kind: 'draft',
    default: ''
  }
] as const;

export const FIELD_KEYS = FIELD_CONFIGS.map((config) => config.key);

export const DEFAULT_VALUES: Record<string, unknown> = Object.fromEntries(
  FIELD_CONFIGS.map((config) => [config.key, config.default])
);

export const DEFAULT_STRATEGIES: Record<string, FieldStrategy> = {
  theme: 'sync',
  selection: 'sync',
  draft: 'sync'
};
