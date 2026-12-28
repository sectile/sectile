<script setup lang="ts">
import { defineFormHandlers, useOverlay } from '@sectile/opus'
import { useId } from 'vue'

const formId = useId()

const savedName = defineModel<string>('savedName', { default: '온라인 스토어' })

// Each opening passes the saved name to the form as its data.
const dialog = useOverlay({ triggerInput: () => savedName.value })

const { bindings: form } = defineFormHandlers({
  submit({ values }) {
    const title = String(values['displayName'] ?? '').trim()
    if (!title) return
    savedName.value = title
    void dialog.close()
  },
})
</script>

<template>
  <UIDialog v-slot="{ ready, data }" :controller="dialog">
    <UIDialogTrigger>표시 이름 변경</UIDialogTrigger>
    <UIDialogPortal>
      <UIDialogOverlay />
      <UIDialogContent>
        <UIDialogTitle>정산 계정 이름 변경</UIDialogTitle>
        <UIDialogDescription>팀원이 정산 계정 목록에서 보는 이름입니다.</UIDialogDescription>
        <UIForm v-if="ready" v-bind="form" :id="formId">
          <UITextField name="displayName" label="정산 계정 표시 이름" :default-value="data" required autofocus />
        </UIForm>
        <template #actions>
          <UIButton :form="formId" type="submit">저장</UIButton>
        </template>
      </UIDialogContent>
    </UIDialogPortal>
  </UIDialog>
</template>
