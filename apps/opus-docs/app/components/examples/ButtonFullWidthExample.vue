<script setup lang="ts">
import { ref } from "vue";
import Example from "./ButtonFullWidthExampleDemo.vue";
import source from "./ButtonFullWidthExampleDemo.vue?example-code&raw";

const block = ref(true);
</script>

<template>
  <PlaygroundExample id="button-full-width" title="너비 채우기" description="block을 켜면 버튼이 부모 요소의 너비를 채웁니다. 링크 버튼에도 적용됩니다." :source="source">
    <template #header>
      <UISwitch variant="outline" v-model="block" label="block" size="sm" />
    </template>
    <Example v-model:block="block" />
  </PlaygroundExample>
</template>
