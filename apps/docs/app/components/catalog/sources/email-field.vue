<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { ref } from 'vue'

const { clearable = false } = defineProps<{ clearable?: boolean }>()

const result = defineModel<string>('result', { default: '' })

const email = ref('')

const { bindings: form } = defineFormHandlers({
  submit({ values }) {
    result.value = String(values.email ?? '')
  },
})
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="이메일 주소" name="email" required>
      <UIEmailField v-model="email" :clearable autocomplete="email" placeholder="name@example.com" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">소식 받기</UIButton>
  </UIForm>
</template>
