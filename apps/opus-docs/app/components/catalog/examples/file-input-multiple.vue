<script setup lang="ts">
import { shallowRef } from "vue";

const files = shallowRef<readonly File[]>([
  new File(["시안의 문구를 확인해 주세요."], "검토 메모.txt", { type: "text/plain" }),
  new File(["항목,수량\n시안,2\n"], "시안 목록.csv", { type: "text/csv" }),
]);
</script>

<template>
  <UIFileInput v-model="files" label="프로젝트 첨부 파일" multiple variant="card" />
</template>
