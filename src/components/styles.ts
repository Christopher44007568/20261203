export const appStyles = `
:host {
  --accent: #2563eb;
  --accent-soft: #dbeafe;
  --danger: #dc2626;
  --danger-soft: #fee2e2;
  --border: #e2e8f0;
  --text: #0f172a;
  --muted: #64748b;
  --bg: #f8fafc;
  font-family: "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  color: var(--text);
}
* { box-sizing: border-box; }
.app { padding: 20px 24px; max-width: 1440px; margin: 0 auto; }
.loading { padding: 80px; text-align: center; color: var(--muted); font-size: 15px; }

.app-header {
  display: flex; justify-content: space-between; align-items: flex-start;
  gap: 16px; flex-wrap: wrap; margin-bottom: 12px;
}
.app-header h2 { margin: 0 0 4px; font-size: 20px; }
.meta-line { margin: 0; color: var(--muted); font-size: 13px; display: flex; align-items: center; gap: 10px; }
.header-actions { display: flex; gap: 8px; align-items: center; }
.keyword-input {
  width: 260px; padding: 8px 12px; border: 1px solid var(--border);
  border-radius: 8px; font-size: 14px; outline: none;
}
.keyword-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
button { font-family: inherit; cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: 0.45; }
.clear-all-btn {
  padding: 8px 14px; border-radius: 8px; border: 1px solid var(--border);
  background: #fff; color: var(--danger); font-size: 13px;
}
.pending-badge {
  display: none; background: #fef3c7; color: #92400e;
  padding: 2px 8px; border-radius: 999px; font-size: 12px;
}
.pending-badge.visible { display: inline-block; }

.chips-bar { display: flex; flex-wrap: wrap; gap: 8px; min-height: 30px; margin-bottom: 14px; }
.chip {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 4px 6px 4px 10px; border-radius: 999px; font-size: 12px;
  background: var(--accent-soft); color: #1e40af;
}
.chip-exclude { background: var(--danger-soft); color: #991b1b; }
.chip-keyword { background: #ede9fe; color: #5b21b6; }
.chip button {
  border: none; background: rgba(0,0,0,0.08); border-radius: 50%;
  width: 18px; height: 18px; line-height: 18px; padding: 0; font-size: 12px;
}

.layout { display: grid; grid-template-columns: 300px 1fr; gap: 18px; align-items: start; }
.sidebar {
  max-height: calc(100vh - 180px); overflow-y: auto;
  background: var(--bg); border: 1px solid var(--border);
  border-radius: 12px; padding: 10px;
}
.cards-host { display: flex; flex-direction: column; gap: 10px; }

.facet-card {
  background: #fff; border: 1px solid var(--border);
  border-radius: 10px; padding: 10px 12px;
}
.facet-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
.facet-head h3 { margin: 0; font-size: 14px; }
.clear-btn {
  border: none; background: none; color: var(--accent);
  font-size: 12px; padding: 2px 4px;
}
.options { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.option {
  display: grid; grid-template-columns: 1fr 26px 52px;
  align-items: center; gap: 4px; padding: 3px 0;
  border-radius: 6px;
}
.option:hover { background: var(--bg); }
.value-btn {
  display: flex; align-items: center; gap: 8px;
  border: none; background: none; padding: 4px; text-align: left;
  color: var(--text); font-size: 13px; min-width: 0;
}
.checkbox {
  flex: none; width: 16px; height: 16px; border-radius: 4px;
  border: 1px solid #94a3b8; display: inline-flex;
  align-items: center; justify-content: center; font-size: 11px; color: #fff;
}
.option.included .checkbox { background: var(--accent); border-color: var(--accent); }
.option.included .label { color: var(--accent); font-weight: 600; }
.option.excluded .label { text-decoration: line-through; color: var(--muted); }
.option.excluded .checkbox { background: var(--danger); border-color: var(--danger); }
.option.zero .label, .option.zero .count { color: #94a3b8; }
.option.outside { background: #fffbeb; outline: 1px dashed #f59e0b; }
.label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.parent-tag {
  display: inline-block; font-size: 11px; color: #475569;
  background: #f1f5f9; border-radius: 4px; padding: 0 5px; margin-right: 4px;
}
.scope-tag {
  display: inline-block; font-size: 10px; color: #92400e;
  background: #fef3c7; border-radius: 4px; padding: 0 5px; margin-right: 4px;
}
.exclude-btn {
  border: 1px solid var(--border); background: #fff; border-radius: 6px;
  width: 24px; height: 24px; padding: 0; font-size: 12px; color: var(--muted);
}
.exclude-btn.is-excluded { background: var(--danger); border-color: var(--danger); color: #fff; }
.count {
  text-align: right; font-size: 12px; color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.result-panel {
  background: #fff; border: 1px solid var(--border);
  border-radius: 12px; overflow: hidden;
}
.result-head { padding: 12px 16px; border-bottom: 1px solid var(--border); }
.result-head h3 { margin: 0; font-size: 14px; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td {
  padding: 9px 14px; text-align: left;
  border-bottom: 1px solid var(--border); white-space: nowrap;
}
th { background: var(--bg); color: #334155; font-weight: 600; position: sticky; top: 0; }
.row-id { color: var(--muted); font-variant-numeric: tabular-nums; }
.row-name { font-weight: 600; }
.empty { text-align: center; color: var(--muted); padding: 40px; }
`;
