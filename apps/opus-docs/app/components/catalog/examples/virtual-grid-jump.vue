<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { nextTick, ref } from "vue";

const grid = ref<{ scrollToID(id: number, alignment: "start"): unknown } | null>(null);
const narrow = ref(false);
const titles = Array.from({ length: 100 }, (_, index) => index + 1);
const firstVisible = ref<string | number>();
const gridHandlers = defineComponentHandlers("VirtualGrid", {
  "onChange:plan"({ current: { placements } }) {
    firstVisible.value = placements.find(item => item.visible)?.id;
  },
});

const showItemHandlers = defineComponentHandlers("Button", {
  async onClick() {
    narrow.value = true;
    await nextTick();
    grid.value?.scrollToID(75, "start");
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="jump-to-item">
      <UIButton class="jump-to-item__action" size="sm" variant="outline" v-bind="showItemHandlers">두 열에서 75번으로 이동</UIButton>
      <UIVirtualGrid
        ref="grid"
        :items="titles"
        :get-i-d="id => id"
        :lanes="narrow ? 2 : 4" :lane-gap="8"
        :item-size="44"
        :row-gap="8"
        aria-label="샘플 목록"
        v-bind="gridHandlers"
      >
        <template #item="{ value }">샘플 {{ value }}</template>
      </UIVirtualGrid>
    </div>
    <template #footer>
      <output>화면 첫 항목 {{ firstVisible ?? "준비 중" }}</output>
    </template>
  </PlaygroundExample>
</template>

<style scoped>
.jump-to-item {
  display: grid;
  gap: var(--ui-space-sm);
  inline-size: 100%;
}

.jump-to-item__action {
  justify-self: end;
}
</style>
