<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const submitted = defineModel<string>("submitted", { default: "" });

const initialTags = ["프로젝트", "회의"];

const tags = ref<readonly string[]>(initialTags);

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    const { topics } = values;
    submitted.value = Array.isArray(topics) ? topics.join(", ") : String(topics ?? "");
  },
  events: {
    reset() {
      tags.value = initialTags;
    },
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="문서 주제" name="topics" label-mode="labelledby" v-slot="{ labelId, describedBy }">
      <UITagsInput v-model="tags" :aria-labelledby="labelId" :aria-describedby="describedBy" />
    </UIFormField>
    <div class="example-actions example-actions--column-gap-md">
      <UIButton type="reset" size="sm" variant="outline">초기화</UIButton>
      <UIButton type="submit" size="sm">제출</UIButton>
    </div>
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
