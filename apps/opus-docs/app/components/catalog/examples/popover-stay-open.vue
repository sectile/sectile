<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/popover-stay-open.vue";

const closeOnOutside = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="closeOnOutside" variant="outline" size="sm" label="바깥 클릭으로 닫기" />
    </template>
    <Example v-model:close-on-outside="closeOnOutside" />
  </PlaygroundExample>
</template>
