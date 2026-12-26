<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { array, object, string } from 'valibot'

const options = ['메일', '문자', '앱'].map(value => ({ value, label: value }))

const result = defineModel<string[]>('result', { default: () => [] })

const { schema, bindings: form } = defineFormHandlers({
  schema: object({ channels: array(string()) }),
  submit({ values }) {
    result.value = values.channels
  },
})
</script>

<template>
  <UIForm v-bind="form" :schema>
    <UIFormField label="알림 채널" name="channels">
      <UICheckboxGroup :options="options" />
    </UIFormField>
    <UIFormSubmit>제출</UIFormSubmit>
  </UIForm>
</template>
