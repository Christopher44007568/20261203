# Smart Image Viewer

Vue 3 + TypeScript 图片加载与查看组件。

## 功能

- **尺寸占位**：根据候选资源的固有宽高比预留空间，加载前后布局不跳动（无 CLS）。
- **候选资源选择**：按「布局宽度 × DPR」与当前网络档位，从候选集中挑选最小可用资源。
- **不重复加载**：已加载资源只要清晰度仍满足条件，切换网络或视口后保留原资源；组件重挂载时命中内存缓存直接复用。
- **失败重试**：指数退避自动重试（默认 3 次），耗尽后展示手动重试入口。
- **延迟解码**：离屏 `Image` 加载 + `decode()` 解码完成后才挂载可见 `<img>`，配合 IntersectionObserver 懒加载。
- **键盘打开大图**：`Tab` 聚焦后 `Enter` / `Space` 打开 Lightbox，`Esc` 关闭并归还焦点。
- **本地演示**：图片为本地生成的多尺寸 SVG；网络状态（延迟 / 失败率）由本地模拟器切换。

## 命令

```bash
npm install          # 安装依赖
npm run gen:images   # 重新生成 public/images 下的演示图片
npm run dev          # 开发预览
npm test             # 单元测试（候选选择 / 缓存 / 重试）
npm run build        # 类型检查 + 生产构建
```

## 结构

- `src/components/SmartImage.vue` — 图片加载组件（占位 / 选择 / 重试 / 解码 / 键盘）
- `src/components/ImageLightbox.vue` — 大图查看（Esc 关闭、焦点归还、滚动锁定）
- `src/core/selectCandidate.ts` — 候选选择与「已满足即保留」决策（纯函数）
- `src/core/imageCache.ts` — 已加载资源缓存
- `src/core/retry.ts` — 指数退避重试
- `src/core/loadImage.ts` — 离屏加载 + 延迟解码
- `src/core/network.ts` — 本地网络状态模拟器
