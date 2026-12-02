import { useCallback, useEffect, useMemo, useState } from "react";
import { buildDemoTree } from "./data";
import { Breadcrumbs } from "./components/Breadcrumbs";
import { FolderView } from "./components/FolderView";
import type { FolderState } from "./types";

const { tree, rootId } = buildDemoTree();

export default function App() {
  /** 当前路径（根到当前文件夹的 id 序列） */
  const [path, setPath] = useState<string[]>([rootId]);
  /** 历史栈，用于键盘回退（Alt+← / Backspace） */
  const [history, setHistory] = useState<string[][]>([]);
  /** 每个文件夹的滚动位置与选中项，返回时恢复 */
  const [folderStates, setFolderStates] = useState<Map<string, FolderState>>(
    () => new Map(),
  );

  const currentId = path[path.length - 1];
  const currentState = folderStates.get(currentId);
  const selectedId = currentState?.selectedId ?? null;

  const patchFolderState = useCallback(
    (folderId: string, patch: Partial<FolderState>) => {
      setFolderStates((prev) => {
        const next = new Map(prev);
        const old = next.get(folderId) ?? { selectedId: null, scrollTop: 0 };
        next.set(folderId, { ...old, ...patch });
        return next;
      });
    },
    [],
  );

  /** 统一导航入口：记录历史，跳转后由 folderStates 恢复目标文件夹状态 */
  const navigateTo = useCallback((newPath: string[]) => {
    setPath((prev) => {
      if (prev.join("/") === newPath.join("/")) return prev;
      setHistory((h) => [...h, prev]);
      return newPath;
    });
  }, []);

  const goBack = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setPath(prev);
      return h.slice(0, -1);
    });
  }, []);

  // 键盘回退：Alt+← 或 Backspace（列表聚焦时）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isBack =
        (e.altKey && e.key === "ArrowLeft") ||
        (e.key === "Backspace" &&
          (e.target as HTMLElement).closest("input, textarea") === null);
      if (isBack) {
        e.preventDefault();
        goBack();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goBack]);

  const enterFolder = useCallback(
    (id: string) => {
      if (tree[id].children.length === 0) return; // 叶子不可进入
      navigateTo([...path, id]);
    },
    [path, navigateTo],
  );

  const handlers = useMemo(
    () => ({
      onNavigateTo: (index: number) => navigateTo(path.slice(0, index + 1)),
      onSwitchSibling: (index: number, siblingId: string) =>
        navigateTo([...path.slice(0, index), siblingId]),
    }),
    [path, navigateTo],
  );

  return (
    <div className="app">
      <header className="toolbar">
        <button
          className="back-btn"
          onClick={goBack}
          disabled={history.length === 0}
          title="返回上一位置（Alt+← 或 Backspace）"
        >
          ← 返回
        </button>
        <Breadcrumbs
          tree={tree}
          path={path}
          maxVisible={4}
          onNavigateTo={handlers.onNavigateTo}
          onSwitchSibling={handlers.onSwitchSibling}
        />
      </header>
      <FolderView
        key={currentId}
        tree={tree}
        folderId={currentId}
        selectedId={selectedId}
        initialScrollTop={currentState?.scrollTop ?? 0}
        onSelect={(id) => patchFolderState(currentId, { selectedId: id })}
        onEnter={enterFolder}
        onScrollChange={(top) => patchFolderState(currentId, { scrollTop: top })}
      />
      <footer className="hint">
        双击 / Enter 进入 · ↑↓ 移动选择 · Alt+← / Backspace 回退 · ▾ 切换同级 ·
        … 展开折叠层级
      </footer>
    </div>
  );
}
