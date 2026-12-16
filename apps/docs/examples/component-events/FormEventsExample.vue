<script setup lang="ts">
import { defineFormHandlers, type FormState } from '@sectile/opus'
import { maxValue, object, pipe, regex, string, transform } from 'valibot'

type Step = 'native' | 'validate' | 'invalid' | 'send' | 'submit' | 'done' | 'edit' | 'reset'

const emit = defineEmits<{ trace: [step: Step, detail: string] }>()
let previous: FormState | undefined
const { schema, bindings: formHandlers } = defineFormHandlers({
  schema: object({
    quantity: pipe(
      string(),
      regex(/^[1-9]\d*$/, '1 이상의 정수를 입력하세요.'),
      transform(Number),
      maxValue(99, '99 이하의 값을 입력하세요.'),
    ),
  }),
  submit({ values }) {
    emit('trace', 'submit', `values.quantity: ${values.quantity} (${typeof values.quantity})`)
  },
  events: {
    submit(event) {
      emit('trace', 'native', `${event.type} / ${event.submitter?.textContent?.trim() ?? '제출'}`)
    },
    reset() {
      emit('trace', 'reset', '입력값과 검증 상태를 초기화함')
    },
    stateChange(current) {
      const from = previous ? `${previous.validation.status} / ${previous.submission.status}` : '폼 초기화 전'
      const to = `${current.validation.status} / ${current.submission.status}`
      previous = current
      const summary = `${from} → ${to}`
      emit('trace', stepOf(current), current.dirty ? `${summary} / 입력 변경됨` : summary)
    },
  },
})

function stepOf({ validation, submission }: FormState): Step {
  if (validation.status === 'validating') return 'validate'
  if (validation.status === 'invalid') return 'invalid'
  if (submission.status === 'submitting') return 'send'
  return submission.status === 'succeeded' ? 'done' : 'edit'
}
</script>

<template>
  <UIForm v-bind="formHandlers" :schema>
    <UIFormField label="수량" name="quantity">
      <UITextField inputmode="numeric" placeholder="1–99" />
    </UIFormField>
    <div class="form-events__actions">
      <UIFormSubmit size="sm">제출</UIFormSubmit>
      <UIFormReset size="sm" variant="outline">초기화</UIFormReset>
    </div>
  </UIForm>
</template>

<style scoped>
.form-events__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
}
</style>
