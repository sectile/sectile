<script lang="ts">
const defaultTasks = () => ["보류 주문 확인"];
</script>

<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref, useId, useTemplateRef, watch } from "vue";

const tasks = defineModel<ReturnType<typeof defaultTasks>>("tasks", { default: defaultTasks });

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

const { bindings: form } = defineFormHandlers({
  submit({ value }) {
    tasks.value = [...tasks.value, String(value.title).trim()];
    open.value = false;
  },
});
</script>

<template>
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
            <UIForm v-bind="form" ref="taskForm" :id="formId" :validate="validate">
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
</template>

<style scoped>
.example-surface--dialog {
  box-sizing: border-box;
  inline-size: min(100%, 32rem);
  min-inline-size: 0;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-control-radius);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
}

.example-surface--dialog-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.example-surface__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  padding: var(--ui-space-md);
}

.example-surface__row + .example-surface__row {
  border-block-start: 1px solid var(--ui-color-divider);
}

.example-surface__context {
  flex: 1 1 11rem;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.example-surface__context :is(strong, small, output) {
  display: block;
}

.example-surface__context :is(small, output) {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.example-surface__context output {
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  font-weight: inherit;
}

.example-surface__details {
  inline-size: 100%;
  min-inline-size: 0;
}
</style>

<style scoped>
.task-row:first-child { border-block-start: 1px solid var(--ui-color-divider); }
</style>
