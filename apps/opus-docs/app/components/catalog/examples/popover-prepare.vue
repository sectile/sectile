<script setup lang="ts">
import { useOverlay } from "@connextable/ui";

const popover = useOverlay({
  triggerInput: () => undefined,
  async load(_input, { signal }) {
    await new Promise(resolve => setTimeout(resolve, 650));
    signal.throwIfAborted();
    return { contact: "서비스 운영팀", email: "ops@example.com" };
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIPopover :controller="popover" title="서비스 문의" trigger-label="문의처 보기">
      <template #body="{ data }">
        <p>{{ data.contact }}</p>
        <a :href="`mailto:${data.email}`">{{ data.email }}</a>
      </template>
    </UIPopover>
  </PlaygroundExample>
</template>
