<script setup lang="ts">
import { useTemplateRef } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const attachment = useTemplateRef("attachment");
const attributes = { label: "검토할 문서" };
const code = vueExampleCode("UIFileInput", { script: [], attributes });
const sample = new File(["신규 문서 검토"], "검토 메모.txt", { type: "text/plain" });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :code="code">
    <template #header>
      <UIButton size="sm" variant="outline" @click="attachment?.selectFiles([sample])">검토 메모 선택</UIButton>
    </template>
    <UIFileInput ref="attachment" v-bind="attributes" />
  </PlaygroundExample>
</template>
