<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/virtual-list-chat.vue";

const atLatest = ref(false);

const unread = ref(0);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:unread="unread" v-model:at-latest="atLatest" />
    <template #footer>
      <output aria-live="polite">{{ unread ? `새 메시지 ${unread}개` : atLatest ? '최신 메시지를 보고 있음' : '이전 메시지를 보고 있음' }}</output>
    </template>
  </PlaygroundExample>
</template>
