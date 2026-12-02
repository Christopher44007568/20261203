import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App render smoke', () => {
  it('SSR 输出标题、十万计数、筛选与批量控件以及首屏行', () => {
    const html = renderToString(<App />);
    expect(html).toContain('十万条检查项虚拟化清单');
    expect(html).toContain('100,000');
    expect(html).toContain('data-testid="toolbar"');
    expect(html).toContain('data-testid="batch-select"');
    expect(html).toContain('data-testid="clear-selection"');
    expect(html).toContain('data-testid="filter-all"');
    expect(html).toContain('data-testid="filter-pending"');
    expect(html).toContain('data-testid="filter-passed"');
    expect(html).toContain('data-testid="filter-failed"');
    expect(html).toContain('data-testid="check-item"');
    expect(html).toContain('data-testid="group-header"');
    expect(html).toContain('data-testid="selected-count"');
  });
});
