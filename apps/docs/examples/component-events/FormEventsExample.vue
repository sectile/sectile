<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { maxValue, object, pipe, regex, string, transform } from 'valibot'

type Step = 'native' | 'validate' | 'invalid' | 'send' | 'submit' | 'done' | 'edit' | 'reset'
interface Statuses { validation: string; submission: string }

const emit = defineEmits<{ trace: [step: Step, detail: string] }>()
let previous: Statuses | undefined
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
    stateChange({ validation, submission, dirty }) {
      const current = { validation: validation.status, submission: submission.status }
      const from = previous ? `${previous.validation} / ${previous.submission}` : '폼 초기화 전'
      const summary = `${from} → ${current.validation} / ${current.submission}`
      emit('trace', stepOf(current, previous), dirty ? `${summary} / 입력 변경됨` : summary)
      previous = current
    },
  },
})

// Typing changes the state too, and revalidates as it goes. Only a status that changed during a submit attempt is a step
// of the submission; everything else is editing.
function stepOf(current: Statuses, before?: Statuses): Step {
  if (!attempting) return 'edit'
  const validation = current.validation === before?.validation ? undefined : current.validation
  const submission = current.submission === before?.submission ? undefined : current.submission
  if (validation === 'validating') return 'validate'
  if (validation === 'invalid') {
    attempting = false
    return 'invalid'
  }
  if (submission === 'submitting') return 'send'
  if (submission && submission !== 'idle') {
    attempting = false
    return submission === 'succeeded' ? 'done' : 'edit'
  }
  return 'edit'
}
</script>

<template>
  <UIForm v-bind="formHandlers" :schema>
    <UIFormField label="수량" name="quantity">
      <UINumberField placeholder="1–99" />
    </UIFormField>
    <UIFormActions>
      <UIFormSubmit size="sm">제출</UIFormSubmit>
      <UIFormReset size="sm" variant="outline">초기화</UIFormReset>
    </UIFormActions>
  </UIForm>
</template>
