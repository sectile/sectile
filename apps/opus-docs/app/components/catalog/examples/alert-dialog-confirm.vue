<script setup lang="ts">
import Example from "../sources/alert-dialog-confirm.vue";

const archived = defineModel<boolean>("archived", { default: false });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:archived="archived" />
    <template #footer>
      <output>{{ archived ? '보관함에 있습니다.' : '활성 목록에 있습니다.' }}</output>
    </template>
  </PlaygroundExample>
</template>
