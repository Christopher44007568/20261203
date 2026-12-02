import { createMockStreamFetcher, type MockApiOptions } from "./api/mock-article-api.js";
import { defineAsyncArticle, type AsyncArticle } from "./components/async-article.js";

defineAsyncArticle();

const panelElement = document.querySelector("async-article");
if (!panelElement) {
  throw new Error("页面缺少 async-article 元素");
}
const panel = panelElement as AsyncArticle;

const scenarioConfigs: Record<string, MockApiOptions> = {
  fast: { totalDelayMs: 90, itemCount: 6 },
  slow: { totalDelayMs: 1800, itemCount: 6 },
  "fail-once": { totalDelayMs: 900, failTimes: 1, itemCount: 6 },
  "mid-fail": { totalDelayMs: 1500, failAtChunk: 3, itemCount: 6 }
};

function applyScenario(name: string): void {
  const options = scenarioConfigs[name];
  if (!options) {
    return;
  }
  panel.setFetcher(createMockStreamFetcher(options));
}

document.querySelectorAll<HTMLButtonElement>("[data-scenario]").forEach((button) => {
  button.addEventListener("click", () => {
    applyScenario(button.dataset.scenario!);
  });
});

panel.addEventListener("article:error", (event) => {
  console.warn("[async-article] 加载错误", (event as CustomEvent).detail);
});

applyScenario("slow");
