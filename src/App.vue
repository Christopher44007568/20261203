<script setup lang="ts">
import { ref } from 'vue'
import SmartImage from './components/SmartImage.vue'
import ImageLightbox from './components/ImageLightbox.vue'
import { NETWORK_PROFILES, useNetwork } from './core/network'
import type { ImageCandidate, NetworkTier } from './core/types'

const { state: network, setTier } = useNetwork()

function candidatesOf(name: string): ImageCandidate[] {
  return [
    { src: `/images/${name}-480.svg`, width: 480, height: 320 },
    { src: `/images/${name}-960.svg`, width: 960, height: 640 },
    { src: `/images/${name}-1600.svg`, width: 1600, height: 1067, minNetwork: '3g' },
  ]
}

const photos = ['mountain', 'forest', 'desert', 'ocean', 'sunset', 'night'].map((name) => ({
  id: `photo-${name}`,
  name,
  candidates: candidatesOf(name),
}))

const viewer = ref<{ src: string; alt: string } | null>(null)

function openViewer(payload: { src: string; alt: string }) {
  viewer.value = payload
}
</script>

<template>
  <main class="page">
    <header class="page__header">
      <h1>Smart Image Viewer</h1>
      <div class="network-switch" role="group" aria-label="模拟网络状态">
        <span>模拟网络：</span>
        <button
          v-for="p in NETWORK_PROFILES"
          :key="p.tier"
          type="button"
          :class="{ active: network.profile.tier === p.tier }"
          @click="setTier(p.tier as NetworkTier)"
        >
          {{ p.label }}
        </button>
      </div>
      <p class="hint">
        当前：{{ network.profile.label }}（延迟 {{ network.profile.latencyMs }}ms，失败率
        {{ network.profile.failureRate * 100 }}%）。调整浏览器宽度或切换网络，已满足条件的图片不会重新加载。
        点击或 Tab 聚焦后按 Enter / 空格打开大图，Esc 关闭。
      </p>
    </header>
    <section class="gallery">
      <SmartImage
        v-for="photo in photos"
        :id="photo.id"
        :key="photo.id"
        :candidates="photo.candidates"
        :alt="`${photo.name} 演示图片`"
        @open-viewer="openViewer"
      />
    </section>
    <ImageLightbox
      v-if="viewer"
      :src="viewer.src"
      :alt="viewer.alt"
      @close="viewer = null"
    />
  </main>
</template>

<style scoped>
.page {
  max-width: 1080px;
  margin: 0 auto;
  padding: 24px 16px 64px;
}
.page__header h1 {
  margin: 0 0 12px;
  font-size: 22px;
}
.network-switch {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.network-switch button {
  padding: 5px 12px;
  border: 1px solid #3a4150;
  border-radius: 999px;
  background: transparent;
  color: #c6ccd8;
  cursor: pointer;
}
.network-switch button.active {
  border-color: #6aa9ff;
  background: #6aa9ff22;
  color: #6aa9ff;
}
.hint {
  color: #8b93a1;
  font-size: 13px;
  line-height: 1.6;
}
.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
  margin-top: 16px;
}
</style>
