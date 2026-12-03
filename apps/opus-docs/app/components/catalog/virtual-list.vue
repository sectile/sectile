<script setup lang="ts">
import { useComponentTransition } from "@connextable/ui";
import { ref, watch } from "vue";

const rows = Array.from({ length: 50_000 }, (_, index) => index + 1);
const visible = ref({ first: 1, last: 1, rendered: 0 });
const number = new Intl.NumberFormat("ko-KR");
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
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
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
    <template #footer>
      <output>전체 {{ number.format(rows.length) }}건 중 {{ number.format(visible.first) }}–{{ number.format(visible.last) }}번 표시, DOM {{ visible.rendered }}행 렌더링</output>
    </template>
  </PlaygroundExample>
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

<style scoped src="./example-label.css" />
<style scoped src="./example-surface.css" />
