<script setup lang="ts">
import { UIListbox } from "@connextable/ui";
import { ref } from "vue";

const channels = ["이메일", "문자", "푸시"];
const selected = ref<string | readonly string[]>([]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div>
      <UIListbox v-model="selected" :items="channels" selection-mode="multiple" label="알림 수단" clearable />
    </div>
    <template #footer>
      <output>선택 {{ (typeof selected === "string" ? selected : selected.join(", ")) || "없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
