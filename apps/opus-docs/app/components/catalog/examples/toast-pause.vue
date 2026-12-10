<script setup lang="ts">
import { computed, shallowRef } from "vue";
import Example from "../sources/toast-pause.vue";

const result = shallowRef<ExampleResult>();

const count = computed(() => result.value?.count ?? 0);

const paused = computed(() => result.value?.paused ?? false);

type ExampleResult = { count: number; paused: boolean };
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:result="result" />
    <template #footer>
        <output><template v-if="count">{{ paused ? "자동 닫힘 일시 정지" : "자동 닫힘 진행 중" }}</template></output>
      </template>
  </PlaygroundExample>
</template>
