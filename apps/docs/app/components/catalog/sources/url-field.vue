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
    <UIFormField label="포트폴리오 주소" name="link" required>
      <UIUrlField v-model="link" placeholder="https://example.com/portfolio" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">프로필에 추가</UIButton>
  </UIForm>
</template>
