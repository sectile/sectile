<script lang="ts">
const defaultCache = () => new Map<number, string>();
</script>

<script setup lang="ts">
import { useComponentTransition } from "@connextable/ui";
import { onScopeDispose, useTemplateRef, watch } from "vue";

const total = 10_000;

const pageSize = 50;

const ids = Array.from({ length: total }, (_, index) => index + 1);

const cache = defineModel<ReturnType<typeof defaultCache>>("cache", { default: defaultCache });

const pending = new Map<number, ReturnType<typeof setTimeout>>();

const list = useTemplateRef("list");

const services = ["검색 요청", "문서 게시", "파일 변환", "알림 발송"];

function loadRange(visibleIDs: readonly number[]) {
  const pages = new Set(visibleIDs.map(id => Math.floor((id - 1) / pageSize)));
  for (const page of pages) {
    const start = page * pageSize + 1;
    if (pending.has(page) || cache.value.has(start)) continue;
    pending.set(page, setTimeout(() => {
      const next = new Map(cache.value);
      for (let id = start; id < start + pageSize; id++) next.set(id, services[id % services.length]!);
      cache.value = next;
      pending.delete(page);
    }, 520));
  }
}

onScopeDispose(() => pending.forEach(timer => clearTimeout(timer)));

const { latest, transition } = useComponentTransition("VirtualList", "plan");

watch(latest, change => {
  if (!change) return;
  const { placements } = change.current;
  const visibleIDs = placements.filter(item => item.visible).map(item => Number(item.id));
  loadRange(visibleIDs);
}, { flush: "sync" });
</script>

<template>
  <div class="example-surface__bar">
    <strong>가상 소스 10,000건</strong>
    <UIButton size="sm" variant="outline" @click="list?.scrollToID(9001, 'start')">9,001번으로 이동</UIButton>
  </div>
  <UIVirtualList ref="list" :items="ids" :get-i-d="id => id" :item-size="46" defer-initial-layout
    aria-label="범위별로 받아 오는 서비스 기록" :transition>
    <template #item="{ value }">
      <strong v-if="cache.has(value)" class="example-label__name">{{ `#${value} ${cache.get(value)}` }}</strong>
      <template v-else><UISpinner /> <span>#{{ value }} 불러오는 중</span></template>
    </template>
  </UIVirtualList>
</template>

<style scoped>
.example-label {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
}

.example-label__icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  inline-size: 1.75rem;
  aspect-ratio: 1;
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-accent);
}

.example-label__icon > svg {
  inline-size: 1rem;
  block-size: 1rem;
  stroke-width: 2;
}

.example-label__text {
  display: grid;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

:where(.example-label strong, .example-label__name) {
  font-weight: 650;
}

.example-label__detail {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}
</style>

<style scoped>
.example-surface {
  --example-surface-padding: var(--ui-space-sm);
  --example-surface-radius: var(--ui-radius-lg);
  --example-inner-radius: max(0px, calc(var(--example-surface-radius) - 1px - var(--example-surface-padding)));
  --ui-tabular-radius: var(--example-inner-radius);
  --ui-virtual-radius: var(--example-inner-radius);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--ui-color-surface-readonly);
}

.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  min-block-size: var(--ui-control-height-small);
  padding-inline: var(--ui-space-xs);
  font-size: var(--ui-font-size-body-sm);
}

.example-surface__bar > output {
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>
