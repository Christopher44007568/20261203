// 一键端到端验证：启动 vite preview → 运行 scripts/browser-smoke.mjs → 关闭服务。
// 用法：npm run build && npm run e2e
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.env.E2E_PORT ?? '4188';
const BASE_URL = `http://127.0.0.1:${PORT}/`;

if (!existsSync(join(ROOT, 'dist', 'index.html'))) {
  console.error('未找到 dist/index.html，请先运行 `npm run build`。');
  process.exit(2);
}

const viteBin = join(ROOT, 'node_modules', '.bin', process.platform === 'win32' ? 'vite.cmd' : 'vite');
const preview = spawn(viteBin, ['preview', '--host', '127.0.0.1', '--port', PORT, '--strictPort'], {
  cwd: ROOT,
  stdio: ['ignore', 'pipe', 'pipe'],
});

preview.stdout.on('data', (chunk) => process.stdout.write(`[preview] ${chunk}`));
preview.stderr.on('data', (chunk) => process.stderr.write(`[preview] ${chunk}`));

function shutdown(code) {
  if (!preview.killed) preview.kill('SIGTERM');
  process.exit(code);
}

process.on('SIGINT', () => shutdown(130));
process.on('SIGTERM', () => shutdown(143));

async function waitForServer(timeoutMs = 20_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(BASE_URL);
      if (response.ok) return;
    } catch {
      // 服务尚未就绪
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`预览服务在 ${timeoutMs}ms 内未就绪：${BASE_URL}`);
}

try {
  await waitForServer();
  const smoke = spawn(process.execPath, [join(ROOT, 'scripts', 'browser-smoke.mjs')], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, SMOKE_URL: BASE_URL },
  });
  smoke.on('exit', (code) => shutdown(code ?? 1));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  shutdown(1);
}
