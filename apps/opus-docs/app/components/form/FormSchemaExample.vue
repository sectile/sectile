<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { maxValue, object, pipe, regex, string, transform } from "valibot";
import { ref } from "vue";

const schema = object({
  quantity: pipe(
    string(),
    regex(/^[1-9]\d*$/, "1 이상의 정수를 입력하세요."),
    transform(Number),
    maxValue(99, "99 이하의 값을 입력하세요."),
  ),
});
const submitted = ref<number>();

const form = defineComponentHandlers("Form", {}, {
  schema,
  submit({ value: values }) {
    submitted.value = values.quantity;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form" :schema>
      <UIFormField label="수량" name="quantity">
        <UIInput inputmode="numeric" placeholder="1–99" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIButton type="submit" size="sm">제출</UIButton>
      </div>
    </UIForm>
    <template #footer><output><span v-if="submitted !== undefined">제출한 수량 {{ submitted }}개</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
