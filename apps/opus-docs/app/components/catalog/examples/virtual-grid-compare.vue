<script setup lang="ts">
import { computed, ref } from "vue";
import { Package } from "@lucide/vue";

const items = Array.from({ length: 400 }, (_, index) => ({
  id: index + 1, label: `자재 ${index + 1}`, weight: 20 + index % 41,
}));
const chosen = ref<number[]>([]);
const total = computed(() => chosen.value.reduce((sum, id) => sum + items[id - 1]!.weight, 0));

function itemAttributes(item: typeof items[number]) {
  return { "data-ui-virtual-current": chosen.value.includes(item.id) || undefined };
}

function toggle(id: number) {
  chosen.value = chosen.value.includes(id) ? chosen.value.filter(value => value !== id) : [...chosen.value, id];
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="example-surface__bar"><strong>출고 자재</strong></div>
    <UIVirtualGrid :items="items" :get-i-d="item => item.id"
      :min-lane-size="145" :max-lanes="5" :lane-gap="8"
      :item-size="67" :row-gap="8"
      :item-attributes="itemAttributes"
      aria-label="무게를 비교할 자재">
      <template #item="{ value }">
        <UIToggleButton variant="ghost" size="sm" :model-value="chosen.includes(value.id)" @update:model-value="toggle(value.id)">
          <span class="example-label">
            <span class="example-label__icon" aria-hidden="true"><Package /></span>
            <span class="example-label__text">
              <strong>{{ value.label }}</strong>
              <span class="example-label__detail">{{ `${value.weight}g` }}</span>
            </span>
          </span>
        </UIToggleButton>
      </template>
    </UIVirtualGrid>
    <UIButton variant="outline" size="sm" :disabled="chosen.length === 0" @click="chosen = []">선택 지우기</UIButton>
    <template #footer><output aria-live="polite">{{ chosen.length }}개 선택, 합계 {{ total }}g</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-label.css" />
<style scoped src="../example-surface.css" />
