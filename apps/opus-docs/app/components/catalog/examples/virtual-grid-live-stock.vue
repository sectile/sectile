<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { computed, ref } from "vue";
import { Package } from "@lucide/vue";

const initial = Array.from({ length: 320 }, (_, index) => ({
  id: index + 1, name: ["라벨 롤", "유리 물병", "접이식 박스", "휴대용 조명"][index % 4]!,
  stock: 6 + (17 * index) % 89,
}));
const levels = ref(initial);
const ordered = computed(() => [...levels.value].sort((a, b) => a.stock - b.stock));
const incoming = ref(0);

function itemAttributes(item: typeof initial[number]) {
  return { "data-ui-virtual-current": item.id === incoming.value || undefined };
}

const receiveShipmentHandlers = defineComponentHandlers("Button", {
  onClick() {
    const first = ordered.value[0]!;
    levels.value = levels.value.map(item => item.id === first.id ? { ...item, stock: item.stock + 18 } : item);
    incoming.value = first.id;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="example-surface__bar">
      <strong>재고가 적은 품목부터</strong>
      <UIButton size="sm" variant="outline" v-bind="receiveShipmentHandlers">첫 품목에 18개 입고</UIButton>
    </div>
    <UIVirtualGrid :items="ordered" :get-i-d="item => item.id"
      :min-lane-size="139" :max-lanes="5" :lane-gap="8"
      :item-size="96" :row-gap="8"
      :item-attributes="itemAttributes"
      data-ui-virtual-layout-motion aria-label="재고 순으로 정렬한 품목">
      <template #item="{ value }">
        <span class="example-label">
          <span class="example-label__icon" aria-hidden="true"><Package /></span>
          <span class="example-label__text">
            <strong>{{ value.name }}</strong>
            <span class="example-label__detail">{{ `품목 #${value.id}` }}</span>
          </span>
        </span>
        <div><UIBadge :tone="value.stock < 12 ? 'warning' : 'success'">{{ value.stock }}개</UIBadge></div>
      </template>
    </UIVirtualGrid>
    <template #footer><output aria-live="polite">{{ incoming ? `품목 #${incoming}에 18개 입고됨` : `품목 ${initial.length}개` }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-label.css" />
<style scoped src="../example-surface.css" />
