<script setup lang="ts">
import { ref } from 'vue'
import Example, { directions } from '../sources/toast-swipe.vue'

const selected = ref<string | null>('right')

const longerSwipe = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelId }" label="스와이프 방향">
        <UISelect v-model="selected" :options="directions" size="sm" :aria-labelledby="labelId" />
      </InternalExampleControl>
      <UISwitch v-model="longerSwipe" variant="outline" size="sm" label="닫기 거리 80px" />
    </template>
    <Example v-model:selected="selected" v-model:longer-swipe="longerSwipe" />
  </InternalExample>
</template>
