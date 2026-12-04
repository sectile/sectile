<script setup lang="ts">
import { ref, shallowRef } from "vue";
import Example from "../sources/virtualizer-overscan.vue";

const counts = shallowRef({ visible: 0, mounted: 0 });

const overscan = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="overscan" variant="outline" size="sm" label="준비 범위 확장" />
    </template>
    <Example v-model:overscan="overscan" v-model:counts="counts" />
    <template #footer>
      <output>보이는 셀 {{ counts.visible }}개, 준비한 셀 {{ counts.mounted }}개</output>
    </template>
  </PlaygroundExample>
</template>
