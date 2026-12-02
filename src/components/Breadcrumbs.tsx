import { useEffect, useRef, useState } from "react";
import type { FolderNode, FolderTree } from "../types";

interface BreadcrumbsProps {
  tree: FolderTree;
  /** 从根到当前文件夹的 id 路径 */
  path: string[];
  /** 路径中最多直接展示的级数，超出部分折叠进 "…" 菜单 */
  maxVisible?: number;
  /** 跳转到路径中的某一级（含折叠菜单中的任意祖先） */
  onNavigateTo: (index: number) => void;
  /** 在某一级的兄弟节点间切换 */
  onSwitchSibling: (index: number, siblingId: string) => void;
}

interface MenuState {
  /** "collapse" 表示折叠菜单，否则为路径下标（同级切换菜单） */
  key: "collapse" | number;
  anchorRect: DOMRect;
}

export function Breadcrumbs({
  tree,
  path,
  maxVisible = 4,
  onNavigateTo,
  onSwitchSibling,
}: BreadcrumbsProps) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const barRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const nodes = path.map((id) => tree[id]);
  const collapsed = nodes.length > maxVisible;
  // 折叠时：保留根 + 末尾 (maxVisible - 2) 级，中间进入 "…" 菜单
  const tailCount = collapsed ? maxVisible - 2 : 0;
  const hidden = collapsed ? nodes.slice(1, nodes.length - tailCount) : [];
  const visible = collapsed
    ? [nodes[0], ...nodes.slice(nodes.length - tailCount)]
    : nodes;

  const openMenu = (key: MenuState["key"], el: HTMLElement) => {
    setMenu((m) =>
      m && m.key === key ? null : { key, anchorRect: el.getBoundingClientRect() },
    );
  };

  const siblingsOf = (index: number): FolderNode[] => {
    const parentId = nodes[index].parentId;
    const list = parentId ? tree[parentId].children : [nodes[index].id];
    return list.map((id) => tree[id]);
  };

  const indexOfVisible = (node: FolderNode) =>
    nodes.findIndex((n) => n.id === node.id);

  const menuItems: { label: string; active: boolean; onSelect: () => void }[] =
    menu === null
      ? []
      : menu.key === "collapse"
        ? hidden.map((n) => ({
            label: n.name,
            active: false,
            onSelect: () => onNavigateTo(indexOfVisible(n)),
          }))
        : siblingsOf(menu.key).map((s) => ({
            label: s.name,
            active: s.id === nodes[menu.key as number].id,
            onSelect: () => onSwitchSibling(menu.key as number, s.id),
          }));

  return (
    <nav className="breadcrumbs" ref={barRef} aria-label="面包屑导航">
      <ol className="crumb-list">
        {visible.map((n, i) => {
          const realIndex = indexOfVisible(n);
          const isLast = realIndex === nodes.length - 1;
          return (
            <li className="crumb" key={n.id}>
              {i > 0 && <span className="sep">/</span>}
              {collapsed && i === 1 && (
                <>
                  <button
                    className="crumb-btn ellipsis"
                    title={`展开 ${hidden.length} 个被折叠的层级`}
                    aria-haspopup="menu"
                    aria-expanded={menu?.key === "collapse"}
                    onClick={(e) => openMenu("collapse", e.currentTarget)}
                  >
                    …
                  </button>
                  <span className="sep">/</span>
                </>
              )}
              <button
                className={`crumb-btn${isLast ? " current" : ""}`}
                onClick={() => onNavigateTo(realIndex)}
                aria-current={isLast ? "page" : undefined}
                title={`${n.name}（id: ${n.id}）`}
              >
                {n.name}
              </button>
              <button
                className="crumb-caret"
                title="切换同级目录"
                aria-haspopup="menu"
                aria-expanded={menu?.key === realIndex}
                onClick={(e) => openMenu(realIndex, e.currentTarget)}
              >
                ▾
              </button>
            </li>
          );
        })}
      </ol>
      {menu && (
        <ul
          className="crumb-menu"
          role="menu"
          style={{
            top: menu.anchorRect.bottom + 4,
            left: menu.anchorRect.left,
          }}
        >
          {menuItems.map((item, i) => (
            <li key={i}>
              <button
                role="menuitem"
                className={`menu-item${item.active ? " active" : ""}`}
                onClick={() => {
                  setMenu(null);
                  item.onSelect();
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
