<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { object, picklist, string } from "valibot";
import { ref } from "vue";

const schema = object({ contact: object({ address: string(), channel: picklist(["email", "chat"]) }) });
const contact = ref({ address: "", channel: "email" as string | null });
const channels = [
  { value: "email", label: "이메일" },
  { value: "chat", label: "채팅" },
];
const submitted = ref("");

const form = defineComponentHandlers("Form", {}, {
  schema,
  submit({ value: values }) {
    submitted.value = `${values.contact.address} (${values.contact.channel})`;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form" :schema>
      <UIFormFieldGroup v-model="contact" name="contact" label="연락처" v-slot="{ field, bindModel }">
        <label>
          연락처 주소
          <UIInput v-bind="field('address')" :placeholder="contact.channel === 'chat' ? '예: #프로젝트-공지' : '예: team@example.com'" />
        </label>
        <UIFormField :name="field('channel').name" label="연락 방법">
          <UISelect v-bind="bindModel('channel')" :options="channels" />
        </UIFormField>
      </UIFormFieldGroup>
      <div class="example-actions example-actions--column-gap-md">
        <UIButton type="submit" size="sm">제출</UIButton>
      </div>
    </UIForm>
    <template #footer><output><span v-if="submitted">제출한 연락처 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
