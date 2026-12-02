import { createApp } from 'vue';
import App from './App.vue';
import './styles.css';
import { store } from './core/store';
import { FLAG_CATALOG, DEMO_ENTRIES } from './data/catalog';

createApp(App).mount('#app');

/**
 * 本地调试/自动化验证钩子：仅暴露只读目录与 store，不发起任何网络请求。
 */
declare global {
  interface Window {
    __FLAG_PANEL__?: {
      store: typeof store;
      catalog: typeof FLAG_CATALOG;
      entries: typeof DEMO_ENTRIES;
    };
  }
}

if (typeof window !== 'undefined') {
  window.__FLAG_PANEL__ = { store, catalog: FLAG_CATALOG, entries: DEMO_ENTRIES };
}
