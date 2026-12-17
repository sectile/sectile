<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/meter-group-threshold.vue'

const mediaGrown = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <template #header>
      <UISwitch v-model="mediaGrown" variant="outline" size="sm" label="미디어 사용량 증가" />
    </template>
    <Example :media-grown />
  </InternalExample>
</template>
