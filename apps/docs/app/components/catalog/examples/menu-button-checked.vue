<script setup lang="ts">
import { computed, ref } from 'vue'
import Example from '../sources/menu-button-checked.vue'

const sizeNames: Record<string, string> = { small: '작게', medium: '보통', large: '크게' }
const names = ref(true)
const dates = ref(false)
const size = ref('medium')
const shown = computed(() => [names.value && '사진 이름', dates.value && '촬영 날짜'].filter(Boolean).join(', ') || '없음')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:names="names" v-model:dates="dates" v-model:size="size" />
    <template #footer>
      <output>표시 정보: {{ shown }}, 사진 크기: {{ sizeNames[size] }}</output>
    </template>
  </InternalExample>
</template>
