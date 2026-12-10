<script setup lang="ts">
import { computed, shallowRef } from "vue";
import Example from "./sources/copy-to-clipboard.vue";

const result = shallowRef<ExampleResult>();

const status = computed(() => result.value?.status ?? "idle");

const copied = computed(() => result.value?.copied ?? false);

type ExampleResult = { status: "idle" | "pending" | "copied" | "failed"; copied: boolean };
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:result="result" />
    <template #footer>
        <output>{{ copied ? "주문번호를 복사했습니다." : status === "failed" ? "복사에 실패했습니다. 번호를 직접 복사해 주세요." : "" }}</output>
      </template>
  </PlaygroundExample>
</template>
