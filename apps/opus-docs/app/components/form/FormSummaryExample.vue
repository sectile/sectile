<script setup lang="ts">
import { UIForm, UIFormSubmit, UIFormSummary } from "@connextable/ui";
</script>

<template>
  <UIForm @submit="() => ({ ok: false, failure: { message: '잠시 후 다시 시도해 주세요.' } })">
    <UIFormSummary />
    <div class="example-actions example-actions--column-gap-md">
      <UIFormSubmit size="sm">제출</UIFormSubmit>
    </div>
  </UIForm>
</template>

<style scoped src="../catalog/example-actions.css" />
