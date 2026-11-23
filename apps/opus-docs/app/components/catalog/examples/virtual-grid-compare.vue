<script setup lang="ts">
import { computed, ref } from "vue";
import { Package } from "@lucide/vue";
import { UIButton, UIToggleButton, UIVirtualGrid } from "@connextable/ui";

const items = Array.from({ length: 400 }, (_, index) => ({
  id: index + 1, label: `자재 ${index + 1}`, weight: 20 + index % 41,
}));
const chosen = ref<number[]>([]);
const total = computed(() => chosen.value.reduce((sum, id) => sum + items[id - 1]!.weight, 0));

function toggle(id: number) {
  chosen.value = chosen.value.includes(id) ? chosen.value.filter(value => value !== id) : [...chosen.value, id];
}
</script>

<template>
  <div class="example-surface">
    <div class="example-surface__bar"><strong>출고 자재</strong></div>
    <UIVirtualGrid :items="items" :get-i-d="item => item.id"
      :lane-policy="{ kind: 'responsive', minExtent: 145, gap: 8, maxCount: 5 }"
      :size-policy="{ kind: 'fixed', extent: 67 }" :row-gap="8"
      :item-attributes="item => ({ 'data-ui-virtual-current': chosen.includes(item.id) || undefined })"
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
    <div class="example-surface__bar">
      <output aria-live="polite">{{ chosen.length }}개 선택, 합계 {{ total }}g</output>
      <UIButton variant="outline" size="sm" :disabled="chosen.length === 0" @click="chosen = []">선택 지우기</UIButton>
    </div>
  </div>
</template>

<style scoped src="../example-label.css" />
<style scoped src="../example-surface.css" />
