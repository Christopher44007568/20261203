export { ErrorCollector } from './core/collector';
export { ErrorStore } from './core/store';
export { defaultFingerprint, resolveFingerprint } from './core/fingerprint';
export {
  defineErrorInspector,
  DRAWER_TAG,
  LAUNCHER_TAG,
  INSPECTOR_TAG,
  ErrorInspectorElement,
  ErrorDrawerElement,
  ErrorLauncherElement
} from './components/error-inspector';
export { formatTime, formatRelative, TYPE_LABELS } from './components/format';
export { DEFAULT_FILTERS } from './core/types';
export type {
  ErrorType,
  ErrorRecord,
  ErrorGroup,
  ErrorFilters,
  MergeRule,
  InspectorOptions,
  StoreEventType
} from './core/types';

import { defineErrorInspector } from './components/error-inspector';

// 引入即自动注册自定义元素，业务侧可直接使用 <error-inspector>
defineErrorInspector();
