<script setup lang="ts">
import { computed } from "vue";
import { CalendarClock } from "@lucide/vue";

const delayed = defineModel<boolean>("delayed", { default: false });

const tracks = ["정기 백업", "품질 검사", "스테이징 배포", "데이터 검증"];

const jobs = Array.from({ length: 128 }, (_, index) => ({
  id: index + 1, label: tracks[index % 4]!, lane: index % 4,
  start: 10 + Math.floor(index / 4) * 160 + (index % 4) * 16,
  duration: 94 + index % 4 * 12,
}));

const rect = computed(() => {
  const shift = delayed.value ? 88 : 0;
  return (job: typeof jobs[number]) => ({
    x: job.start + (job.lane === 1 ? shift : 0), y: 10 + job.lane * 63,
    width: job.duration, height: 51,
  });
});
</script>

<template>
  <UIVirtualSpatial :items="jobs" :get-i-d="job => job.id" :get-rect="rect" size-ownership="declared"
    :item-attributes="job => ({ 'data-ui-virtual-current': job.lane === 1 || undefined })"
    data-ui-virtual-layout-motion aria-label="작업 시작 시각과 지속 시간">
    <template #item="{ value }">
      <span class="example-label">
        <span class="example-label__icon" aria-hidden="true"><CalendarClock /></span>
        <strong>{{ value.label }}</strong>
      </span>
    </template>
  </UIVirtualSpatial>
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
