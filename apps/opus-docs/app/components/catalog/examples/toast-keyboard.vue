<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/toast-keyboard.vue";

const closeOnEscape = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="closeOnEscape" variant="outline" size="sm">
        <template #label><kbd>Escape</kbd>로 닫기</template>
      </UISwitch>
    </template>
    <Example v-model:close-on-escape="closeOnEscape" />
  </PlaygroundExample>
</template>
