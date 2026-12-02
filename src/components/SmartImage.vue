<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ImageCandidate } from '../core/types'
import { resolveCandidate } from '../core/selectCandidate'
import { getLoaded, setLoaded } from '../core/imageCache'
import { withRetry } from '../core/retry'
import { loadAndDecode } from '../core/loadImage'
import { useNetwork } from '../core/network'

const props = withDefaults(
  defineProps<{
    /** 同一逻辑图片的稳定 id，用于跨渲染复用已加载结果 */
    id: string
    candidates: ImageCandidate[]
    alt: string
    maxRetries?: number
    /** 是否允许点击 / 键盘打开大图 */
    zoomable?: boolean
  }>(),
  { maxRetries: 3, zoomable: true },
)

const emit = defineEmits<{
  (e: 'open-viewer', payload: { src: string; alt: string }): void
  (e: 'loaded', candidate: ImageCandidate): void
  (e: 'error', error: unknown): void
}>()

type Status = 'idle' | 'loading' | 'loaded' | 'error'

const { state: network } = useNetwork()

const root = ref<HTMLElement | null>(null)
const layoutWidth = ref(0)
const visible = ref(false)
const status = ref<Status>('idle')
const loadedCandidate = ref<ImageCandidate | null>(null)
const loadedSrc = ref<string | null>(null)
const failedAttempts = ref(0)

let loadToken = 0
let resizeObserver: ResizeObserver | null = null
let intersectionObserver: IntersectionObserver | null = null

/** 占位宽高比：候选集描述同一图片，比例一致，加载前后占位尺寸不变 */
const aspectRatio = computed(() => {
  const c = loadedCandidate.value ?? props.candidates[0]
  return c ? `${c.width} / ${c.height}` : '1 / 1'
})

const ctx = computed(() => ({
  layoutWidth: Math.max(1, Math.round(layoutWidth.value)),
  devicePixelRatio: window.devicePixelRatio || 1,
  network: network.profile.tier,
}))

async function startLoad(candidate: ImageCandidate) {
  const token = ++loadToken
  status.value = 'loading'
  try {
    const src = await withRetry(() => loadAndDecode(candidate.src), {
      maxRetries: props.maxRetries,
      baseDelayMs: 400,
    })
    if (token !== loadToken) return // 已有更新的决策，丢弃过期结果
    setLoaded(props.id, candidate)
    loadedCandidate.value = candidate
    loadedSrc.value = src
    status.value = 'loaded'
    emit('loaded', candidate)
  } catch (err) {
    if (token !== loadToken) return
    status.value = 'error'
    failedAttempts.value = props.maxRetries + 1
    emit('error', err)
  }
}

/** 网络 / 视口变化后重新决策；已满足条件的资源直接保留，不重复加载 */
function reevaluate() {
  if (!visible.value || layoutWidth.value <= 0) return
  const cached = loadedCandidate.value ?? getLoaded(props.id)
  const next = resolveCandidate(props.candidates, ctx.value, cached)
  if (!next) {
    status.value = 'error'
    return
  }
  if (loadedCandidate.value && next.src === loadedCandidate.value.src) return
  const fromCache = getLoaded(props.id)
  if (fromCache && fromCache.src === next.src) {
    loadedCandidate.value = fromCache
    loadedSrc.value = fromCache.src
    status.value = 'loaded'
    return
  }
  if (status.value === 'loading') return // 加载完成后的回调会再次评估
  startLoad(next)
}

function manualRetry() {
  failedAttempts.value = 0
  loadedCandidate.value = null
  reevaluate()
}

function openViewer() {
  if (!props.zoomable || !loadedSrc.value) return
  emit('open-viewer', { src: loadedSrc.value, alt: props.alt })
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    openViewer()
  }
}

onMounted(() => {
  const el = root.value
  if (!el) return
  resizeObserver = new ResizeObserver((entries) => {
    const w = entries[0]?.contentRect.width ?? 0
    if (Math.abs(w - layoutWidth.value) >= 1) layoutWidth.value = w
  })
  resizeObserver.observe(el)
  layoutWidth.value = el.getBoundingClientRect().width
  intersectionObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        visible.value = true
        intersectionObserver?.disconnect()
        intersectionObserver = null
      }
    },
    { rootMargin: '200px' },
  )
  intersectionObserver.observe(el)
})

watch([ctx, visible], () => {
  if (status.value !== 'error') reevaluate()
})

watch(status, (s) => {
  // 一次加载完成后，用最新上下文复核（例如加载期间视口变宽）
  if (s === 'loaded') reevaluate()
})

onBeforeUnmount(() => {
  loadToken++
  resizeObserver?.disconnect()
  intersectionObserver?.disconnect()
})
</script>

<template>
  <figure
    ref="root"
    class="smart-image"
    :class="{ 'is-loaded': status === 'loaded', 'is-zoomable': zoomable && status === 'loaded' }"
    :style="{ aspectRatio }"
    :tabindex="zoomable ? 0 : undefined"
    :role="zoomable ? 'button' : undefined"
    :aria-label="zoomable ? `${alt}，按回车查看大图` : undefined"
    @click="openViewer"
    @keydown="onKeydown"
  >
    <div v-if="status !== 'loaded'" class="smart-image__placeholder" aria-hidden="true">
      <span v-if="status === 'loading' || status === 'idle'" class="smart-image__spinner" />
      <div v-else-if="status === 'error'" class="smart-image__error">
        <span>加载失败（已重试 {{ failedAttempts }} 次）</span>
        <button type="button" @click.stop="manualRetry">重试</button>
      </div>
    </div>
    <img
      v-if="loadedSrc"
      class="smart-image__img"
      :src="loadedSrc"
      :alt="alt"
      decoding="async"
      draggable="false"
    />
  </figure>
</template>

<style scoped>
.smart-image {
  position: relative;
  margin: 0;
  width: 100%;
  overflow: hidden;
  border-radius: 8px;
  background: #1c1f26;
}
.smart-image.is-zoomable {
  cursor: zoom-in;
}
.smart-image:focus-visible {
  outline: 2px solid #6aa9ff;
  outline-offset: 2px;
}
.smart-image__placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8b93a1;
  font-size: 13px;
}
.smart-image__spinner {
  width: 28px;
  height: 28px;
  border: 3px solid #3a4150;
  border-top-color: #6aa9ff;
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}
.smart-image__error {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.smart-image__error button {
  padding: 4px 14px;
  border: 1px solid #6aa9ff;
  border-radius: 4px;
  background: transparent;
  color: #6aa9ff;
  cursor: pointer;
}
.smart-image__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity 0.25s ease;
}
.smart-image.is-loaded .smart-image__img {
  opacity: 1;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
