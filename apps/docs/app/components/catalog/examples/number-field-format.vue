<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/number-field-format.vue'

const locales = [
  { value: 'ko-KR', label: '한국어(대한민국)' },
  { value: 'de-DE', label: '독일어(독일)' },
  { value: 'en-IN', label: '영어(인도)' },
]

const locale = ref<string | null>('ko-KR')
const fee = ref<string | null>('1250000')
const distance = ref<string | null>('42.195')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelID }" label="locale">
        <UISelect v-model="locale" :options="locales" size="sm" :aria-labelledby="labelID" />
      </InternalExampleControl>
    </template>
    <Example v-model:fee="fee" v-model:distance="distance" :locale="locale ?? undefined" />
    <template #footer>
      <output>모델 값: 참가비 <strong>{{ fee ?? "없음" }}</strong>, 거리 <strong>{{ distance ?? "없음" }}</strong></output>
    </template>
  </InternalExample>
</template>
