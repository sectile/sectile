<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref, useId, useTemplateRef, watch } from "vue";

const tasks = ref(["보류 주문 확인"]);
const open = ref(false);
const formId = useId();
const taskForm = useTemplateRef("taskForm");

watch(open, visible => {
  if (visible) taskForm.value?.root?.reset();
});

function validate(value: Record<string, unknown>) {
  const title = String(value.title ?? "").trim();
  if (!title) return { issues: [{ path: "title", message: "작업 이름을 입력하세요." }] };
  if (tasks.value.includes(title)) return { issues: [{ path: "title", message: "같은 이름의 작업이 이미 있습니다." }] };
  return {};
}

const form = defineComponentHandlers("Form", {
  "onSubmit:form"({ value }) {
    tasks.value = [...tasks.value, String(value.title).trim()];
    open.value = false;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="example-surface--dialog">
      <div class="example-surface__row">
        <strong>11월 정산 검토 작업</strong>
        <UIDialog v-model:open="open">
          <UIDialogTrigger as-child><UIButton variant="outline">작업 추가</UIButton></UIDialogTrigger>
          <UIDialogPortal>
            <UIDialogOverlay />
            <UIDialogContent>
              <UIDialogTitle>검토 작업 추가</UIDialogTitle>
              <UIDialogDescription>11월 정산을 마감하기 전에 확인할 일을 추가합니다.</UIDialogDescription>
              <UIForm ref="taskForm" :id="formId" :validate="validate" v-bind="form">
                <UIFormField label="작업 이름" name="title">
                  <UIInput placeholder="예: 부분 환불 금액 대조" />
                </UIFormField>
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
    <template #footer><output>정산 검토 작업 {{ tasks.length }}개</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../dialog-example.css" />
<style scoped>
.task-row:first-child { border-block-start: 1px solid var(--ui-color-divider); }
</style>
