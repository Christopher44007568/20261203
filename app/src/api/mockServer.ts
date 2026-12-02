import type { BatchAction, PreviewEntry, RecordItem } from "../types";

/**
 * 模拟远端业务数据层。
 * 数据保存在模块级内存中，等价于“服务端数据库”：
 * 清空本地缓存（localStorage）不会影响这里的数据。
 */
const latency = (ms = 120) => new Promise((r) => setTimeout(r, ms));

let seq = 100;
const db: Map<string, RecordItem> = new Map(
  Array.from({ length: 24 }, (_, i) => {
    const id = `REC-${String(i + 1).padStart(3, "0")}`;
    const statuses: RecordItem["status"][] = ["open", "pending", "closed"];
    const priorities: RecordItem["priority"][] = ["low", "medium", "high"];
    const item: RecordItem = {
      id,
      title: `工单 ${id}：${["登录异常", "报表导出", "权限申请", "数据同步"][i % 4]}`,
      owner: ["张伟", "李娜", "王强", "赵敏"][i % 4],
      status: statuses[i % 3],
      priority: priorities[i % 3],
      updatedAt: new Date(Date.now() - i * 3600_000).toISOString(),
    };
    return [id, item];
  }),
);

export async function fetchRecords(): Promise<RecordItem[]> {
  await latency();
  return [...db.values()].sort((a, b) => a.id.localeCompare(b.id));
}

/** 按 ID 集合回查记录；返回命中的记录与缺失的 ID */
export async function fetchRecordsByIds(
  ids: string[],
): Promise<{ found: RecordItem[]; missing: string[] }> {
  await latency();
  const found: RecordItem[] = [];
  const missing: string[] = [];
  for (const id of ids) {
    const rec = db.get(id);
    if (rec) found.push(rec);
    else missing.push(id);
  }
  return { found, missing };
}

/** 预演：只计算 diff，不写入 */
export async function dryRunAction(
  action: BatchAction,
  ids: string[],
): Promise<PreviewEntry[]> {
  await latency();
  const entries: PreviewEntry[] = [];
  for (const id of ids) {
    const rec = db.get(id);
    if (!rec) {
      entries.push({
        recordId: id,
        recordTitle: "(已删除)",
        actionLabel: action.label,
        before: "-",
        after: "-",
        ok: false,
        message: "记录不存在",
      });
      continue;
    }
    const before = `${rec.status} / ${rec.priority}`;
    const afterRec = applyToRecord(rec, action);
    entries.push({
      recordId: id,
      recordTitle: rec.title,
      actionLabel: action.label,
      before,
      after: `${afterRec.status} / ${afterRec.priority}`,
      ok: true,
    });
  }
  return entries;
}

/** 提交：真正写入业务数据 */
export async function commitAction(
  action: BatchAction,
  ids: string[],
): Promise<{ applied: string[]; missing: string[] }> {
  await latency(200);
  const applied: string[] = [];
  const missing: string[] = [];
  for (const id of ids) {
    const rec = db.get(id);
    if (!rec) {
      missing.push(id);
      continue;
    }
    db.set(id, { ...applyToRecord(rec, action), updatedAt: new Date().toISOString() });
    applied.push(id);
  }
  return { applied, missing };
}

/** 模拟“他人在别处删除了记录”，用于演示失效清单 */
export async function deleteRecordOnServer(id: string): Promise<boolean> {
  await latency(80);
  return db.delete(id);
}

export async function createRecordOnServer(title: string): Promise<RecordItem> {
  await latency(80);
  const id = `REC-${seq++}`;
  const rec: RecordItem = {
    id,
    title: title || `工单 ${id}`,
    owner: "系统",
    status: "open",
    priority: "medium",
    updatedAt: new Date().toISOString(),
  };
  db.set(id, rec);
  return rec;
}

function applyToRecord(rec: RecordItem, action: BatchAction): RecordItem {
  switch (action.type) {
    case "close":
      return { ...rec, status: "closed" };
    case "reopen":
      return { ...rec, status: "open" };
    case "setPriority":
      return { ...rec, priority: action.payload?.priority ?? rec.priority };
  }
}
