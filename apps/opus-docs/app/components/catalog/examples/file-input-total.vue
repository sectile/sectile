<script setup lang="ts">
import { UIButton, UIFileInput } from "@connextable/ui";
import { useTemplateRef } from "vue";

const attachments = useTemplateRef("attachments");

function choose(each: number) {
  const files = ["원고.txt", "수정 사항.txt"].map((name) => new File(["a".repeat(each)], name, { type: "text/plain" }));
  attachments.value?.selectFiles(files);
}
</script>

<template>
  <div class="ui-field">
    <UIFileInput ref="attachments" label="전체 용량 제한" multiple :max-total-size="2048" hint="선택한 파일을 합해 최대 2 KB" />
    <div class="example-actions example-actions--column-gap-md">
      <UIButton size="sm" variant="outline" @click="choose(768)">합계 1.5 KB 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="choose(1536)">합계 3 KB 선택</UIButton>
    </div>
  </div>
</template>

<style scoped src="../example-actions.css" />
