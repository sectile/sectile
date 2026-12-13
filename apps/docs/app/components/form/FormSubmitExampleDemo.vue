<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { object, string } from 'valibot'

const submitted = defineModel<string>('submitted', { default: '' })

const { schema, bindings: form } = defineFormHandlers({
  schema: object({ name: string() }),
  submit({ values }) {
    submitted.value = values.name
  },
  events: {
    reset() {
      submitted.value = ''
    },
  },
})
</script>

<template>
  <UIForm v-bind="form" :schema>
    <UIFormField name="name" label="이름" required>
      <UITextField />
    </UIFormField>
    <div class="example-actions example-actions--column-gap-md">
      <UIFormReset size="sm">초기화</UIFormReset>
      <UIFormSubmit size="sm">제출</UIFormSubmit>
    </div>
  </UIForm>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--opus-space-sm);
}

.example-actions--column-gap-md {
  column-gap: var(--opus-space-md);
}
</style>
