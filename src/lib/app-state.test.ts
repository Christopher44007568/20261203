import { beforeEach, describe, expect, it } from 'vitest';
import { appState } from './app-state.svelte';
import { getActiveRunId, STORAGE_KEYS } from './storage';

describe('AppState 会话生命周期与隔离', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('开始采集生成独立会话，停止后清空活动标记且记录保留', () => {
    appState.startRecording('会话一');
    const firstId = appState.activeRunId;
    expect(firstId).toBeTruthy();
    expect(getActiveRunId()).toBe(firstId);

    appState.demoPushLongTask(260, '/home');
    appState.demoPushInteraction(320, '/home');
    appState.stopRecording();

    expect(appState.activeRunId).toBeNull();
    expect(getActiveRunId()).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEYS.liveBuffer)).toBeNull();

    const saved = appState.runs.find((run) => run.id === firstId);
    expect(saved?.status).toBe('stopped');
    expect(saved?.pages[0].metrics.longTask.status).toBe('exceeded');
    expect(saved?.pages[0].metrics.inp.status).toBe('exceeded');
  });

  it('切换记录时视图严格读取所选 id，不混入活动会话数据', () => {
    appState.startRecording('会话 A');
    const idA = appState.activeRunId!;
    appState.demoPushLongTask(100, '/page-a');
    appState.stopRecording();

    appState.startRecording('会话 B');
    const idB = appState.activeRunId!;
    appState.demoPushLayoutShift(0.3, '/page-b');

    appState.selectRun(idA);
    expect(appState.selectedRun?.id).toBe(idA);
    expect(appState.selectedRun?.pages.map((p) => p.page)).toEqual(['/page-a']);
    expect(appState.selectedRun?.pages.some((p) => p.page === '/page-b')).toBe(false);

    appState.selectRun(idB);
    expect(appState.selectedRun?.pages.map((p) => p.page)).toEqual(['/page-b']);
    appState.stopRecording();
  });

  it('缺少采集与采集失败分别呈现，失败进入独立 failures 列表', () => {
    appState.startRecording('失败分区');
    const id = appState.activeRunId!;
    appState.demoInjectFailure('longTask');
    appState.stopRecording();

    const run = appState.runs.find((item) => item.id === id)!;
    expect(run.failures).toHaveLength(1);
    const page = run.pages.find((p) => p.page === '/demo');
    expect(page?.metrics.longTask.status).toBe('failed');
    expect(page?.metrics.cls.status).toBe('missing');
    expect(page?.metrics.inp.status).toBe('missing');
  });

  it('保存基线后可与其他记录对比，删除记录不影响基线数据', () => {
    appState.startRecording('基线来源');
    appState.demoPushInteraction(100, '/home');
    appState.stopRecording();
    const sourceId = appState.runs[0].id;
    appState.saveAsBaseline(sourceId, '基线 1');
    expect(appState.baselines).toHaveLength(1);

    appState.removeRun(sourceId);
    expect(appState.baselines).toHaveLength(1);
    expect(appState.runs).toHaveLength(0);
  });
});
