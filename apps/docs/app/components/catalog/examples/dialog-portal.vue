<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/dialog-portal.vue'

const usePortal = ref(true)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="usePortal" variant="outline" size="sm" label="페이지 포털 사용" />
    </template>
    <Example :use-portal />
    <template #footer>
      <output>{{ usePortal ? "대화상자가 페이지 전체 위에 표시됩니다" : "대화상자가 테두리 안에만 표시되어 밖으로 나가지 못합니다" }}</output>
    </template>
  </InternalExample>
</template>
