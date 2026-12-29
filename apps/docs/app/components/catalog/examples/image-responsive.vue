<script setup lang="ts">
import { computed, ref } from 'vue'
import Example from '../sources/image-responsive.vue'

const shown = ref<string>()
const file = computed(() => shown.value?.split('/').at(-1))
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="32rem">
    <Example v-model:shown="shown" />
    <template #footer>
      <output>{{ file ? `브라우저가 고른 파일: ${file}` : '사진을 불러오는 중입니다.' }}</output>
    </template>
  </InternalExample>
</template>
