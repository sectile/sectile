<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from "vue";
import Example from "../sources/chart-entrance.vue";

const delayed = ref(true);
const scrollport = useTemplateRef<HTMLDivElement>("scrollport");

function scrollChart(partial: boolean) {
  const element = scrollport.value;
  if (!element) return;
  const maxScrollTop = element.scrollHeight - element.clientHeight;
  element.scrollTop = partial ? maxScrollTop : maxScrollTop / 2;
}

onMounted(() => scrollChart(false));
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="delayed" label="600ms 지연" size="sm" variant="outline" />
      <UIButton size="sm" variant="outline" @click="scrollChart(true)">플롯 일부 보기</UIButton>
      <UIButton size="sm" variant="outline" @click="scrollChart(false)">플롯 전체 보기</UIButton>
    </template>
    <div ref="scrollport" class="chart-motion-scroll" role="region" aria-label="차트 스크롤 영역" tabindex="0">
      <Example :delay="delayed ? 600 : 0" />
    </div>
  </PlaygroundExample>
</template>

<style scoped>
.chart-motion-scroll {
  block-size: 24rem;
  overflow: auto;
}

.chart-motion-scroll::before,
.chart-motion-scroll::after {
  content: "";
  display: block;
  block-size: 14rem;
}
</style>
