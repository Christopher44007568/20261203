import { useEffect, useState } from 'react';
import { normalizeKeyboardEvent } from '../keybinding/normalization';
import { validateCandidateCombo } from '../keybinding/binding';

interface ComboInputProps {
  value: string;
  onChange: (combo: string) => void;
  inputId?: string;
  ariaLabel?: string;
  placeholder?: string;
  compact?: boolean;
}

export function ComboInput({
  value,
  onChange,
  inputId,
  ariaLabel = '组合键录入',
  placeholder = '例如 Ctrl+Shift+K',
  compact = false
}: ComboInputProps) {
  const [draft, setDraft] = useState(value);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!recording) {
      setDraft(value);
    }
  }, [value, recording]);

  useEffect(() => {
    if (!recording) {
      return;
    }

    const handleRecordingKeyDown = (event: KeyboardEvent) => {
      const combo = normalizeKeyboardEvent(event);
      if (!combo) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setRecording(false);
      setError(null);
      setDraft(combo.canonical);
      onChange(combo.canonical);
    };

    window.addEventListener('keydown', handleRecordingKeyDown, true);
    return () => window.removeEventListener('keydown', handleRecordingKeyDown, true);
  }, [recording, onChange]);

  const commitDraft = () => {
    const result = validateCandidateCombo(draft);
    if (!result.ok) {
      setError(result.error);
      setDraft(value);
      return;
    }
    setError(null);
    setDraft(result.combo);
    if (result.combo !== value) {
      onChange(result.combo);
    }
  };

  return (
    <div className={`combo-input${compact ? ' combo-input-compact' : ''}`}>
      <div className="combo-input-row">
        <input
          id={inputId}
          className="combo-text-input"
          aria-label={ariaLabel}
          aria-invalid={Boolean(error)}
          value={recording ? '请按下组合键…' : draft}
          readOnly={recording}
          placeholder={placeholder}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => {
            setDraft(event.target.value);
            setError(null);
          }}
          onBlur={commitDraft}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commitDraft();
            }
          }}
        />
        <button
          type="button"
          className={`record-button${recording ? ' record-button-active' : ''}`}
          aria-pressed={recording}
          onClick={() => setRecording((current) => !current)}
        >
          {recording ? '取消录制' : '录制按键'}
        </button>
      </div>
      {error ? <p className="field-error" role="alert">{error}</p> : null}
      {recording ? <p className="field-hint">录制中：按下修饰键和主键；单独按修饰键会继续等待。</p> : null}
    </div>
  );
}
