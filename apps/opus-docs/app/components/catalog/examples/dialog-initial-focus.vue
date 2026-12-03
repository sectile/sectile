<script setup lang="ts">
import { defineComponentHandlers, defineFormHandlers } from "@connextable/ui";
import { ref, useId, useTemplateRef } from "vue";

const name = useTemplateRef<{ $el: HTMLElement }>("name");
const open = ref(false);
const formId = useId();
const savedName = ref("온라인 스토어");
const draftName = ref(savedName.value);

const dialogHandlers = defineComponentHandlers("Dialog", {
  "update:open"(visible) {
    open.value = visible;
    if (visible) draftName.value = savedName.value;
  },
});

const { bindings: form } = defineFormHandlers({
  submit() {
    const title = draftName.value.trim();
    if (!title || title === savedName.value) return;
    savedName.value = title;
    open.value = false;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIDialog :open="open" :initial-focus="name?.$el" v-bind="dialogHandlers">
      <UIDialogTrigger>표시 이름 변경</UIDialogTrigger>
      <UIDialogPortal>
        <UIDialogOverlay />
        <UIDialogContent>
          <UIDialogTitle>정산 계정 이름 변경</UIDialogTitle>
          <UIDialogDescription>팀원이 정산 계정 목록에서 보는 이름입니다.</UIDialogDescription>
          <UIForm v-bind="form" :id="formId">
            <UIInput ref="name" v-model="draftName" name="displayName" label="정산 계정 표시 이름" />
          </UIForm>
          <template #actions>
            <UIButton :form="formId" type="submit" :disabled="!draftName.trim() || draftName.trim() === savedName">저장</UIButton>
          </template>
        </UIDialogContent>
      </UIDialogPortal>
    </UIDialog>
    <template #footer><output>정산 계정 표시 이름 {{ savedName }}</output></template>
  </PlaygroundExample>
</template>
