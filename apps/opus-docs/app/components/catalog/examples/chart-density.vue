<script setup lang="ts">
import { shallowRef } from "vue";
import Example, { callCount } from "../sources/chart-density.vue";

const drawn = shallowRef<Partial<Record<"raw" | "density", number>>>({});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" wide>
    <Example v-model:drawn="drawn" />
    <template #footer>
      <output v-if="drawn.raw !== undefined && drawn.density !== undefined" aria-live="off">
        {{ callCount }}개 표본을 개별 관측점 {{ drawn.raw }}개와 밀도 집계 원 {{ drawn.density }}개로 각각 표시합니다.
      </output>
    </template>
  </PlaygroundExample>
</template>
