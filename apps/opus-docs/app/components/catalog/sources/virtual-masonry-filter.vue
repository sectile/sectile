<script lang="ts">
import { computed } from "vue";
import { NotebookPen } from "@lucide/vue";

export const noteCount = 210;
</script>

<script setup lang="ts">
import { watch } from "vue";
const kinds = ["검토", "인터뷰", "현장 기록"] as const;

const selected = defineModel<(typeof kinds)[number]>("selected");

const notes = [
  "첫 화면에서 현재 작업의 상태와 다음 동작을 바로 찾을 수 있었다.",
  "두 번째 참가자는 안내가 짧아서 좋다고 했다. 세 번째 참가자는 목록에서 현재 상태를 먼저 보고 싶다고 답했다.",
  "좁은 화면에서 필터 영역이 한 줄씩 접히는지 확인했다.",
  "변경 전에 저장한 값을 복구했다. 스크롤을 다시 올리지 않고 다음 기록을 읽을 수 있었다.",
];

const items = Array.from({ length: noteCount }, (_, index) => ({
  id: index + 1, kind: kinds[index % kinds.length]!, note: notes[index % notes.length]!,
}));

const shown = computed(() => selected.value ? items.filter(item => item.kind === selected.value) : items);

const visibleCount = defineModel<number>("visibleCount", { default: noteCount });

watch(shown, notes => { visibleCount.value = notes.length; });
</script>

<template>
  <div class="example-surface__bar">
    <UIToggleButton size="sm" variant="ghost" :model-value="selected === undefined" @update:model-value="selected = undefined">전체</UIToggleButton>
    <UIToggleButton v-for="kind in kinds" :key="kind" size="sm" variant="ghost" :model-value="selected === kind" @update:model-value="selected = kind">{{ kind }}</UIToggleButton>
  </div>
  <UIVirtualMasonry :items="shown" :get-i-d="item => item.id"
    :initial-viewport="{ x: 0, y: 0, width: 400, height: 288 }"
    :min-lane-size="165" :max-lanes="4" :lane-gap="8" :item-gap="8"
    data-ui-virtual-layout-motion aria-label="분류별 조사 메모">
    <template #item="{ value }">
      <span class="example-label">
        <span class="example-label__icon" aria-hidden="true"><NotebookPen /></span>
        <span class="example-label__text">
          <strong>{{ value.kind }}</strong>
          <span class="example-label__detail">{{ `메모 #${value.id}` }}</span>
        </span>
      </span>
      <p>{{ value.note }}</p>
    </template>
  </UIVirtualMasonry>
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
