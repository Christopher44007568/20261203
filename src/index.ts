import { SplitDivider } from './split-divider.js';
import { SplitPanel } from './split-panel.js';
import { SplitWorkspace } from './split-workspace.js';

export { SplitDivider } from './split-divider.js';
export { SplitPanel } from './split-panel.js';
export { SplitWorkspace } from './split-workspace.js';
export * from './layout.js';
export * from './storage.js';

export function registerSplitComponents(
  registry: CustomElementRegistry = customElements,
): void {
  if (!registry.get('split-panel')) {
    registry.define('split-panel', SplitPanel);
  }
  if (!registry.get('split-divider')) {
    registry.define('split-divider', SplitDivider);
  }
  if (!registry.get('split-workspace')) {
    registry.define('split-workspace', SplitWorkspace);
  }
}

registerSplitComponents();

declare global {
  interface HTMLElementTagNameMap {
    'split-workspace': SplitWorkspace;
    'split-panel': SplitPanel;
    'split-divider': SplitDivider;
  }
}
