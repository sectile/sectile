<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { ref } from 'vue'

const result = defineModel<string>('result', { default: '' })

const issue = defineModel<string | null>('issue', { default: null })

const phone = ref<string | null>('+821012345678')

// A Korean mobile number is kept as +82 and digits, and shown as 010-1234-5678. The field itself knows no country.
const policies = {
  parse(text: string) {
    const match = /^(?:\+82|0)(10)(\d{3,4})(\d{4})$/.exec(text.replace(/[\s().-]/g, ''))
    return match ? `+82${match[1]}${match[2]}${match[3]}` : null
  },
  format(value: string) {
    const match = /^\+82(10)(\d{3,4})(\d{4})$/.exec(value)
    return match ? `0${match[1]}-${match[2]}-${match[3]}` : value
  },
}

const { bindings: form } = defineFormHandlers({
  submit({ values }) {
    result.value = String(values.phone ?? '')
  },
})
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="휴대전화 번호" name="phone" required>
      <UITelField v-model="phone" :policies autocomplete="tel" @issue-change="issue = $event" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">번호 저장</UIButton>
  </UIForm>
</template>
