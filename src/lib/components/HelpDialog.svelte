<script lang="ts">
  interface Props {
    open: boolean;
    onClose: () => void;
  }

  let { open, onClose }: Props = $props();

  const shortcuts: Array<{ keys: string; action: string }> = [
    { keys: '↑ / ↓', action: '移动键盘光标（虚拟列表内逐行）' },
    { keys: 'Shift + ↑ / ↓', action: '从锚点连续追加选择（保留已有选择）' },
    { keys: 'Home / End', action: '跳到当前筛选结果的首行 / 末行' },
    { keys: '空格', action: '勾选 / 取消勾选当前光标项目' },
    { keys: 'Ctrl / ⌘ + A', action: '选中当前筛选出的全部可见项目' },
    { keys: 'Enter', action: '转移所选项目；无选择时转移光标项目' },
    { keys: '→（左栏）/ ←（右栏）', action: '按方向直接转移到另一栏' },
    { keys: 'Ctrl / ⌘ + Z', action: '撤销最近一次批量转移' },
    { keys: 'Esc', action: '清空搜索词；再次按下清空选择' },
    { keys: '?', action: '打开 / 关闭本帮助' },
  ];
</script>

{#if open}
  <div class="help-backdrop" onclick={onClose} role="presentation"></div>
  <div class="help-dialog" role="dialog" aria-modal="true" aria-label="键盘快捷键与行为说明">
    <header class="help-head">
      <h2>操作说明与一致性保证</h2>
      <button type="button" class="help-close" aria-label="关闭帮助" onclick={onClose}>×</button>
    </header>
    <div class="help-body">
      <section>
        <h3>键盘与拖放一致</h3>
        <p>
          按钮、键盘 Enter/方向键、鼠标拖放都调用同一个事务内核
          <code>store.transfer(ids, from)</code>。拖起已选项时携带整组选择，拖起未选项时只携带该项目，
          与键盘 Enter 的解析规则完全相同。
        </p>
      </section>
      <section>
        <h3>搜索不丢选择</h3>
        <p>
          选择集合按项目 id 独立保存，与搜索词、分组折叠、虚拟窗口解耦。被搜索隐藏或被折叠分组收起的
          已选项目仍然保留；转移时按权威选择集合整批处理。
        </p>
      </section>
      <section>
        <h3>批量失败原子性</h3>
        <p>
          每批转移先去重、校验全部 id 与所在栏，再一次性提交；本地写入/校验失败时自动回滚到批次前快照，
          不会出现重复 id 或左右各占一半的半完成状态。可在顶部「可靠性实验」中注入故障验证。
        </p>
      </section>
      <section>
        <h3>快捷键</h3>
        <ul class="shortcut-list">
          {#each shortcuts as item (item.keys)}
            <li>
              <kbd>{item.keys}</kbd>
              <span>{item.action}</span>
            </li>
          {/each}
        </ul>
      </section>
    </div>
  </div>
{/if}

<style>
  .help-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.45);
    z-index: 50;
    animation: fade-in 0.15s ease;
  }

  .help-dialog {
    position: fixed;
    z-index: 51;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: min(640px, calc(100vw - 40px));
    max-height: min(82vh, 720px);
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    box-shadow: 0 24px 64px rgba(15, 23, 42, 0.3);
    overflow: hidden;
    animation: dialog-in 0.18s ease;
  }

  @keyframes fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes dialog-in {
    from { opacity: 0; transform: translate(-50%, -48%) scale(0.98); }
    to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  }

  .help-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid var(--border-soft);
  }

  .help-head h2 {
    margin: 0;
    font-size: 16px;
    color: var(--text-primary);
  }

  .help-close {
    width: 30px;
    height: 30px;
    border: none;
    border-radius: 8px;
    background: var(--border-soft);
    color: var(--text-secondary);
    font-size: 18px;
    cursor: pointer;
  }

  .help-close:hover {
    background: var(--border);
  }

  .help-body {
    padding: 8px 20px 20px;
    overflow-y: auto;
  }

  .help-body section {
    margin-top: 14px;
  }

  .help-body h3 {
    margin: 0 0 6px;
    font-size: 13.5px;
    color: var(--text-primary);
  }

  .help-body p {
    margin: 0;
    font-size: 13px;
    line-height: 1.7;
    color: var(--text-secondary);
  }

  .help-body code {
    font-family: var(--mono);
    font-size: 12px;
    background: var(--border-soft);
    padding: 1px 6px;
    border-radius: 5px;
    color: var(--brand-strong);
  }

  .shortcut-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: 1fr;
    gap: 6px;
  }

  .shortcut-list li {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 12.5px;
    color: var(--text-secondary);
  }

  kbd {
    flex: none;
    min-width: 132px;
    text-align: center;
    font-family: var(--mono);
    font-size: 11.5px;
    padding: 4px 8px;
    border-radius: 7px;
    border: 1px solid var(--border);
    border-bottom-width: 2px;
    background: var(--input-bg);
    color: var(--text-primary);
  }
</style>
