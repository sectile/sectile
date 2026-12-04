<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { object, string } from "valibot";
import { ref } from "vue";

const author = ref({ firstName: "", lastName: "" });

const submitted = defineModel<string>("submitted", { default: "" });

const { schema, bindings: form } = defineFormHandlers({
  schema: object({ author: object({ firstName: string(), lastName: string() }) }),
  submit({ value: values }) {
    submitted.value = `${values.author.firstName} ${values.author.lastName}`;
  },
});
</script>

<template>
  <UIForm v-bind="form" :schema>
    <UIFormFieldGroup v-model="author" name="author" label="작성자" required v-slot="{ field }">
      <label>이름 <UIInput v-bind="field('firstName')" autocomplete="given-name" /></label>
      <label>성 <UIInput v-bind="field('lastName')" autocomplete="family-name" /></label>
    </UIFormFieldGroup>
    <div class="example-actions example-actions--column-gap-md">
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
