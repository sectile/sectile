<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { ref } from 'vue'

const issue = defineModel<string | null>('issue', { default: null })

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
    <UIFormField label="알림을 받을 이메일" name="email" required>
      <UIEmailField v-model="email" autocomplete="email" @issue-change="issue = $event" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">알림 켜기</UIButton>
  </UIForm>
</template>
