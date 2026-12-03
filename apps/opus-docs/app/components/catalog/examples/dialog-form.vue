<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref, useId, useTemplateRef } from "vue";

const tasks = ref(["보류 주문 확인"]);
const open = ref(false);
const draft = ref("");
const error = ref("");
const formId = useId();
const name = useTemplateRef<{ focus(): void }>("name");

const dialogHandlers = defineComponentHandlers("Dialog", {
  "onUpdate:open"(visible) {
    open.value = visible;
    if (!visible) return;
    draft.value = "";
    error.value = "";
  },
});
const titleHandlers = defineComponentHandlers("Input", {
  "onUpdate:modelValue"(value) {
    draft.value = String(value);
    error.value = "";
  },
});
const form = defineComponentHandlers("Form", {
  "onSubmit:form"() {
    const title = draft.value.trim();
    if (!title || tasks.value.includes(title)) {
      error.value = title ? "같은 이름의 작업이 이미 있습니다." : "작업 이름을 입력하세요.";
      name.value?.focus();
      return;
    }
    tasks.value = [...tasks.value, title];
    open.value = false;
  },
});
</script>

<template>
  <div class="example-surface--dialog">
    <div class="example-surface__row">
      <div class="example-surface__context">
        <strong>11월 정산 검토 작업</strong>
        <output>{{ tasks.length }}개 작업</output>
      </div>
      <UIDialog :open="open" v-bind="dialogHandlers">
        <UIDialogTrigger as-child><UIButton variant="outline">작업 추가</UIButton></UIDialogTrigger>
        <UIDialogPortal>
          <UIDialogOverlay />
          <UIDialogContent>
            <UIDialogTitle>검토 작업 추가</UIDialogTitle>
            <UIDialogDescription>11월 정산을 마감하기 전에 확인할 일을 추가합니다.</UIDialogDescription>
            <UIForm :id="formId" class="ui-field-layout" v-bind="form">
              <label>
                작업 이름
                <UIInput ref="name" :model-value="draft" name="title" placeholder="예: 부분 환불 금액 대조"
                  :aria-invalid="error ? 'true' : undefined" :aria-describedby="error ? `${formId}-error` : undefined"
                  v-bind="titleHandlers" />
              </label>
              <p v-if="error" :id="`${formId}-error`" class="task-error" role="alert">{{ error }}</p>
            </UIForm>
            <template #actions>
              <UIButton type="submit" :form="formId">추가</UIButton>
            </template>
          </UIDialogContent>
        </UIDialogPortal>
      </UIDialog>
    </div>
    <ul class="example-surface--dialog-list" aria-label="정산 검토 작업" role="list">
      <li v-for="task in tasks" :key="task" class="example-surface__row task-row">{{ task }}</li>
    </ul>
  </div>
</template>

<style scoped src="../dialog-example.css" />
<style scoped>
.task-row:first-child { border-block-start: 1px solid var(--ui-color-divider); }
.task-error { margin: 0; color: var(--ui-color-danger); font-size: var(--ui-font-size-body-sm); }
</style>
