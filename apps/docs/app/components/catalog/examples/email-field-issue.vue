<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/email-field-issue.vue'

const issue = ref<string | null>(null)

const result = ref('')

const issueLabels: Readonly<Record<string, string>> = {
  'missing': '비어 있음',
  'type-mismatch': '이메일 형식이 아님',
  'too-short': '너무 짧음',
  'too-long': '너무 김',
  'pattern-mismatch': '요청한 형식과 다름',
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example v-model:issue="issue" v-model:result="result" />
    <template #footer>
      <output>
        입력 문제 <strong>{{ issue ? (issueLabels[issue] ?? issue) : "없음" }}</strong>, 저장한 주소 <strong>{{ result || "저장 전" }}</strong>
      </output>
    </template>
  </InternalExample>
</template>
