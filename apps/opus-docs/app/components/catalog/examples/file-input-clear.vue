<script setup lang="ts">
import { UIButton, UIFileInput } from "@connextable/ui";
import { useTemplateRef } from "vue";

const attachment = useTemplateRef("attachment");
const sample = new File(["신규 문서 검토"], "검토 메모.txt", { type: "text/plain" });
</script>

<template>
  <div class="ui-field">
    <UIFileInput ref="attachment" label="검토할 문서" />
    <div class="example-actions example-actions--column-gap-md"><UIButton size="sm" variant="outline" @click="attachment?.selectFiles([sample])">검토 메모 선택</UIButton></div>
  </div>
</template>

<style scoped src="../example-actions.css" />
