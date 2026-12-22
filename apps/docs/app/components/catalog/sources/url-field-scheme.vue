<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { ref } from 'vue'

const result = defineModel<string>('result', { default: '' })

const link = ref('')

const { bindings: form } = defineFormHandlers({
  submit({ values }) {
    result.value = String(values.link ?? '')
  },
})
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="온라인 서점 주소" name="link" required>
      <UIURLField v-model="link" scheme="https" placeholder="dongbaek-books.example" />
    </UIFormField>
    <UIButton type="submit" size="sm">주소 저장</UIButton>
  </UIForm>
</template>
