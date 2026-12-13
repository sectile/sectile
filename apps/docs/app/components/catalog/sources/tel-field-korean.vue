<script setup lang="ts">
import { defineFormHandlers, koreaTelPolicies } from '@sectile/opus'
import { ref } from 'vue'

const result = defineModel<string>('result', { default: '' })

const issue = defineModel<string | null>('issue', { default: null })

const phone = ref<string | null>('+821012345678')

const { bindings: form } = defineFormHandlers({
  submit({ values }) {
    result.value = String(values.phone ?? '')
  },
})
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="휴대전화 번호" name="phone" required>
      <UITelField v-model="phone" :policies="koreaTelPolicies" autocomplete="tel" @issue-change="issue = $event" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">번호 저장</UIButton>
  </UIForm>
</template>
