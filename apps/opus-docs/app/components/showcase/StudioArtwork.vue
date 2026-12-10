<script setup lang="ts">
import { posterElementLabels, type PosterContent, type PosterElement } from "./poster-studio-data";

defineProps<{ content: PosterContent; selectable?: boolean; selected?: PosterElement | null }>();
const emit = defineEmits<{ select: [element: PosterElement | null] }>();
</script>

<template>
  <article class="studio-artwork" :data-palette="content.palette"
    :data-dense="content.title.trim().length > 12 || content.subtitle.trim().length > 38 || undefined"
    :aria-label="content.title.trim() || '제목 없는 시안'" @click.self="selectable && emit('select', null)">
    <p class="studio-artwork__venue">모루 아트홀</p>
    <div class="studio-artwork__title">
      <UIPrimitive :as="selectable ? 'button' : 'span'" class="studio-artwork__element studio-artwork__headline"
        :type="selectable ? 'button' : undefined" :data-object="selectable ? 'title' : undefined"
        :aria-label="selectable ? posterElementLabels.title : undefined" :aria-pressed="selectable ? selected === 'title' : undefined"
        @click="selectable && emit('select', 'title')">
        {{ content.title.trim() || '제목 없음' }}
      </UIPrimitive>
      <UIPrimitive v-if="selectable || content.subtitle.trim()" :as="selectable ? 'button' : 'span'"
        class="studio-artwork__element studio-artwork__subtitle" :type="selectable ? 'button' : undefined"
        :data-object="selectable ? 'subtitle' : undefined" :aria-label="selectable ? posterElementLabels.subtitle : undefined"
        :aria-pressed="selectable ? selected === 'subtitle' : undefined" @click="selectable && emit('select', 'subtitle')">
        {{ content.subtitle.trim() || '소개 문구 추가' }}
      </UIPrimitive>
    </div>
    <div class="studio-artwork__orbit" aria-hidden="true" />
    <footer class="studio-artwork__date">
      <time datetime="2026-12-12T19:30:00+09:00">12.12 SAT 19:30</time>
      <span>서울 성수동</span>
    </footer>
  </article>
</template>

<style scoped>
.studio-artwork {
  --poster-paper: #192442;
  --poster-ink: #fff6e2;
  --poster-accent: #d4ed85;

  container: studio-artwork / inline-size;
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  inline-size: 100%;
  block-size: 100%;
  overflow: hidden;
  padding: 7%;
  background: var(--poster-paper);
  color: var(--poster-ink);
  font-family: var(--ui-font-sans);
  text-align: start;
  overflow-wrap: anywhere;
}

.studio-artwork[data-palette="apricot"] {
  --poster-paper: #ffb487;
  --poster-ink: #40221d;
  --poster-accent: #ad3e30;
}

.studio-artwork[data-palette="pine"] {
  --poster-paper: #e0e9d8;
  --poster-ink: #153d35;
  --poster-accent: #3d7366;
}

.studio-artwork__venue {
  margin: 0;
  font-size: 4.8cqi;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.studio-artwork__title { margin-block-start: 12%; }
.studio-artwork__element {
  display: block;
  max-inline-size: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: start;
  overflow-wrap: anywhere;
}

button.studio-artwork__element { cursor: pointer; }
button.studio-artwork__element:is(:focus-visible, [aria-pressed="true"]) {
  outline: 1px solid var(--poster-accent);
  outline-offset: 0.2em;
}

@media (hover: hover) {
  button.studio-artwork__element:hover:not([aria-pressed="true"]) {
    outline: 1px dashed var(--poster-accent);
    outline-offset: 0.2em;
  }
}

.studio-artwork__headline { font-size: 13.8cqi; font-weight: 700; letter-spacing: -0.075em; line-height: 1.02; }
.studio-artwork__subtitle { margin-block-start: 0.6em; font-size: 4.6cqi; line-height: 1.4; }
.studio-artwork[data-dense] .studio-artwork__title { margin-block-start: 8%; }
.studio-artwork[data-dense] .studio-artwork__headline { font-size: 10.5cqi; }
.studio-artwork[data-dense] .studio-artwork__subtitle { font-size: 4.2cqi; }

.studio-artwork__orbit {
  z-index: -1;
  position: absolute;
  inset-inline-end: -16%;
  inset-block-end: 3%;
  inline-size: 76%;
  aspect-ratio: 1;
  border: 1px solid var(--poster-accent);
  border-radius: 50%;
  background: repeating-radial-gradient(circle at 50% 50%, transparent 0 8%, var(--poster-accent) 8.3% 8.8%, transparent 9.2% 12%);
  opacity: 0.55;
}

.studio-artwork__date {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.25em 0.75em;
  margin-block-start: auto;
  padding-block-start: 5%;
  border-block-start: 1px solid currentColor;
  font-size: 4.3cqi;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
