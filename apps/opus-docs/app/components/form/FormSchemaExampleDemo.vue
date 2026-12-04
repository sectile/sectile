<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { maxValue, object, pipe, regex, string, transform } from "valibot";

const submitted = defineModel<number>("submitted");

const { schema, bindings: form } = defineFormHandlers({
  schema: object({
    quantity: pipe(
      string(),
      regex(/^[1-9]\d*$/, "1 이상의 정수를 입력하세요."),
      transform(Number),
      maxValue(99, "99 이하의 값을 입력하세요."),
    ),
  }),
  submit({ value: values }) {
    submitted.value = values.quantity;
  },
});
</script>

<template>
  <UIForm v-bind="form" :schema>
    <UIFormField label="수량" name="quantity">
      <UIInput inputmode="numeric" placeholder="1–99" />
    </UIFormField>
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
