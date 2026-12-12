<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { ref } from 'vue'

const result = defineModel<string>('result', { default: '' })

const password = ref('')

const confirmation = ref('')

// The confirmation is a second field of the example, not a feature of the field: the form compares the two values.
function validate(values: Record<string, unknown>) {
  const next = String(values.password ?? '')
  const issues: { path: string; message: string }[] = []
  if (next.length < 8) issues.push({ path: 'password', message: '8자 이상 입력하세요.' })
  if (String(values.confirmation ?? '') !== next) issues.push({ path: 'confirmation', message: '새 비밀번호와 같지 않습니다.' })
  return { issues }
}

const { bindings: form } = defineFormHandlers({
  submit() {
    result.value = '비밀번호를 바꿨습니다.'
  },
})
</script>

<template>
  <UIForm v-bind="form" :validate="validate">
    <UIFormField label="새 비밀번호" name="password" required>
      <UIPasswordField v-model="password" label="새 비밀번호" autocomplete="new-password" />
    </UIFormField>
    <UIFormField label="새 비밀번호 확인" name="confirmation" required>
      <UIPasswordField v-model="confirmation" label="새 비밀번호 확인" autocomplete="new-password" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">비밀번호 바꾸기</UIButton>
  </UIForm>
</template>
