<script setup lang="ts">

import { ref } from 'vue'

const size = ref('34')
const sources = {
  'App.vue': `<script setup lang="ts">
const release = 'stable'
<\/script>

<template>
  <ReleaseCard :channel="release" />
</template>`,
  'tokens.ts': `export const tokens = {
  gap: '0.75rem',
  radius: '0.5rem',
}`,
}
const selected = ref<keyof typeof sources>('App.vue')
</script>

<template>
  <UIWindowSplitter v-model="size" class="split-example" orientation="horizontal" :min="22" :max="72" label="프로젝트와 편집기 너비 조정">
    <template #before>
      <header class="split-example__header"><strong>프로젝트</strong></header>
      <div class="split-example__files">
        <span class="split-example__folder">src</span>
        <UIToggleButton
          v-for="(_, file) in sources"
          :key="file"
          size="sm"
          variant="ghost"
          layout="navigation"
          :model-value="selected === file"
          @update:model-value="selected = file"
        >{{ file }}</UIToggleButton>
      </div>
    </template>
    <template #after>
      <header class="split-example__header"><strong>{{ selected }}</strong><small>읽기 전용</small></header>
      <slot name="source" :filename="selected" :code="sources[selected]">
        <pre tabindex="0" :aria-label="`${selected} 소스`"><code>{{ sources[selected] }}</code></pre>
      </slot>
    </template>
  </UIWindowSplitter>
</template>

<style scoped>
.split-example {
  inline-size: 100%;
  min-block-size: 13rem;
}

.split-example__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-xs) var(--opus-space-sm);
  min-block-size: 2.75rem;
  padding: var(--opus-space-xs) var(--opus-space-md);
  border-block-end: 1px solid var(--opus-color-divider);
  font-size: var(--opus-font-size-body-sm);
  overflow-wrap: anywhere;
}

.split-example__header small,
.split-example__folder {
  color: var(--opus-color-text-muted);
}

.split-example__files {
  display: grid;
  gap: var(--opus-space-2xs);
  padding: var(--opus-space-sm);
}

.split-example__folder {
  padding: var(--opus-space-xs);
  font-size: var(--opus-font-size-body-sm);
  text-align: start;
  overflow-wrap: anywhere;
}

.split-example pre {
  margin: 0;
  padding: var(--opus-space-md);
  font: 400 var(--opus-font-size-metadata)/1.65 var(--opus-font-mono);
}
</style>
