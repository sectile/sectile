<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { ref } from 'vue'

const name = ref('')

const submitted = defineModel<boolean>('submitted', { default: false })

const { bindings: form } = defineFormHandlers({
  submit() {
    submitted.value = true
  },
  events: {
    reset() {
      submitted.value = false
    },
  },
})
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="표시 이름">
      <UITextField v-model="name" />
    </UIFormField>
    <UIFormActions>
      <UIFormReset size="sm">초기화</UIFormReset>
      <UIFormSubmit size="sm">제출</UIFormSubmit>
    </UIFormActions>
  </UIForm>
</template>
