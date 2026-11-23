<script setup lang="ts">
import { UIButton, UIForm, UIFormField, UIRadioGroup } from "@connextable/ui";
import { ref } from "vue";

const options = [
  { value: "compact", label: "간결하게" },
  { value: "comfortable", label: "여유 있게" },
];
const submitted = ref("");

const selected = ref("compact");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm @submit="({ values }) => { submitted = String(values.density ?? '') }">
      <UIFormField name="density">
        <UIRadioGroup label="화면 밀도" :options="options" v-model="selected" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIButton type="submit" size="sm">제출</UIButton>
      </div>
    </UIForm>
    <template #footer><output><span v-if="submitted">제출한 값 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
