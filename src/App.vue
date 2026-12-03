<script setup lang="ts">
import VirtualMultiSelect from './components/VirtualMultiSelect.vue'
</script>

<template>
  <div class="app-shell">
    <div class="ambient ambient-one" />
    <div class="ambient ambient-two" />

    <header class="site-header">
      <a class="brand" href="#" aria-label="Atlas 首页">
        <span class="brand-mark">
          <span>A</span>
        </span>
        <span class="brand-copy">
          <strong>Atlas</strong>
          <span>Enterprise Directory</span>
        </span>
      </a>
      <div class="header-meta">
        <span class="dataset-label">客户名录</span>
        <span class="live-pill"><span /> LIVE DATASET</span>
      </div>
    </header>

    <main class="page-content">
      <section class="hero">
        <div class="hero-copy">
          <span class="eyebrow">MILLION-SCALE DIRECTORY</span>
          <h1>
            从一百万个名字中，<br />
            <span>准确找到要选的人。</span>
          </h1>
          <p>
            输入任意连续字符即时检索，Worker 后台计算与虚拟列表让每一次输入
            都保持轻盈，不阻塞界面。
          </p>
        </div>
        <div class="hero-stats" aria-label="名录概况">
          <div class="stat">
            <strong>1M</strong>
            <span>名称总量</span>
          </div>
          <div class="stat">
            <strong>&lt; 32</strong>
            <span>同时渲染项</span>
          </div>
          <div class="stat">
            <strong>0ms</strong>
            <span>主线程阻塞</span>
          </div>
        </div>
      </section>

      <section class="workspace-card">
        <div class="card-head">
          <div>
            <span class="section-index">01 / PARTICIPANTS</span>
            <h2>选择参与者</h2>
          </div>
          <span class="mode-badge">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="m4.5 10 3.4 3.5 7.6-7.5" />
            </svg>
            多选模式
          </span>
        </div>

        <VirtualMultiSelect />
      </section>

      <footer class="page-footer">
        <span>ATLAS / PRODUCT 2026</span>
        <span>Worker-driven search · Virtualized rendering</span>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
}

.ambient {
  position: fixed;
  z-index: 0;
  border-radius: 999px;
  pointer-events: none;
  filter: blur(1px);
}

.ambient-one {
  top: -260px;
  right: -170px;
  width: 620px;
  height: 620px;
  background: radial-gradient(circle, rgba(139, 195, 165, 0.26), transparent 68%);
}

.ambient-two {
  bottom: -330px;
  left: -210px;
  width: 700px;
  height: 700px;
  background: radial-gradient(circle, rgba(226, 194, 142, 0.2), transparent 67%);
}

.site-header {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: min(1120px, calc(100% - 64px));
  margin: 0 auto;
  padding: 26px 0 22px;
  border-bottom: 1px solid rgba(33, 48, 41, 0.12);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: var(--ink);
  text-decoration: none;
}

.brand-mark {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border: 1px solid rgba(28, 65, 51, 0.24);
  border-radius: 13px;
  background: rgba(255, 253, 247, 0.74);
  box-shadow: 0 8px 22px rgba(37, 65, 52, 0.08);
}

.brand-mark span {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 22px;
  font-style: italic;
  color: var(--accent-dark);
}

.brand-copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.brand-copy strong {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 20px;
  font-weight: 500;
  letter-spacing: -0.02em;
}

.brand-copy span {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.17em;
  text-transform: uppercase;
  color: var(--muted);
}

.header-meta {
  display: flex;
  align-items: center;
  gap: 18px;
}

.dataset-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
}

.live-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  border: 1px solid rgba(31, 98, 73, 0.2);
  border-radius: 999px;
  color: var(--accent-dark);
  background: rgba(228, 242, 233, 0.76);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.1em;
}

.live-pill span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #3f9b72;
  box-shadow: 0 0 0 3px rgba(63, 155, 114, 0.14);
}

.page-content {
  position: relative;
  z-index: 1;
  width: min(1120px, calc(100% - 64px));
  margin: 0 auto;
}

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 70px;
  align-items: end;
  padding: 46px 0 36px;
}

.eyebrow {
  display: block;
  margin-bottom: 18px;
  color: var(--accent);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.2em;
}

.hero h1 {
  max-width: 760px;
  margin: 0;
  font-family: Georgia, 'Times New Roman', 'Songti SC', serif;
  font-size: clamp(42px, 4.2vw, 64px);
  font-weight: 400;
  line-height: 1.1;
  letter-spacing: -0.045em;
  color: var(--ink);
}

.hero h1 span {
  color: var(--accent-dark);
  font-style: italic;
}

.hero p {
  max-width: 570px;
  margin: 22px 0 0;
  color: var(--muted);
  font-size: 15px;
  line-height: 1.8;
}

.hero-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(72px, 1fr));
  gap: 4px;
  padding-bottom: 5px;
}

.stat {
  display: flex;
  min-width: 92px;
  flex-direction: column;
  gap: 4px;
  padding: 0 16px;
  border-left: 1px solid rgba(33, 48, 41, 0.14);
}

.stat strong {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 25px;
  font-weight: 400;
  color: var(--ink);
}

.stat span {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--muted);
  white-space: nowrap;
}

.workspace-card {
  overflow: visible;
  padding: 29px 32px 32px;
  border: 1px solid rgba(39, 58, 49, 0.12);
  border-radius: 24px;
  background: rgba(255, 253, 248, 0.92);
  box-shadow:
    0 30px 70px rgba(35, 53, 44, 0.08),
    0 4px 16px rgba(35, 53, 44, 0.04),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(14px);
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding-bottom: 22px;
  border-bottom: 1px solid var(--line);
}

.section-index {
  display: block;
  margin-bottom: 7px;
  color: var(--accent);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.16em;
}

.card-head h2 {
  margin: 0;
  font-family: Georgia, 'Times New Roman', 'Songti SC', serif;
  font-size: 27px;
  font-weight: 400;
  letter-spacing: -0.03em;
  color: var(--ink);
}

.mode-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 11px;
  border: 1px solid rgba(31, 98, 73, 0.18);
  border-radius: 999px;
  background: #edf5ef;
  color: var(--accent-dark);
  font-size: 11px;
  font-weight: 600;
}

.mode-badge svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
}

.page-footer {
  display: flex;
  justify-content: space-between;
  padding: 24px 2px 34px;
  color: rgba(70, 83, 76, 0.7);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

@media (max-width: 900px) {
  .site-header,
  .page-content {
    width: min(100% - 36px, 1120px);
  }

  .hero {
    grid-template-columns: 1fr;
    gap: 28px;
    padding: 34px 0 28px;
  }

  .hero h1 {
    font-size: clamp(38px, 9vw, 54px);
  }

  .hero-stats {
    display: none;
  }

  .dataset-label {
    display: none;
  }
}

@media (max-width: 620px) {
  .site-header,
  .page-content {
    width: calc(100% - 24px);
  }

  .site-header {
    padding: 18px 0;
  }

  .brand-mark {
    width: 38px;
    height: 38px;
  }

  .hero {
    padding: 28px 2px 24px;
  }

  .eyebrow {
    margin-bottom: 12px;
  }

  .hero p {
    font-size: 14px;
  }

  .workspace-card {
    padding: 22px 16px 18px;
    border-radius: 18px;
  }

  .card-head {
    padding-bottom: 18px;
  }

  .page-footer {
    flex-direction: column;
    gap: 8px;
  }
}
</style>
