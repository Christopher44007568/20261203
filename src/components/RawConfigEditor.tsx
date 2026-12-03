import { useState, type KeyboardEvent } from 'react';
import { configStore } from '../config/store';
import { useConfigState } from '../config/useConfig';
import { canonicalJson } from '../config/fixes';
import { parseConfigText } from '../config/validator';
import { CopyIcon, DownloadIcon, FileJsonIcon } from './icons';

export function RawConfigEditor() {
  const { editorText, editorError, raw } = useConfigState();
  const [copied, setCopied] = useState(false);

  const formatDraft = () => {
    const parsed = parseConfigText(editorText);
    if (!parsed.ok) {
      configStore.validateDraft();
      return;
    }
    configStore.setEditorText(canonicalJson(parsed.value));
  };

  const restoreCommitted = () => {
    configStore.setEditorText(canonicalJson(raw ?? {}));
  };

  const download = () => {
    const blob = new Blob([editorText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'runtime-config.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(editorText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable; the user can select text manually.
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      configStore.applyEditor();
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      const target = event.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = editorText.slice(0, start) + '  ' + editorText.slice(end);
      configStore.setEditorText(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  return (
    <div>
      <div className="section-title-row">
        <h3>原始配置编辑器</h3>
        <span className="spacer" />
        <span className="tag"><FileJsonIcon size={12} /> JSON</span>
      </div>
      <div className="editor-wrap">
        <div className="editor-toolbar">
          <span className="file-name">runtime-config.json · 草稿</span>
          <span className="spacer" style={{ flex: 1 }} />
          <button type="button" className="btn btn-sm" onClick={formatDraft}>格式化</button>
          <button type="button" className="btn btn-sm" onClick={restoreCommitted}>恢复已提交</button>
          <button type="button" className="btn btn-sm" onClick={copy} title="复制草稿">
            <CopyIcon size={12} />{copied ? '已复制' : '复制'}
          </button>
          <button type="button" className="btn btn-sm" onClick={download} title="下载草稿 JSON">
            <DownloadIcon size={12} />下载
          </button>
        </div>
        <textarea
          className="editor-textarea"
          value={editorText}
          spellCheck={false}
          placeholder='{ "schemaVersion": 3, ... }'
          onChange={(event) => configStore.setEditorText(event.target.value)}
          onKeyDown={onKeyDown}
          aria-label="运行时配置 JSON 编辑器"
        />
        {editorError && (
          <div className="editor-error" role="alert">
            <span>⚠</span>
            <span>{editorError}（当前运行配置保持不变，修正后可再次应用）</span>
          </div>
        )}
        <div className="editor-hint">
          <span>Ctrl / ⌘ + Enter 应用配置；Tab 插入两个空格</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => configStore.applyEditor()}>
            应用配置并定向重载
          </button>
        </div>
      </div>
    </div>
  );
}
