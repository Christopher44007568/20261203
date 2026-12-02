# Clipboard Bridge

基于 Lit + TypeScript 的安全剪贴板适配器与交互演示。它把 `text/plain`、`text/html`、表格和图片引用转换为适合目标编辑器的结构，并在 Clipboard API 权限不可用时继续支持浏览器原生粘贴事件。

## 运行

```bash
npm install
npm run dev
```

构建与测试：

```bash
npm run build
npm test
```

## 粘贴规则

| 内容 | 富文本区 | 代码区 |
| --- | --- | --- |
| 纯文本 | 转义后生成段落 | 保留缩进与换行 |
| HTML | 白名单语义标签 | 转为 Markdown / 纯文本 |
| 表格 | 安全 `<table>` | Markdown 表格 |
| 图片引用 | 安全 `<figure><img>` | `![alt](src)` |
| 隐藏脚本/节点 | 删除 | 不进入转换结果 |

富文本白名单只保留 `p`、标题、列表、链接、代码、表格、图片等语义节点。事件属性、`script`、`style`、`iframe`、SVG、隐藏节点和危险 URL 均会在写入或插入前移除。

## 接入

```ts
import { ClipboardAdapter } from './clipboard';

const adapter = new ClipboardAdapter({
  permissionGranted: () => appPreferences.clipboardReadAllowed,
});

richEditor.addEventListener('paste', async (event) => {
  await adapter.paste(event, {
    surface: 'rich-text',
    element: richEditor,
  });
});

codeEditor.addEventListener('paste', async (event) => {
  await adapter.paste(event, {
    surface: 'code',
    element: codeEditor,
  });
});
```

关键行为：

- `paste(event, target)` 优先同步读取 `event.clipboardData`，不会先请求异步权限。
- `event.preventDefault()` 只调用一次，适配器只插入一次，避免浏览器默认粘贴造成重复内容。
- 权限被撤销或 Clipboard API 不存在时，`read()` 返回可展示的降级提示；原生 `paste` 事件仍能提供纯文本。
- `write()` 会先净化 HTML 再写入 `text/html` 与 `text/plain`；无法使用 Clipboard API 时回退到安全的纯文本复制。
- `getCapabilities()` 汇总读取、写入、图片读取及 Permissions API 状态。

## 结构

- `src/clipboard/sanitize.ts`：HTML 白名单、危险 URL 过滤与文本提取
- `src/clipboard/content.ts`：粘贴数据归一化、表格/图片引用解析
- `src/clipboard/format.ts`：富文本 DOM 与代码 Markdown 格式化
- `src/clipboard/adapter.ts`：Clipboard API、粘贴事件、插入与降级
- `src/components/clipboard-bridge.ts`：Lit 演示界面
- `src/clipboard/adapter.test.ts`：安全、格式化和降级行为测试
