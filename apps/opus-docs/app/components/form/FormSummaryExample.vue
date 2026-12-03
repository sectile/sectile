<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";

const form = defineComponentHandlers("Form", {
  "onSubmit:form"() {
    return { ok: false, failure: { message: "잠시 후 다시 시도해 주세요." } };
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormSummary />
    <div class="example-actions example-actions--column-gap-md">
      <UIFormSubmit size="sm">제출</UIFormSubmit>
    </div>
  </UIForm>
</template>

<style scoped src="../catalog/example-actions.css" />
