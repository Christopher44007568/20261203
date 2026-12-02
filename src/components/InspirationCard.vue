<script setup lang="ts">
import { ArrowUpRight, Heart } from 'lucide-vue-next'
import { categoryLabels, styleLabels } from '@/data/catalog'
import type { InspirationItem } from '@/types'

defineProps<{
  item: InspirationItem
  index: number
}>()
</script>

<template>
  <article class="inspiration-card">
    <div class="card-visual" :class="item.visual">
      <span class="visual-noise"></span>
      <span class="visual-shape shape-one"></span>
      <span class="visual-shape shape-two"></span>
      <span class="visual-line"></span>
      <span class="visual-monogram">{{ item.monogram }}</span>
      <span class="visual-label">SELECTED WORK</span>
      <span class="visual-index">{{ String(index + 1).padStart(2, '0') }}</span>
      <span class="visual-arrow"><ArrowUpRight :size="16" /></span>
    </div>
    <div class="card-body">
      <div class="card-meta">
        <span>{{ categoryLabels[item.category] }}</span>
        <span class="meta-separator"></span>
        <span>{{ styleLabels[item.style] }}</span>
        <Heart
          class="favorite-mark"
          :class="{ saved: item.favorite }"
          :size="13"
          :fill="item.favorite ? 'currentColor' : 'none'"
        />
      </div>
      <div class="card-heading">
        <div>
          <h3>{{ item.title }}</h3>
          <p>{{ item.author }}</p>
        </div>
        <span class="open-mark"><ArrowUpRight :size="15" /></span>
      </div>
      <div class="card-tags">
        <span v-for="tag in item.tags" :key="tag" class="tag">{{ tag }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.inspiration-card {
  overflow: hidden;
  border: 1px solid rgba(58, 63, 57, 0.11);
  border-radius: 16px;
  background: var(--paper);
  cursor: pointer;
  transition:
    transform 240ms ease,
    box-shadow 240ms ease,
    border-color 240ms ease;
}

.inspiration-card:hover {
  border-color: rgba(58, 63, 57, 0.2);
  box-shadow: 0 22px 44px rgba(44, 49, 43, 0.11);
  transform: translateY(-4px);
}

.card-visual {
  position: relative;
  height: 188px;
  overflow: hidden;
  isolation: isolate;
}

.card-visual::after {
  position: absolute;
  inset: 0;
  z-index: 2;
  background: linear-gradient(180deg, transparent 50%, rgba(25, 28, 25, 0.12));
  content: '';
  pointer-events: none;
}

.visual-noise {
  position: absolute;
  inset: 0;
  z-index: 1;
  opacity: 0.17;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.35'/%3E%3C/svg%3E");
  mix-blend-mode: multiply;
}

.visual-shape,
.visual-line {
  position: absolute;
  display: block;
  z-index: 0;
  transition: transform 500ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.inspiration-card:hover .shape-one {
  transform: translate(-4px, -4px) rotate(3deg);
}

.inspiration-card:hover .shape-two {
  transform: translate(5px, 2px) rotate(-4deg);
}

.visual-monogram {
  position: absolute;
  z-index: 3;
  top: 16px;
  left: 17px;
  color: currentColor;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.18em;
}

.visual-label {
  position: absolute;
  z-index: 3;
  bottom: 15px;
  left: 17px;
  color: currentColor;
  font-size: 7px;
  font-weight: 600;
  letter-spacing: 0.16em;
  opacity: 0.7;
}

.visual-index {
  position: absolute;
  z-index: 3;
  top: 15px;
  right: 17px;
  color: currentColor;
  font-family: Georgia, serif;
  font-size: 10px;
  opacity: 0.6;
}

.visual-arrow {
  position: absolute;
  z-index: 4;
  right: 14px;
  bottom: 13px;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid rgba(255, 255, 255, 0.34);
  border-radius: 50%;
  color: #fff;
  background: rgba(25, 28, 25, 0.16);
  opacity: 0;
  transform: translateY(5px);
  transition:
    opacity 200ms ease,
    transform 200ms ease;
  backdrop-filter: blur(5px);
}

.inspiration-card:hover .visual-arrow {
  opacity: 1;
  transform: translateY(0);
}

.visual-artek {
  color: #e9dec8;
  background: #53685b;
}

.visual-artek .shape-one {
  width: 118px;
  height: 150px;
  right: 16%;
  bottom: -25px;
  border-radius: 90px 90px 0 0;
  background: #e4d4b8;
}

.visual-artek .shape-two {
  width: 66px;
  height: 66px;
  left: 13%;
  bottom: 20px;
  border: 1px solid rgba(244, 232, 211, 0.65);
  border-radius: 50%;
}

.visual-artek .visual-line {
  top: 50%;
  left: -10%;
  width: 120%;
  height: 1px;
  background: rgba(233, 222, 200, 0.28);
  transform: rotate(-13deg);
}

.visual-clay {
  color: #5d3024;
  background: #d8a38d;
}

.visual-clay .shape-one {
  width: 150px;
  height: 150px;
  top: -38px;
  right: -20px;
  border-radius: 50%;
  background: #bd6f54;
}

.visual-clay .shape-two {
  width: 90px;
  height: 120px;
  left: 20%;
  bottom: -55px;
  border-radius: 50% 50% 0 0;
  background: #ecd1b9;
}

.visual-clay .visual-line {
  top: 0;
  bottom: 0;
  left: 52%;
  width: 1px;
  background: rgba(80, 40, 30, 0.2);
}

.visual-orbit {
  color: #e6e9f5;
  background: #202840;
}

.visual-orbit .shape-one {
  width: 132px;
  height: 132px;
  left: 13%;
  top: 32px;
  border: 1px solid rgba(140, 160, 255, 0.55);
  border-radius: 50%;
  box-shadow:
    0 0 0 18px rgba(104, 126, 230, 0.06),
    0 0 0 38px rgba(104, 126, 230, 0.035);
}

.visual-orbit .shape-two {
  width: 46px;
  height: 46px;
  right: 16%;
  bottom: 38px;
  border-radius: 13px;
  background: linear-gradient(135deg, #8ba0ff, #d384bd);
  transform: rotate(22deg);
}

.visual-orbit .visual-line {
  width: 70%;
  height: 70%;
  top: 20%;
  left: 20%;
  border: 1px solid rgba(179, 193, 255, 0.2);
  border-radius: 50%;
}

.visual-paper {
  color: #2f332f;
  background: #e8e4da;
}

.visual-paper .shape-one {
  width: 44%;
  height: 62%;
  top: 20%;
  left: 16%;
  border: 1px solid #8e8d83;
  background: rgba(250, 248, 241, 0.55);
}

.visual-paper .shape-two {
  width: 24%;
  height: 24%;
  top: 27%;
  right: 16%;
  border-radius: 50%;
  background: #c05d3d;
}

.visual-paper .visual-line {
  left: 16%;
  right: 16%;
  bottom: 22%;
  height: 1px;
  background: #8e8d83;
}

.visual-palm {
  color: #6c2e1c;
  background: #e9b65f;
}

.visual-palm .shape-one {
  width: 88px;
  height: 88px;
  right: 14%;
  top: 30px;
  border-radius: 50%;
  background: #d95735;
}

.visual-palm .shape-two {
  width: 100px;
  height: 95px;
  left: 12%;
  bottom: -50px;
  border-radius: 50% 50% 0 0;
  background: #638163;
}

.visual-palm .visual-line {
  width: 170px;
  height: 170px;
  right: -45px;
  bottom: -60px;
  border: 1px solid rgba(108, 46, 28, 0.35);
  border-radius: 50%;
}

.visual-quiet {
  color: #e8e7e1;
  background: #70746e;
}

.visual-quiet .shape-one {
  width: 75px;
  height: 112px;
  left: 20%;
  bottom: 0;
  border-radius: 38px 38px 0 0;
  background: #d5d1c5;
}

.visual-quiet .shape-two {
  width: 74px;
  height: 74px;
  right: 20%;
  bottom: 0;
  background: #4b504c;
}

.visual-quiet .visual-line {
  top: 38%;
  left: 0;
  width: 100%;
  height: 1px;
  background: rgba(242, 240, 233, 0.3);
  box-shadow: 0 14px 0 rgba(242, 240, 233, 0.16);
}

.visual-field {
  color: #edf0df;
  background: #697a5c;
}

.visual-field .shape-one {
  width: 110px;
  height: 150px;
  right: 22%;
  bottom: -50px;
  border-radius: 60% 0 60% 0;
  background: #abb383;
  transform: rotate(-18deg);
}

.visual-field .shape-two {
  width: 76px;
  height: 76px;
  left: 14%;
  top: 38px;
  border: 1px solid rgba(237, 240, 223, 0.45);
  border-radius: 50%;
}

.visual-field .visual-line {
  top: 20%;
  left: 14%;
  width: 1px;
  height: 65%;
  background: rgba(237, 240, 223, 0.35);
}

.visual-mono {
  color: #212522;
  background: #e8e9e5;
}

.visual-mono .shape-one {
  width: 78px;
  height: 78px;
  left: 20%;
  top: 46px;
  border: 2px solid #272c28;
  border-radius: 50%;
}

.visual-mono .shape-two {
  width: 33%;
  height: 34%;
  right: 12%;
  bottom: 24px;
  background: #212522;
}

.visual-mono .visual-line {
  top: 20%;
  left: 20%;
  width: 60%;
  height: 60%;
  border: 1px solid rgba(33, 37, 34, 0.24);
}

.visual-sunset {
  color: #f5dccf;
  background: #792f3c;
}

.visual-sunset .shape-one {
  width: 138px;
  height: 138px;
  left: 24%;
  bottom: -72px;
  border-radius: 50%;
  background: #d26853;
  box-shadow: 0 -22px 65px rgba(231, 141, 96, 0.45);
}

.visual-sunset .shape-two {
  width: 70px;
  height: 70px;
  right: 10%;
  top: 24px;
  border: 1px solid rgba(245, 220, 207, 0.4);
  border-radius: 50%;
}

.visual-sunset .visual-line {
  top: 50%;
  left: 0;
  width: 100%;
  height: 1px;
  background: rgba(245, 220, 207, 0.28);
  box-shadow: 0 12px 0 rgba(245, 220, 207, 0.14);
}

.visual-linen {
  color: #3d2a21;
  background: #c9b49a;
}

.visual-linen .shape-one {
  width: 72px;
  height: 120px;
  left: 17%;
  bottom: 0;
  border-radius: 36px 36px 0 0;
  background: #8f674b;
}

.visual-linen .shape-two {
  width: 100px;
  height: 100px;
  right: 13%;
  top: 32px;
  border-radius: 50%;
  background: #e5d8c1;
}

.visual-linen .visual-line {
  inset: 0;
  background: repeating-linear-gradient(
    90deg,
    transparent 0,
    transparent 18px,
    rgba(61, 42, 33, 0.08) 19px
  );
}

.visual-atlas {
  color: #2f3230;
  background: #e3d9b6;
}

.visual-atlas .shape-one {
  width: 82%;
  height: 54%;
  left: 9%;
  top: 23%;
  border: 1px solid #5f6258;
  background: rgba(245, 241, 220, 0.3);
}

.visual-atlas .shape-two {
  width: 18px;
  height: 18px;
  right: 17%;
  bottom: 23%;
  border-radius: 50%;
  background: #b85133;
}

.visual-atlas .visual-line {
  top: 23%;
  left: 23%;
  width: 1px;
  height: 54%;
  background: #5f6258;
}

.visual-loop {
  color: #e4eee1;
  background: #38544e;
}

.visual-loop .shape-one {
  width: 84px;
  height: 84px;
  left: 15%;
  top: 45px;
  border: 18px solid #89a884;
  border-radius: 50%;
}

.visual-loop .shape-two {
  width: 62px;
  height: 62px;
  right: 16%;
  bottom: 20px;
  border-radius: 8px;
  background:
    linear-gradient(90deg, transparent 45%, #cf9d5e 46% 54%, transparent 55%),
    linear-gradient(transparent 45%, #cf9d5e 46% 54%, transparent 55%),
    #57746b;
}

.visual-loop .visual-line {
  top: 0;
  bottom: 0;
  right: 23%;
  width: 1px;
  background: rgba(228, 238, 225, 0.23);
}

.card-body {
  padding: 14px 15px 15px;
}

.card-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #8b908a;
  font-size: 8px;
  letter-spacing: 0.04em;
}

.meta-separator {
  width: 2px;
  height: 2px;
  border-radius: 50%;
  background: #b5b7b2;
}

.favorite-mark {
  margin-left: auto;
  color: #c2c4be;
}

.favorite-mark.saved {
  color: var(--accent);
}

.card-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 6px;
}

.card-heading h3 {
  margin: 0;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 18px;
  font-weight: 400;
  letter-spacing: -0.01em;
}

.card-heading p {
  margin: 3px 0 0;
  color: #92968f;
  font-size: 9px;
}

.open-mark {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  border: 1px solid var(--soft-line);
  border-radius: 50%;
  color: #9b9f99;
  transition:
    all 180ms ease;
}

.inspiration-card:hover .open-mark {
  border-color: var(--ink);
  color: #fff;
  background: var(--ink);
  transform: rotate(8deg);
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 12px;
}

@media (max-width: 700px) {
  .card-visual {
    height: 168px;
  }
}
</style>
