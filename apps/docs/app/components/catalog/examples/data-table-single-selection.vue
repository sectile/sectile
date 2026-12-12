<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-table-single-selection.vue'

const chosen = ref<string>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:chosen="chosen" />
    <template #footer>
      <output aria-live="polite">{{ chosen ? `${chosen}으로 발급합니다` : '선택한 회원 유형이 없습니다' }}</output>
    </template>
  </InternalExample>
</template>
