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
    <UIFormActions>
      <UIFormReset size="sm">초기화</UIFormReset>
      <UIFormSubmit size="sm">제출</UIFormSubmit>
    </UIFormActions>
  </UIForm>
</template>
