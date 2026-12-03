<script setup lang="ts">
import { computed, ref } from "vue";

const outsideOptimum = ref(false);
const value = computed(() => outsideOptimum.value ? 80 : 25);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="outsideOptimum" variant="outline" size="sm" label="권장 범위 밖 측정값" />
    </template>
    <UIMeter :value="value" :min="0" :max="100" :optimum="25" :low="40" :high="70" label="요청 대기 시간">
      <template #footer="{ zone }">
        <output>{{ zone === "optimum" ? "권장 구간" : zone === "suboptimal" ? "주의 구간" : "권장 범위 밖" }}</output>
      </template>
    </UIMeter>
  </PlaygroundExample>
</template>
