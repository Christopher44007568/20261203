import { useEffect, useLayoutEffect, useRef } from "react";
import type { FolderTree } from "../types";

interface FolderViewProps {
  tree: FolderTree;
  folderId: string;
  selectedId: string | null;
  initialScrollTop: number;
  onSelect: (id: string | null) => void;
  onEnter: (id: string) => void;
  onScrollChange: (scrollTop: number) => void;
}

export function FolderView({
  tree,
  folderId,
  selectedId,
  initialScrollTop,
  onSelect,
  onEnter,
  onScrollChange,
}: FolderViewProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const folder = tree[folderId];

  // 进入（返回）文件夹时恢复上次的滚动位置
  useLayoutEffect(() => {
    if (listRef.current) listRef.current.scrollTop = initialScrollTop;
  }, [folderId, initialScrollTop]);

  // 确保选中项可见
  useEffect(() => {
    if (!selectedId || !listRef.current) return;
    listRef.current
      .querySelector(`[data-node-id="${selectedId}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  const children = folder.children.map((id) => tree[id]);

  const moveSelection = (delta: number) => {
    if (children.length === 0) return;
    const idx = children.findIndex((c) => c.id === selectedId);
    const next =
      idx === -1
        ? delta > 0
          ? 0
          : children.length - 1
        : Math.min(children.length - 1, Math.max(0, idx + delta));
    onSelect(children[next].id);
  };

  return (
    <div
      className="folder-view"
      ref={listRef}
      tabIndex={0}
      role="listbox"
      aria-label={`${folder.name} 的内容`}
      aria-activedescendant={selectedId ?? undefined}
      onScroll={(e) => onScrollChange(e.currentTarget.scrollTop)}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          moveSelection(1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          moveSelection(-1);
        } else if (e.key === "Enter" && selectedId) {
          e.preventDefault();
          onEnter(selectedId);
        }
      }}
    >
      {children.length === 0 && <div className="empty">（空文件夹）</div>}
      {children.map((child) => (
        <div
          key={child.id}
          id={child.id}
          data-node-id={child.id}
          role="option"
          aria-selected={child.id === selectedId}
          className={`row${child.id === selectedId ? " selected" : ""}`}
          onClick={() => onSelect(child.id)}
          onDoubleClick={() => onEnter(child.id)}
        >
          <span className="icon">{child.children.length > 0 ? "📁" : "📄"}</span>
          <span className="name">{child.name}</span>
          <span className="meta">
            {child.children.length > 0 ? `${child.children.length} 项` : ""}
          </span>
        </div>
      ))}
    </div>
  );
}
