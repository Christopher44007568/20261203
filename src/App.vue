<script setup lang="ts">
import { onUnmounted, ref } from 'vue';
import KeyScenarioCard from './components/KeyScenarioCard.vue';
import RuleInspectorPanel from './components/RuleInspectorPanel.vue';
import SelectedTagsPanel from './components/SelectedTagsPanel.vue';
import TagTree from './components/TagTree.vue';
import { KEY_SCENARIO } from './data/tagTree';
import { useTagSelector } from './composables/useTagSelector';

const selector = useTagSelector();
const toastMessage = ref('');
let toastTimer: ReturnType<typeof setTimeout> | undefined;

function showToast(message: string): void {
  toastMessage.value = message;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMessage.value = '';
  }, 4200);
}

onUnmounted(() => {
  if (toastTimer) clearTimeout(toastTimer);
});

function snapshotChecked(): string {
  return JSON.stringify([...selector.state.checked].sort());
}

function runKeyScenario(): void {
  selector.actions.reset();
  selector.actions.expandAll();
  selector.actions.toggleNode(KEY_SCENARIO.rootId);
  selector.actions.toggleNode(KEY_SCENARIO.childId);
  selector.actions.togglePolicy(KEY_SCENARIO.childId, 'exception');

  selector.actions.setExpanded(KEY_SCENARIO.rootId, false);
  selector.actions.setExpanded(KEY_SCENARIO.rootId, true);

  const rootStatus = selector.actions.statusOf(KEY_SCENARIO.rootId);
  showToast(
    `验收场景已复现：「前端技术」半选 ${rootStatus.selectedCount}/${rootStatus.countableCount}，折叠展开后选择集保持不变`,
  );
}

function runCollapseTest(): void {
  const before = snapshotChecked();
  selector.actions.setExpanded(KEY_SCENARIO.rootId, false);
  selector.actions.setExpanded(KEY_SCENARIO.rootId, true);
  const after = snapshotChecked();

  if (before === after) {
    showToast('折叠再展开校验通过：checked 集合快照完全一致');
  } else {
    showToast('检测到折叠/展开影响选择状态，请检查状态模型');
  }
}

function handleExpandAll(): void {
  selector.actions.expandAll();
  showToast('已展开全部标签');
}

function handleCollapseAll(): void {
  selector.actions.collapseAll();
  showToast('已折叠全部标签；实际选择状态保留');
}

function handleSelectAll(): void {
  selector.actions.selectAll();
  showToast('已执行全选：禁止项跳过，例外分支保持当前决策');
}

function handleClearSelection(): void {
  selector.actions.clearSelection();
  showToast('已清空选择；规则与折叠状态保留');
}

function handleReset(): void {
  selector.actions.reset();
  showToast('已重置为初始标签、规则和展开状态');
}
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <div>
        <p class="app-header__eyebrow">Vue 3 · TypeScript · Cascading Tags</p>
        <h1>嵌套标签选择器</h1>
        <p class="app-header__description">
          支持任意层级标签多选、父子级联继承、父级半选识别、禁止选择与例外覆盖。
          选择集合与折叠集合独立存储，父级全选后取消单个子项会立即显示半选，重新折叠展开也不会改变实际状态。
        </p>
      </div>
      <div class="header-meta" aria-label="技术栈">
        <span class="meta-pill">Vue 3 Composition API</span>
        <span class="meta-pill">TypeScript strict</span>
        <span class="meta-pill">Derived indeterminate</span>
      </div>
    </header>

    <main class="layout-grid">
      <div class="tree-column">
        <KeyScenarioCard
          :selector="selector"
          @replay="runKeyScenario"
          @collapse-test="runCollapseTest"
        />

        <section class="tree-card" aria-labelledby="tree-title">
          <header class="tree-card__heading">
            <div>
              <h2 id="tree-title">嵌套标签树</h2>
              <p>点击复选框或标签名切换；父级操作会级联到可选子树</p>
            </div>
            <span class="meta-pill">{{ selector.totalTags }} 个节点</span>
          </header>

          <div class="tree-toolbar">
            <button type="button" class="button button--secondary" @click="handleExpandAll">
              展开全部
            </button>
            <button type="button" class="button button--secondary" @click="handleCollapseAll">
              折叠全部
            </button>
            <span class="tree-toolbar__spacer"></span>
            <button type="button" class="button button--primary" @click="handleSelectAll">
              全选可选
            </button>
            <button type="button" class="button button--ghost" @click="handleClearSelection">
              清空
            </button>
            <button type="button" class="button button--secondary" @click="handleReset">
              重置
            </button>
          </div>

          <TagTree :selector="selector" />
        </section>

        <footer class="app-footer">
          <p>
            状态模型：<code>checked</code> 保存已执行的选择集合；<code>NodeStatus</code> 根据整棵子树实时派生出
            <code>checked / partial / empty</code>。<code>expanded</code> 只控制 DOM 可见性，<code>policies</code> 保存
            <code>forbidden</code> 与 <code>exception</code> 规则。
          </p>
          <p>
            交互约定：勾选父级会选择所有非禁止节点；取消某个子项后父级自动变为横线半选。
            标记“例外”的分支不会被祖先批量操作覆盖；“禁止”为硬约束，其复选框不可操作。
          </p>
        </footer>
      </div>

      <aside class="side-column" aria-label="选择结果与规则状态">
        <SelectedTagsPanel :selector="selector" />
        <RuleInspectorPanel :selector="selector" />
      </aside>
    </main>

    <div v-if="toastMessage" class="toast" role="status" aria-live="polite">
      <span class="toast__dot" aria-hidden="true">✓</span>
      <span>{{ toastMessage }}</span>
    </div>
  </div>
</template>
