<script setup lang="ts">
import { ref } from 'vue'
import Example, { recordOf } from '../sources/virtual-list-prepend.vue'

const olderCount = ref(0)

const firstVisible = ref<string | number>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:older-count="olderCount" v-model:first-visible="firstVisible" />
    <template #footer>
      <output aria-live="off">화면 첫 기록 {{ firstVisible === undefined ? "준비 중" : recordOf(Number(firstVisible)).time }}, 앞에서 추가한 기록 {{ olderCount }}개</output>
    </template>
  </InternalExample>
</template>
