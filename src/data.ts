import type { FolderNode, FolderTree } from "./types";

let counter = 0;
const nid = () => `n${++counter}`;

function node(
  tree: FolderTree,
  name: string,
  parentId: string | null,
): FolderNode {
  const n: FolderNode = { id: nid(), name, parentId, children: [] };
  tree[n.id] = n;
  if (parentId) tree[parentId].children.push(n.id);
  return n;
}

/** 构造一棵演示树：包含重名节点（多个 "src"/"docs"/"组件"）与深层路径 */
export function buildDemoTree(): { tree: FolderTree; rootId: string } {
  const tree: FolderTree = {};
  const root = node(tree, "根目录", null);

  const projects = node(tree, "项目", root.id);
  const app = node(tree, "web-app", projects.id);
  node(tree, "cli-tool", projects.id);
  node(tree, "docs", projects.id);

  const src = node(tree, "src", app.id);
  node(tree, "docs", app.id);
  node(tree, "tests", app.id);

  const components = node(tree, "components", src.id);
  node(tree, "hooks", src.id);
  node(tree, "utils", src.id);
  node(tree, "src", src.id); // 重名：嵌套的 src

  const common = node(tree, "common", components.id);
  const feature = node(tree, "feature", components.id);
  node(tree, "common", feature.id); // 重名 common

  const button = node(tree, "Button", common.id);
  node(tree, "Input", common.id);
  node(tree, "Modal", common.id);

  // 深层路径，用于演示中间级折叠
  let cur = node(tree, "variants", button.id);
  const deep = [
    "primary",
    "sizes",
    "large",
    "states",
    "hover",
    "themes",
    "dark",
    "high-contrast",
    "tokens",
    "final",
  ];
  for (const name of deep) {
    cur = node(tree, name, cur.id);
    // 每层再放几个兄弟，方便演示同级切换
    node(tree, `${name}-alt-a`, cur.parentId);
    node(tree, `${name}-alt-b`, cur.parentId);
  }
  node(tree, "readme.md", cur.id);
  node(tree, "tokens.json", cur.id);

  // 给若干文件夹填充较多条目，便于演示滚动位置恢复
  const many = node(tree, "归档", root.id);
  for (let i = 1; i <= 60; i++) {
    node(tree, `归档文件-${String(i).padStart(2, "0")}`, many.id);
  }

  return { tree, rootId: root.id };
}
