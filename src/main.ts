import './styles/global.css';
import './app-shell.js';

// 应用启动：加载两个数据区域。所有组件在模块导入时已完成自定义元素注册。
import { appStore } from './state/store.js';

appStore.bootstrap();

// 开发/自检钩子：便于浏览器冒烟脚本与人工在控制台核对状态不变量。
(globalThis as unknown as { __adapterLab?: unknown }).__adapterLab = {
  store: appStore,
};
