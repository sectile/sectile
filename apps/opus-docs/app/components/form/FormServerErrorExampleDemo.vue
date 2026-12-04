<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const { saveTitle } = defineProps<{ saveTitle: (title: string) => Promise<void> }>();

const text = ref("릴리스 안내");

const saved = defineModel<string>("saved", { default: "" });

const { bindings: handlers } = defineFormHandlers({
  async submit({ value }) {
    const title = String(value.title);
    try {
      await saveTitle(title);
      saved.value = title;
      return { ok: true };
    } catch {
      return { ok: false, failure: { message: "저장 서비스가 응답하지 않았습니다." } };
    }
  },
});
</script>

<template>
  <UIForm v-bind="handlers">
    <UIFormField label="문서 제목" name="title" required>
      <UIInput v-model="text" />
    </UIFormField>
    <UIFormSummary />
    <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>저장</UIFormSubmit></div>
  </UIForm>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--column-gap-md {
  column-gap: var(--ui-space-md);
}
</style>
