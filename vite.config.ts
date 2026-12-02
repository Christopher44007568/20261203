import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync("package.json", "utf-8")) as {
  version: string;
};

// 每次构建生成唯一的静态资源版本号，写入 version.json 并注入客户端，
// 保证“页面提示的版本”与“实际静态资源版本”一致。
const buildId = createHash("sha256")
  .update(`${pkg.version}@${Date.now()}`)
  .digest("hex")
  .slice(0, 8);
const appVersion = `${pkg.version}+${buildId}`;

function versionJsonPlugin(): Plugin {
  const fileName = "version.json";
  const payload = JSON.stringify(
    { version: appVersion, builtAt: new Date().toISOString() },
    null,
    2,
  );
  const renderSw = (source: string) =>
    source.replaceAll("__SW_VERSION__", appVersion);
  return {
    name: "app-version-json",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split("?")[0];
        if (path === `/${fileName}`) {
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "no-store");
          res.end(payload);
          return;
        }
        if (path === "/sw.js") {
          res.setHeader("Content-Type", "application/javascript");
          res.setHeader("Cache-Control", "no-store");
          res.end(renderSw(readFileSync("public/sw.js", "utf-8")));
          return;
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName, source: payload });
    },
    writeBundle(options, bundle) {
      // public/ 下的 sw.js 被原样拷贝，这里在产物目录内替换版本号。
      const swPath = `${options.dir ?? "dist"}/sw.js`;
      try {
        const source = readFileSync(swPath, "utf-8");
        writeFileSync(swPath, renderSw(source));
      } catch {
        // 产物中没有 sw.js 时忽略
      }
      void bundle;
    },
  };
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [react(), versionJsonPlugin()],
});
