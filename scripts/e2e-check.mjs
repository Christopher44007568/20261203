import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 5219;
const BASE = process.env.E2E_BASE ?? `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME_PATH ?? "/home/hj/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome";
const SHOT = resolve(root, "artifacts/e2e-grid.png");

const failures = [];
const checks = [];
function check(name, cond, detail = "") {
  checks.push({ name, ok: Boolean(cond), detail });
  if (!cond) failures.push(`${name} ${detail}`);
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // server not up yet
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`preview server not reachable at ${url}`);
}

const externalServer = Boolean(process.env.E2E_BASE);
const server = externalServer
  ? null
  : spawn(
      process.execPath,
      ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
      { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
    );
if (server) {
  server.stdout.on("data", (d) => process.stdout.write(`[preview] ${d}`));
  server.stderr.on("data", (d) => process.stderr.write(`[preview] ${d}`));
}

let browser;
try {
  await waitForServer(BASE);
  browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--proxy-server=direct://"],
    env: {
      ...process.env,
      http_proxy: "",
      https_proxy: "",
      HTTP_PROXY: "",
      HTTPS_PROXY: "",
      ALL_PROXY: "",
      all_proxy: "",
    },
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.text().includes("favicon")) {
      pageErrors.push(`console.error: ${msg.text()}`);
    }
  });

  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => {
      const app = document.querySelector("app-root");
      const grid = app?.shadowRoot?.querySelector("matrix-grid");
      return Boolean(grid?.shadowRoot?.querySelector(".body-cell"));
    },
    null,
    { timeout: 15000 },
  );
  await page.waitForTimeout(300);

  const gridHandle = () =>
    `document.querySelector('app-root').shadowRoot.querySelector('matrix-grid')`;

  // 1) 内置映射自检：46 个确定性采样（含四角与 100k×40 边界）
  const report = await page.evaluate(async () => {
    const grid = document.querySelector("app-root").shadowRoot.querySelector("matrix-grid");
    return await grid.runMappingCheck();
  });
  check("映射自检全部坐标-值一致", report.passed === report.total, `${report.passed}/${report.total}`);
  if (report.passed !== report.total) {
    console.log(JSON.stringify(report.results.filter((r) => !r.ok).slice(0, 10), null, 2));
  }

  // 2) 工具栏跳转 + 详情面板联动（1-based 输入）
  await page.locator('input[placeholder="行号"]').fill("2026");
  await page.locator('input[placeholder="列号"]').fill("9");
  await page.getByRole("button", { name: "跳转", exact: true }).click();
  await page.waitForFunction(
    () => {
      const grid = document.querySelector("app-root").shadowRoot.querySelector("matrix-grid");
      return grid?.selection?.rect?.r0 === 2025 && grid?.selection?.rect?.c0 === 8;
    },
    null,
    { timeout: 5000 },
  );
  const detailInfo = await page.evaluate(() => {
    const app = document.querySelector("app-root");
    const panel = app.shadowRoot.querySelector(".detail-panel");
    const grid = app.shadowRoot.querySelector("matrix-grid");
    return {
      panelText: panel.textContent,
      expected: grid.model.getText(2025, 8),
      raw: String(grid.model.getRaw(2025, 8)),
    };
  });
  check("跳转后选区落在 R2026/C9（0-based 2025,8）", true);
  check("详情面板显示正确坐标", detailInfo.panelText.includes("第 2026 行 · 第 9 列"));
  check("详情面板显示该格值", detailInfo.panelText.includes(detailInfo.expected));
  check("详情面板显示原始值", detailInfo.panelText.includes(detailInfo.raw));

  // 3) 真实鼠标拖拽框选 (20,5) -> (24,8)
  await page.evaluate(() => {
    const grid = document.querySelector("app-root").shadowRoot.querySelector("matrix-grid");
    // 居中定位，使选区远离视口边缘，避免拖拽初期触发边缘自动滚动
    grid.scrollToCell(20, 5, "center");
  });
  await page.waitForTimeout(300);
  const center = async (r, c) =>
    page.evaluate(
      ([r, c]) => {
        const grid = document.querySelector("app-root").shadowRoot.querySelector("matrix-grid");
        const el = grid.shadowRoot.querySelector(`[data-r="${r}"][data-c="${c}"]`);
        const rect = el.getBoundingClientRect();
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      },
      [r, c],
    );
  const p1 = await center(20, 5);
  const p2 = await center(24, 8);
  await page.mouse.move(p1.x, p1.y);
  await page.mouse.down();
  await page.mouse.move((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, { steps: 4 });
  await page.mouse.move(p2.x, p2.y, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const rect = await page.evaluate(() => {
    const grid = document.querySelector("app-root").shadowRoot.querySelector("matrix-grid");
    return grid.selection?.rect ?? null;
  });
  check(
    "拖拽选区矩形正确归一化",
    rect && rect.r0 === 20 && rect.c0 === 5 && rect.r1 === 24 && rect.c1 === 8,
    JSON.stringify(rect),
  );

  await page.screenshot({ path: SHOT });
  mkdirSync(dirname(SHOT), { recursive: true });

  // 4) 点击工具栏「复制 TSV」，剪贴板内容与 DOM 单元格逐格比对
  await page.evaluate(() => {
    const app = document.querySelector("app-root");
    app.shadowRoot.querySelector(".topbar button.primary").click();
  });
  await page.waitForFunction(
    async () => {
      try {
        return (await navigator.clipboard.readText()).length > 0;
      } catch {
        return false;
      }
    },
    null,
    { timeout: 8000 },
  );
  const tsvVerify = await page.evaluate(async () => {
    const tsv = await navigator.clipboard.readText();
    const grid = document.querySelector("app-root").shadowRoot.querySelector("matrix-grid");
    const lines = tsv.split("\n");
    const errors = [];
    if (lines.length !== 5) errors.push(`行数 ${lines.length} !== 5`);
    lines.forEach((line, i) => {
      const fields = line.split("\t");
      if (fields.length !== 4) errors.push(`第 ${i} 行字段数 ${fields.length} !== 4`);
      fields.forEach((field, j) => {
        const r = 20 + i;
        const c = 5 + j;
        const el = grid.shadowRoot.querySelector(`[data-r="${r}"][data-c="${c}"]`);
        const expected = el ? (el.textContent || "").replace(/\s+/g, " ").trim() : "<missing-dom>";
        if (field !== expected) errors.push(`(${r},${c}) TSV="${field}" DOM="${expected}"`);
      });
    });
    return { tsv, errors };
  });
  check("复制得到 5 行 × 4 列规整 TSV", tsvVerify.errors.length === 0, tsvVerify.errors.join("; ") || tsvVerify.tsv.replace(/\t/g, "⇥"));

  // 5) 网格聚焦后 Ctrl+C 复制单格（键盘路径）
  await page.evaluate(() => {
    const grid = document.querySelector("app-root").shadowRoot.querySelector("matrix-grid");
    grid.jumpTo(100, 10);
    grid.shadowRoot.querySelector(".grid-shell").focus();
  });
  await page.waitForTimeout(250);
  await page.keyboard.press("Control+c");
  await page.waitForTimeout(300);
  const keyboardCopy = await page.evaluate(async () => {
    const tsv = await navigator.clipboard.readText();
    const grid = document.querySelector("app-root").shadowRoot.querySelector("matrix-grid");
    return { tsv, expected: grid.model.getText(99, 9) };
  });
  check("Ctrl+C 复制当前活动单元格", keyboardCopy.tsv === keyboardCopy.expected, `${keyboardCopy.tsv} === ${keyboardCopy.expected}`);

  // 6) 切换到 1 万行 × 24 列规模，再次自检并确认 DOM 节点数受虚拟化约束
  await page.locator('select[aria-label="矩阵行数"]').selectOption("10000");
  await page.locator('select[aria-label="矩阵列数"]').selectOption("24");
  await page.waitForFunction(
    () => {
      const grid = document.querySelector("app-root").shadowRoot.querySelector("matrix-grid");
      return grid?.model?.rows === 10000 && grid?.model?.cols === 24;
    },
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(300);
  const report2 = await page.evaluate(async () => {
    const grid = document.querySelector("app-root").shadowRoot.querySelector("matrix-grid");
    return await grid.runMappingCheck();
  });
  check("规模切换后映射自检通过", report2.passed === report2.total, `${report2.passed}/${report2.total}`);
  const domCounts = await page.evaluate(() => {
    const grid = document.querySelector("app-root").shadowRoot.querySelector("matrix-grid");
    return {
      body: grid.shadowRoot.querySelectorAll(".body-cell").length,
      header: grid.shadowRoot.querySelectorAll(".header-cell").length,
      row: grid.shadowRoot.querySelectorAll(".row-header-cell").length,
    };
  });
  check("虚拟化 DOM 节点数远小于总单元格数", domCounts.body < 1500 && domCounts.header < 40 && domCounts.row < 80, JSON.stringify(domCounts));
  await page.screenshot({ path: SHOT.replace("e2e-grid.png", "e2e-scale.png") });

  check("浏览器无未捕获页面错误", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));

  const summary = {
    total: checks.length,
    passed: checks.filter((c) => c.ok).length,
    failures,
    domCounts,
  };
  writeFileSync(resolve(root, "artifacts/e2e-result.json"), JSON.stringify(summary, null, 2));
  console.log(`\nE2E: ${summary.passed}/${summary.total} checks passed`);
} catch (err) {
  console.error("E2E FATAL:", err);
  failures.push(String(err && err.stack ? err.stack : err));
} finally {
  if (browser) await browser.close().catch(() => {});
  server?.kill("SIGTERM");
  setTimeout(() => process.exit(failures.length ? 1 : 0), 300);
}
