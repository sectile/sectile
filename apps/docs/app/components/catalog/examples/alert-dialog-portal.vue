<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/alert-dialog-portal.vue'

const portal = ref(true)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="portal" variant="outline" size="sm" label="페이지 포털 사용" />
    </template>
    <Example :portal />
    <template #footer>
      <output>{{ portal ? "확인 창이 페이지 전체 위에 표시됩니다" : "확인 창이 테두리 안에만 표시되어 밖으로 나가지 못합니다" }}</output>
    </template>
  </InternalExample>
</template>
