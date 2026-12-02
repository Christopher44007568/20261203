import '../index';
import type { ErrorInspectorElement, MergeRule } from '../index';
import './demo.css';

const DRAFT_KEY = 'demo:business-draft';

const inspector = document.querySelector('error-inspector') as ErrorInspectorElement | null;

// 自定义合并规则示例：同一份接口报错文案归并为一组，即使行列号不同
if (inspector) {
  const apiRule: MergeRule = {
    id: 'api-timeout',
    name: '接口超时归并',
    test: (record) => record.message.includes('接口超时'),
    fingerprint: (record) => `api-timeout|${record.type}`
  };
  inspector.setMergeRules([apiRule]);
}

document.getElementById('trigger-script')?.addEventListener('click', () => {
  throw new Error('保存草稿失败：字段校验未通过');
});

document.getElementById('trigger-script-same')?.addEventListener('click', () => {
  // 同一处错误重复发生，应合并为一组并累计次数
  throw new Error('保存草稿失败：字段校验未通过');
});

document.getElementById('trigger-promise')?.addEventListener('click', () => {
  void Promise.reject(new Error('后台同步任务失败'));
});

document.getElementById('trigger-resource')?.addEventListener('click', () => {
  const image = new Image();
  image.src = `/not-exist/${Date.now()}.png`;
  document.body.appendChild(image);
});

document.getElementById('trigger-manual')?.addEventListener('click', () => {
  inspector?.report('script', '接口超时：/api/draft/save（手动上报）', {
    filename: '/src/demo/main.ts'
  });
});

// 业务草稿：写入独立的 localStorage 键，错误清理只操作 error-inspector: 前缀
const titleInput = document.getElementById('draft-title') as HTMLInputElement | null;
const bodyInput = document.getElementById('draft-body') as HTMLTextAreaElement | null;
const status = document.getElementById('draft-status');

function loadDraft(): void {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      const draft = JSON.parse(raw) as { title?: string; body?: string };
      if (titleInput) titleInput.value = draft.title ?? '';
      if (bodyInput) bodyInput.value = draft.body ?? '';
    }
  } catch {
    // 草稿损坏时静默忽略
  }
}

function saveDraft(): void {
  const draft = {
    title: titleInput?.value ?? '',
    body: bodyInput?.value ?? '',
    savedAt: Date.now()
  };
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  if (status) status.textContent = `草稿已自动保存于 ${new Date(draft.savedAt).toLocaleTimeString()}`;
}

loadDraft();
titleInput?.addEventListener('input', saveDraft);
bodyInput?.addEventListener('input', saveDraft);
