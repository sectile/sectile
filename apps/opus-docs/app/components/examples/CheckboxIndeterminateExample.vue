<script setup lang="ts">
import { type CheckboxValue } from "@connextable/ui";
import { ref } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const initial = "indeterminate";
const label = "선택 상태";
const checked = ref<CheckboxValue>(initial);
const code = vueExampleCode("UICheckbox", {
  script: [
    'import { type CheckboxValue } from "@connextable/ui"',
    'import { ref } from "vue"',
    "",
    `const checked = ref<CheckboxValue>(${JSON.stringify(initial)})`,
  ],
  attributes: { "v-model": "checked", label },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :code="code">
    <template #header>
      <UIButton variant="outline" size="sm" @click="checked = 'indeterminate'">혼합 상태로 되돌리기</UIButton>
    </template>
    <UICheckbox v-model="checked" :label="label" />
  </PlaygroundExample>
</template>
