<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref, useTemplateRef } from "vue";

const open = ref(false);
const confirmDiscard = ref(false);
const saved = ref("주문 OR-1142의 부분 환불 금액을 확인했습니다.");
const draft = ref(saved.value);
const memo = useTemplateRef<{ control: { $el: HTMLElement } | null }>("memo");
let discarding = false;

const dialogHandlers = defineComponentHandlers("Dialog", {
  "onUpdate:open"(visible) {
    if (!visible && draft.value !== saved.value) {
      confirmDiscard.value = true;
      return;
    }
    if (visible) draft.value = saved.value;
    open.value = visible;
  },
});
const confirmationHandlers = defineComponentHandlers("AlertDialog", {
  "onComplete:close"() {
    if (!discarding) return;
    discarding = false;
    open.value = false;
  },
});

const discardHandlers = defineComponentHandlers("Button", {
  onClick() {
    discarding = true;
    confirmDiscard.value = false;
  },
});

const saveHandlers = defineComponentHandlers("Button", {
  onClick() {
    saved.value = draft.value;
    open.value = false;
  },
});
</script>

<template>
  <div class="example-surface--dialog example-surface__row">
    <div class="example-surface__context">
      <strong>11월 정산 인수인계 메모</strong>
      <output>{{ saved || '저장된 메모 없음' }}</output>
    </div>
    <UIDialog :open="open" v-bind="dialogHandlers">
      <UIDialogTrigger as-child><UIButton variant="outline">메모 편집</UIButton></UIDialogTrigger>
      <UIDialogPortal>
        <UIDialogOverlay />
        <UIDialogContent>
          <UIDialogTitle>정산 인수인계 메모 편집</UIDialogTitle>
          <UIDialogDescription>다음 담당자가 이어서 확인할 내용을 남깁니다.</UIDialogDescription>
          <UIInput ref="memo" v-model="draft" multiline :rows="4" label="인수인계 메모" />
          <template #footer-leading>
            <UIBadge v-if="draft !== saved" tone="warning">미저장</UIBadge>
          </template>
          <template #actions>
            <UIButton :disabled="draft === saved" v-bind="saveHandlers">저장</UIButton>
          </template>
          <UIAlertDialog v-model:open="confirmDiscard" :restore-focus-target="memo?.control?.$el" v-bind="confirmationHandlers">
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
  </div>
</template>

<style scoped src="../dialog-example.css" />
