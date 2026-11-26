<script setup lang="ts">
import { ref, useId, useTemplateRef } from "vue";

const name = useTemplateRef<{ $el: HTMLElement }>("name");
const open = ref(false);
const formId = useId();
const savedName = ref("온라인 스토어");
const draftName = ref(savedName.value);

function resetDraft(open: boolean) {
  if (open) draftName.value = savedName.value;
}

function save() {
  const title = draftName.value.trim();
  if (!title || title === savedName.value) return;
  savedName.value = title;
  open.value = false;
}
</script>

<template>
  <div class="example-surface--dialog example-surface__row">
    <div class="example-surface__context">
      <strong>정산 계정 표시 이름</strong>
      <output>{{ savedName }}</output>
    </div>
    <UIDialog v-model:open="open" :initial-focus="name?.$el" @update:open="resetDraft">
      <UIDialogTrigger>표시 이름 변경</UIDialogTrigger>
      <UIDialogPortal>
        <UIDialogOverlay />
        <UIDialogContent>
          <UIDialogTitle>정산 계정 이름 변경</UIDialogTitle>
          <UIDialogDescription>팀원이 정산 계정 목록에서 보는 이름입니다.</UIDialogDescription>
          <UIForm :id="formId" @submit="save">
            <UIInput ref="name" v-model="draftName" name="displayName" label="정산 계정 표시 이름" />
          </UIForm>
          <template #actions>
            <UIDialogClose as-child><UIButton variant="outline">취소</UIButton></UIDialogClose>
            <UIButton :form="formId" type="submit" :disabled="!draftName.trim() || draftName.trim() === savedName">저장</UIButton>
          </template>
        </UIDialogContent>
      </UIDialogPortal>
    </UIDialog>
  </div>
</template>

<style scoped src="../dialog-example.css" />
