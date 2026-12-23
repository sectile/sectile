<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/popover-sheet.vue'

const wide = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="wide" variant="outline" size="sm" label="넓은 화면도 좁은 화면으로 보기" />
    </template>
    <Example :narrow="wide ? '200rem' : undefined" />
  </InternalExample>
</template>
