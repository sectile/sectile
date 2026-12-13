<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/tel-field-korean.vue'

const issue = ref<string | null>(null)

const result = ref('')

const issueLabels: Readonly<Record<string, string>> = {
  'missing': '비어 있음',
  'invalid-format': '010 번호 형식이 아님',
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example v-model:issue="issue" v-model:result="result" />
    <template #footer>
      <output>
        입력 문제 <strong>{{ issue ? (issueLabels[issue] ?? issue) : "없음" }}</strong>,
        폼으로 보낸 값 <strong>{{ result || "제출 전" }}</strong>
      </output>
    </template>
  </InternalExample>
</template>
