<script lang="ts">
export const rowCount = 50_000;

export const number = new Intl.NumberFormat("ko-KR");
</script>

<script setup lang="ts">
import { useComponentTransition } from "@connextable/ui";
import { ref, watch } from "vue";

const rows = Array.from({ length: rowCount }, (_, index) => index + 1);

const visible = ref({ first: 1, last: 1, rendered: 0 });

const changes = ["문서 게시", "담당자 변경", "검토 완료", "일정 등록"];

const { latest, transition } = useComponentTransition("VirtualList", "plan");

watch(latest, change => {
  if (!change) return;
  const { placements } = change.current;
  const onScreen = placements.filter(item => item.visible);
  if (!onScreen.length) return;
  visible.value = {
    first: Number(onScreen[0]?.id),
    last: Number(onScreen.at(-1)?.id),
    rendered: placements.length,
  };
}, { flush: "sync" });
</script>

<template>
  <div class="example-surface">
    <UIVirtualList
      :items="rows"
      :get-i-d="id => id"
      :item-size="48"
      :overscan="84"
      role="region"
      tabindex="0"
      aria-label="변경 기록 5만 건"
      :transition
    >
      <template #item="{ value }">
        <span class="activity-row">
          <strong class="example-label__name">{{ changes[(value - 1) % changes.length]! }}</strong>
          <span class="activity-row__number">#{{ number.format(value) }}</span>
        </span>
      </template>
    </UIVirtualList>
  </div>
</template>

<style scoped>
.activity-row {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm);
}

.activity-row__number {
  color: var(--ui-color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>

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
