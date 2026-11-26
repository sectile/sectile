<script setup lang="ts">
import type { ScrollAreaController } from "@connextable/ui";
import { ref, useTemplateRef } from "vue";

const selected = ref(12);
const rows = useTemplateRef<HTMLElement[]>("row");

function selectMonth(month: number, scrollToElement: ScrollAreaController["scrollToElement"]) {
  selected.value = month;
  scrollToElement(rows.value?.[month - 1] ?? null, { axis: "vertical", align: "center" });
}
</script>

<template>
  <UIScrollArea label="월별 점검 목록" style="--ui-scroll-area-max-height: 12rem">
    <template #default="{ scrollToElement }">
      <ol>
        <li v-for="month in 12" :key="month" ref="row">
          <UIToggleButton size="sm" :variant="month === selected ? 'soft' : 'ghost'" :model-value="month === selected"
            @update:model-value="selectMonth(month, scrollToElement)">
            {{ month }}월 점검
          </UIToggleButton>
        </li>
      </ol>
    </template>
    <template #controls="{ scrollToElement }">
      <UIButton size="sm" variant="outline"
        @click="scrollToElement(rows?.[selected - 1] ?? null, { axis: 'vertical', align: 'center' })">선택한 달로 이동</UIButton>
    </template>
  </UIScrollArea>
</template>
