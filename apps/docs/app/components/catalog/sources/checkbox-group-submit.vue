<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'

const options = ['메일', '문자', '앱'].map(value => ({ value, label: value }))

const result = defineModel<string[]>('result', { default: () => [] })

const { bindings: form } = defineFormHandlers({
  submit({ values }) {
    const { channels } = values
    result.value = Array.isArray(channels) ? channels.map(String) : typeof channels === 'string' ? [channels] : []
  },
})
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="알림 채널" name="channels">
      <UICheckboxGroup :options="options" />
    </UIFormField>
    <UIFormSubmit>제출</UIFormSubmit>
  </UIForm>
</template>
