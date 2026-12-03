<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref, useId, useTemplateRef } from "vue";

const name = useTemplateRef<{ $el: HTMLElement }>("name");
const open = ref(false);
const formId = useId();
const savedName = ref("온라인 스토어");
const draftName = ref(savedName.value);

const dialogHandlers = defineComponentHandlers("Dialog", {
  "onUpdate:open"(visible) {
    open.value = visible;
    if (visible) draftName.value = savedName.value;
  },
});
const form = defineComponentHandlers("Form", {
  "onSubmit:form"() {
    const title = draftName.value.trim();
    if (!title || title === savedName.value) return;
    savedName.value = title;
    open.value = false;
  },
});
</script>

<template>
  <div class="example-surface--dialog example-surface__row">
    <div class="example-surface__context">
      <strong>정산 계정 표시 이름</strong>
      <output>{{ savedName }}</output>
    </div>
    <UIDialog :open="open" :initial-focus="name?.$el" v-bind="dialogHandlers">
      <UIDialogTrigger>표시 이름 변경</UIDialogTrigger>
      <UIDialogPortal>
        <UIDialogOverlay />
        <UIDialogContent>
          <UIDialogTitle>정산 계정 이름 변경</UIDialogTitle>
          <UIDialogDescription>팀원이 정산 계정 목록에서 보는 이름입니다.</UIDialogDescription>
          <UIForm :id="formId" v-bind="form">
            <UIInput ref="name" v-model="draftName" name="displayName" label="정산 계정 표시 이름" />
          </UIForm>
          <template #actions>
            <UIButton :form="formId" type="submit" :disabled="!draftName.trim() || draftName.trim() === savedName">저장</UIButton>
          </template>
        </UIDialogContent>
      </UIDialogPortal>
    </UIDialog>
  </div>
</template>

<style scoped src="../dialog-example.css" />
