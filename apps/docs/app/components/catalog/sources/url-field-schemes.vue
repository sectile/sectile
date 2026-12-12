<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { ref } from 'vue'

const { schemes = ['https'] } = defineProps<{ schemes?: readonly string[] }>()

const issue = defineModel<string | null>('issue', { default: null })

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
      <UIUrlField v-model="link" :schemes @issue-change="issue = $event" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">주소 저장</UIButton>
  </UIForm>
</template>
