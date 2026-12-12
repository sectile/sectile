<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { ref } from 'vue'

const revealed = defineModel<boolean>('revealed', { default: false })

const result = defineModel<string>('result', { default: '' })

const password = ref('')

const { bindings: form } = defineFormHandlers({
  submit({ values }) {
    result.value = `${String(values.password ?? '').length}자 비밀번호로 로그인을 요청했습니다.`
  },
})
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="비밀번호" name="password" required>
      <UIPasswordField v-model="password" v-model:revealed="revealed" autocomplete="current-password" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">로그인</UIButton>
  </UIForm>
</template>
