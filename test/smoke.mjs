import { Window } from 'happy-dom';
import assert from 'node:assert/strict';

const window = new Window();
for (const key of [
  'document', 'customElements', 'HTMLElement', 'CustomEvent', 'KeyboardEvent',
  'PointerEvent', 'MouseEvent', 'WheelEvent', 'ResizeObserver', 'CSS',
  'requestAnimationFrame', 'cancelAnimationFrame', 'Node', 'Element', 'Event',
]) {
  if (window[key] !== undefined) globalThis[key] = window[key];
}
globalThis.window = window;

const { MultiTabBar } = await import('../dist/tab-bar.js');

const bar = new MultiTabBar();
window.document.body.appendChild(bar);

bar.tabs = [
  { id: 'p1', title: '固定A', pinned: true },
  { id: 'a', title: '普通A' },
  { id: 'b', title: '普通B', dirty: true },
  { id: 'c', title: '普通C' },
];
bar.activeId = 'a';

const shadow = bar.shadowRoot;
const tabs = () => Array.from(shadow.querySelectorAll('.tab'));
const ids = () => bar.tabs.map((t) => t.id);

// 1. 渲染：数量、固定样式、固定标签无关闭按钮
assert.equal(tabs().length, 4, '渲染 4 个标签');
assert.ok(tabs()[0].classList.contains('pinned'));
assert.equal(tabs()[0].querySelector('.close-btn'), null, '固定标签无关闭按钮');
assert.ok(tabs()[2].querySelector('.close-btn'), '普通标签有关闭按钮');

// 2. 激活事件
let activated = null;
bar.addEventListener('tab-activate', (e) => (activated = e.detail.id));
bar.activateTab('c');
assert.equal(activated, 'c');
assert.equal(bar.activeId, 'c');

// 3. 关闭固定标签需确认：取消则保留
const closePromise1 = bar.closeTab('p1');
await new Promise((r) => setTimeout(r, 0));
const confirmEl = shadow.querySelector('tab-confirm');
assert.ok(confirmEl.classList.contains('open'), '固定标签关闭弹出确认框');
confirmEl.shadowRoot.querySelector('.cancel').click();
assert.equal(await closePromise1, false, '取消后不关闭');
assert.deepEqual(ids(), ['p1', 'a', 'b', 'c']);

// 4. 确认后关闭
const closePromise2 = bar.closeTab('p1');
await new Promise((r) => setTimeout(r, 0));
confirmEl.shadowRoot.querySelector('.ok').click();
assert.equal(await closePromise2, true);
assert.deepEqual(ids(), ['a', 'b', 'c']);

// 5. 未保存标签关闭需确认
const closePromise3 = bar.closeTab('b');
await new Promise((r) => setTimeout(r, 0));
assert.ok(confirmEl.classList.contains('open'), '脏标签关闭弹出确认框');
confirmEl.shadowRoot.querySelector('.ok').click();
assert.equal(await closePromise3, true);
assert.deepEqual(ids(), ['a', 'c']);

// 6. 固定切换：普通标签固定后排到最前
bar.togglePin('c');
assert.deepEqual(ids(), ['c', 'a']);
assert.ok(bar.tabs[0].pinned);

// 7. 键盘移动 + 撤销（恢复顺序/活动标签/滚动位置）
bar.togglePin('c'); // 取消固定，恢复 ['a','c'] 顺序中 c 为普通
bar.tabs = [
  { id: 'x', title: 'X' },
  { id: 'y', title: 'Y' },
  { id: 'z', title: 'Z' },
];
bar.activeId = 'y';
const strip = shadow.querySelector('.strip');
strip.scrollLeft = 42;
const tabY = tabs()[1];
tabY.focus();
strip.dispatchEvent(
  new window.KeyboardEvent('keydown', { key: 'ArrowRight', ctrlKey: true, bubbles: true }),
);
assert.deepEqual(ids(), ['x', 'z', 'y'], 'Ctrl+→ 向右移动标签');
assert.equal(bar.canUndoReorder, true);
bar.activateTab('z');
strip.scrollLeft = 7;
assert.equal(bar.undoReorder(), true, '撤销成功');
assert.deepEqual(ids(), ['x', 'y', 'z'], '撤销恢复顺序');
assert.equal(bar.activeId, 'y', '撤销恢复活动标签');
assert.equal(strip.scrollLeft, 42, '撤销恢复滚动位置');
assert.equal(bar.canUndoReorder, false, '撤销为一次性');

// 8. 批量关闭：关闭其他（保留固定与锚点）
bar.tabs = [
  { id: 'pin', title: '固定', pinned: true },
  { id: 'k1', title: 'K1' },
  { id: 'k2', title: 'K2' },
  { id: 'k3', title: 'K3' },
];
await bar.closeOthers('k2');
assert.deepEqual(ids(), ['pin', 'k2'], '关闭其他保留固定与锚点');
assert.equal(bar.activeId, 'k2');

// 9. 批量关闭含脏标签需确认
bar.tabs = [
  { id: 'm1', title: 'M1', dirty: true },
  { id: 'm2', title: 'M2' },
];
const batchPromise = bar.closeAll();
await new Promise((r) => setTimeout(r, 0));
assert.ok(confirmEl.classList.contains('open'), '批量关闭含脏标签弹出确认框');
confirmEl.shadowRoot.querySelector('.cancel').click();
await batchPromise;
assert.equal(bar.tabs.length, 2, '取消后批量关闭不生效');

// 10. 关闭右侧
bar.tabs = [
  { id: 'r1', title: 'R1' },
  { id: 'r2', title: 'R2' },
  { id: 'r3', title: 'R3' },
];
await bar.closeToRight('r1');
assert.deepEqual(ids(), ['r1'], '关闭右侧');

console.log('smoke: all assertions passed');
