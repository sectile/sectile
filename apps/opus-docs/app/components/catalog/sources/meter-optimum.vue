<script setup lang="ts">
import { computed } from "vue";

const outsideOptimum = defineModel<boolean>("outsideOptimum", { default: false });

const value = computed(() => outsideOptimum.value ? 80 : 25);
</script>

<template>
  <UIMeter :value="value" :min="0" :max="100" :optimum="25" :low="40" :high="70" label="요청 대기 시간">
    <template #footer="{ zone }">
      <output>{{ zone === "optimum" ? "권장 구간" : zone === "suboptimal" ? "주의 구간" : "권장 범위 밖" }}</output>
    </template>
  </UIMeter>
</template>
