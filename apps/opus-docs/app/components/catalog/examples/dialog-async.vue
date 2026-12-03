<script setup lang="ts">
import { defineComponentHandlers, useAsyncAction } from "@connextable/ui";
import { computed, ref, useId } from "vue";

const open = ref(false);
const closing = ref(false);
const saved = ref("12월 5일에 지급 예정액을 확인해 주세요.");
const draft = ref(saved.value);
const formId = useId();

const { state, run } = useAsyncAction(async (message: string, { signal }) => {
  // 예제에서는 저장 요청을 흉내 냅니다.
  await new Promise<void>(resolve => setTimeout(resolve, 900));
  signal.throwIfAborted();
  return message;
});
const saving = computed(() => state.value.status === "pending" || closing.value);
const canSave = computed(() => Boolean(draft.value.trim()) && draft.value.trim() !== saved.value);

const dialogHandlers = defineComponentHandlers("Dialog", {
  "onUpdate:open"(visible) {
    if (saving.value) return;
    if (visible) draft.value = saved.value;
    open.value = visible;
  },
  "onComplete:close"() {
    closing.value = false;
  },
});
const form = defineComponentHandlers("Form", {
  async "onSubmit:form"() {
    if (saving.value || !canSave.value) return;
    const outcome = await run(draft.value.trim());
    if (outcome.status !== "succeeded") return;
    closing.value = true;
    saved.value = outcome.result;
    open.value = false;
  },
});
</script>

<template>
  <div class="example-surface--dialog example-surface__row">
    <div class="example-surface__context">
      <strong>정산팀 지급 예정 알림</strong>
      <output>{{ saved }}</output>
    </div>
    <UIDialog :open="open" :close-on-escape="!saving" :close-on-interact-outside="!saving" v-bind="dialogHandlers">
      <UIDialogTrigger as-child><UIButton variant="outline">알림 문구 편집</UIButton></UIDialogTrigger>
      <UIDialogPortal>
        <UIDialogOverlay />
        <UIDialogContent :close-disabled="saving">
          <UIDialogTitle>지급 예정 알림 편집</UIDialogTitle>
          <UIDialogDescription>정산팀에 매월 지급 전에 표시할 안내 문구입니다.</UIDialogDescription>
          <UIForm :id="formId" v-bind="form">
            <UIInput v-model="draft" name="message" label="안내 문구" :readonly="saving" multiline :rows="3" maxlength="120" />
          </UIForm>
          <template #actions>
            <UIButton type="submit" :form="formId" label="알림 문구 저장" :disabled="!saving && !canSave"
              :loading="saving">저장</UIButton>
          </template>
        </UIDialogContent>
      </UIDialogPortal>
    </UIDialog>
  </div>
</template>

<style scoped src="../dialog-example.css" />
