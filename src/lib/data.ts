import type { TaskRecord } from './types';

const OWNERS = ['林晓', '陈默', '周岚', '赵启', '孙悦'];
const PRIORITIES = ['low', 'medium', 'high'] as const;

export function createRecords(count = 120): TaskRecord[] {
  return Array.from({ length: count }, (_, index) => {
    const id = `T-${String(index + 1).padStart(4, '0')}`;
    return {
      id,
      title: `任务 ${index + 1}：${['接口联调', '需求评审', '缺陷修复', '性能优化', '文档整理'][index % 5]}`,
      owner: OWNERS[index % OWNERS.length],
      priority: PRIORITIES[index % PRIORITIES.length],
      progress: (index * 17) % 100,
      notes: `备注信息，第 ${index + 1} 行。点击展开后可编辑全部字段。`,
    };
  });
}

export function toDraft(record: TaskRecord) {
  return {
    title: record.title,
    owner: record.owner,
    priority: record.priority,
    progress: record.progress,
    notes: record.notes,
  };
}
