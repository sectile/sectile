<script setup lang="ts">
import { defineFormHandlers, type FormState } from '@sectile/opus'
import { maxValue, object, pipe, regex, string, transform } from 'valibot'

type Step = 'native' | 'validate' | 'invalid' | 'send' | 'submit' | 'done' | 'edit' | 'reset'

const emit = defineEmits<{ trace: [step: Step, detail: string] }>()
let previous: FormState | undefined
// Set by the native submit, so the statuses that follow read as the steps of that submission.
let attempting = false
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
      attempting = true
      emit('trace', 'native', `${event.type} / ${event.submitter?.textContent?.trim() ?? '제출'}`)
    },
    reset() {
      attempting = false
      emit('trace', 'reset', '입력값과 검증 상태를 초기화함')
    },
    stateChange(current) {
      const from = previous ? `${previous.validation.status} / ${previous.submission.status}` : '폼 초기화 전'
      const to = `${current.validation.status} / ${current.submission.status}`
      const step = stepOf(current, previous)
      previous = current
      const summary = `${from} → ${to}`
      emit('trace', step, current.dirty ? `${summary} / 입력 변경됨` : summary)
    },
  },
})

// Typing changes the state too, and revalidates as it goes. Only a status that changed during a submit attempt is a step
// of the submission; everything else is editing.
function stepOf({ validation, submission }: FormState, before: FormState | undefined): Step {
  if (!attempting) return 'edit'
  const validationChanged = validation.status !== before?.validation.status
  const submissionChanged = submission.status !== before?.submission.status
  if (validationChanged && validation.status === 'validating') return 'validate'
  if (validationChanged && validation.status === 'invalid') {
    attempting = false
    return 'invalid'
  }
  if (submissionChanged && submission.status === 'submitting') return 'send'
  if (submissionChanged && submission.status !== 'idle') {
    attempting = false
    return submission.status === 'succeeded' ? 'done' : 'edit'
  }
  return 'edit'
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
