import type { MultiTabBar } from './tab-bar.js';
import './tab-bar.js';

const tabbar = document.getElementById('tabbar') as MultiTabBar;
const logEl = document.getElementById('log') as HTMLDivElement;

function log(msg: string): void {
  const time = new Date().toLocaleTimeString();
  logEl.textContent = `[${time}] ${msg}\n` + logEl.textContent;
}

let seq = 0;
const samples = [
  '仪表盘',
  '用户管理',
  '订单列表',
  '一份标题特别特别长的产品需求文档-v12-终版-再也不改.docx',
  '数据报表 2026',
  '设置',
  '消息中心',
  '审核队列',
  '实时监控大屏（华东区）',
  '日志检索',
];

tabbar.tabs = [
  { id: 't-home', title: '首页', pinned: true },
  { id: 't-monitor', title: '监控', pinned: true },
  { id: 't-1', title: '仪表盘' },
  { id: 't-2', title: '一份标题特别特别长的产品需求文档-v12-终版-再也不改.docx', dirty: true },
  { id: 't-3', title: '订单列表' },
  { id: 't-4', title: '用户管理' },
  { id: 't-5', title: '数据报表 2026' },
  { id: 't-6', title: '消息中心', dirty: true },
  { id: 't-7', title: '审核队列' },
  { id: 't-8', title: '日志检索' },
];
tabbar.activeId = 't-1';

tabbar.addEventListener('tab-activate', (e) => log(`激活: ${(e as CustomEvent).detail.id}`));
tabbar.addEventListener('tab-close', (e) => log(`关闭: ${(e as CustomEvent).detail.id}`));
tabbar.addEventListener('tab-reorder', (e) => {
  const d = (e as CustomEvent).detail;
  log(`重排: ${d.id} ${d.fromIndex} → ${d.toIndex}`);
});
tabbar.addEventListener('tab-reorder-undo', () => log('撤销重排'));
tabbar.addEventListener('tab-pin', (e) => {
  const d = (e as CustomEvent).detail;
  log(`${d.pinned ? '固定' : '取消固定'}: ${d.id}`);
});
tabbar.addEventListener('tabs-batch-close', (e) => {
  const d = (e as CustomEvent).detail;
  log(`批量关闭(${d.kind}): ${d.closingIds.join(', ')}`);
});

function on(id: string, fn: () => void): void {
  document.getElementById(id)?.addEventListener('click', fn);
}

on('add', () => {
  seq += 1;
  tabbar.addTab({ id: `t-new-${seq}`, title: `${samples[seq % samples.length]} ${seq}` });
});
on('addLong', () => {
  seq += 1;
  tabbar.addTab({
    id: `t-long-${seq}`,
    title: `超长标题测试-${seq}-这是一段用来验证省略号与 tooltip 的非常非常非常长的标签标题文字`,
  });
});
on('toggleDirty', () => {
  const id = tabbar.activeId;
  if (!id) return;
  const tab = tabbar.tabs.find((t) => t.id === id);
  tabbar.updateTab(id, { dirty: !tab?.dirty });
});
on('togglePin', () => {
  const id = tabbar.activeId;
  if (id) tabbar.togglePin(id);
});
on('closeOthers', () => {
  if (tabbar.activeId) void tabbar.closeOthers(tabbar.activeId);
});
on('closeRight', () => {
  if (tabbar.activeId) void tabbar.closeToRight(tabbar.activeId);
});
on('closeUnpinned', () => void tabbar.closeUnpinned());
on('closeAll', () => void tabbar.closeAll());
on('undo', () => {
  if (!tabbar.undoReorder()) log('没有可撤销的重排');
});
