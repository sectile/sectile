<script setup lang="ts">
import { ref } from "vue";
import Example, { channels } from "./sources/checkbox-group.vue";

const selected = ref<readonly string[]>(["sms"]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model="selected" />
    <template #footer>
      <output>{{ channels.filter(channel => selected.includes(channel.value)).map(channel => channel.label).join(", ") || "선택 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
