<script setup lang="ts">
import { computed, ref } from 'vue'
import Example from '../sources/url-field-schemes.vue'

const choices = [
  { value: 'https', label: 'https만' },
  { value: 'both', label: 'http와 https' },
]

const choice = ref<string | null>('https')

const schemes = computed(() => choice.value === 'both' ? ['http', 'https'] : ['https'])

const issue = ref<string | null>(null)

const result = ref('')

const issueLabels: Readonly<Record<string, string>> = {
  'missing': '비어 있음',
  'type-mismatch': '주소 형식이 아님',
  'scheme-not-allowed': '허용하지 않는 프로토콜',
  'too-short': '너무 짧음',
  'too-long': '너무 김',
  'pattern-mismatch': '요청한 형식과 다름',
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <template #header>
      <InternalExampleControl v-slot="{ labelID }" label="schemes">
        <UISelect v-model="choice" :options="choices" size="sm" :aria-labelledby="labelID" />
      </InternalExampleControl>
    </template>
    <Example v-model:issue="issue" v-model:result="result" :schemes />
    <template #footer>
      <output>
        입력 문제 <strong>{{ issue ? (issueLabels[issue] ?? issue) : "없음" }}</strong>, 저장한 주소 <strong>{{ result || "저장 전" }}</strong>
      </output>
    </template>
  </InternalExample>
</template>
