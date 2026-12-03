<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const submitted = ref("");

const initialTags = ["프로젝트", "회의"];
const tags = ref<readonly string[]>(initialTags);
const form = defineComponentHandlers("Form", {
  "onSubmit:form"({ value: values }) {
    const { topics } = values;
    submitted.value = Array.isArray(topics) ? topics.join(", ") : String(topics ?? "");
  },
  "onReset:form"() {
    tags.value = initialTags;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <UIFormField label="문서 주제" name="topics" label-mode="labelledby" v-slot="{ labelId, describedBy }">
        <UITagsInput v-model="tags" :aria-labelledby="labelId" :aria-describedby="describedBy" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIButton type="reset" size="sm" variant="outline">초기화</UIButton>
        <UIButton type="submit" size="sm">제출</UIButton>
      </div>
    </UIForm>
    <template #footer><output>{{ submitted }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
