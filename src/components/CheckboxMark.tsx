interface CheckboxMarkProps {
  checked: boolean;
  indeterminate?: boolean;
}

export function CheckboxMark({ checked, indeterminate = false }: CheckboxMarkProps) {
  const active = checked || indeterminate;
  return (
    <span
      className={`checkbox-mark${active ? ' is-active' : ''}${indeterminate ? ' is-indeterminate' : ''}`}
      aria-hidden="true"
    >
      {indeterminate ? (
        <svg viewBox="0 0 16 16" width="12" height="12">
          <rect x="3" y="7" width="10" height="2" rx="1" fill="currentColor" />
        </svg>
      ) : checked ? (
        <svg viewBox="0 0 16 16" width="12" height="12">
          <path
            d="M3.5 8.4l3 3 6-6.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}
    </span>
  );
}
