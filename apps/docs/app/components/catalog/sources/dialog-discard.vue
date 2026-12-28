<script setup lang="ts">
import { defineComponentHandlers, useOverlay, type TextFieldExpose } from '@sectile/opus'
import { ref, useTemplateRef } from 'vue'

const dialog = useOverlay()

const confirmation = useOverlay()

const saved = defineModel<string>('saved', { default: '주문 OR-1142의 부분 환불 금액을 확인했습니다.' })

const draft = ref(saved.value)

const memo = useTemplateRef<TextFieldExpose>('memo')

const dialogHandlers = defineComponentHandlers('Dialog', {
  openChangeRequest(details) {
    if (details.open) draft.value = saved.value
    else if (draft.value !== saved.value) {
      details.cancel()
      void confirmation.requestOpen()
    }
  },
})

const discardHandlers = defineComponentHandlers('Button', {
  async click() {
    await confirmation.close()
    void dialog.close()
  },
})

const saveHandlers = defineComponentHandlers('Button', {
  click() {
    saved.value = draft.value
    void dialog.close()
  },
})
</script>

<template>
  <UIDialog :controller="dialog" v-bind="dialogHandlers">
    <UIDialogTrigger as-child><UIButton variant="outline">메모 편집</UIButton></UIDialogTrigger>
    <UIDialogPortal>
      <UIDialogOverlay />
      <UIDialogContent>
        <UIDialogTitle>정산 인수인계 메모 편집</UIDialogTitle>
        <UIDialogDescription>다음 담당자가 이어서 확인할 내용을 남깁니다.</UIDialogDescription>
        <UITextField ref="memo" v-model="draft" multiline :rows="4" label="인수인계 메모" />
        <template #footer-leading>
          <UIBadge v-if="draft !== saved" tone="warning">미저장</UIBadge>
        </template>
        <template #actions>
          <UIButton :disabled="draft === saved" v-bind="saveHandlers">저장</UIButton>
        </template>
        <UIAlertDialog :controller="confirmation" :restore-focus-target="memo?.element">
          <UIAlertDialogPortal>
            <UIAlertDialogOverlay />
            <UIAlertDialogContent>
              <UIAlertDialogTitle>저장하지 않고 닫을까요?</UIAlertDialogTitle>
              <UIAlertDialogDescription>이번에 수정한 내용이 사라지고 마지막으로 저장한 메모가 남습니다.</UIAlertDialogDescription>
              <template #actions>
                <UIAlertDialogClose as-child><UIButton variant="outline">계속 편집</UIButton></UIAlertDialogClose>
                <UIButton v-bind="discardHandlers">변경사항 버리기</UIButton>
              </template>
            </UIAlertDialogContent>
          </UIAlertDialogPortal>
        </UIAlertDialog>
      </UIDialogContent>
    </UIDialogPortal>
  </UIDialog>
</template>
