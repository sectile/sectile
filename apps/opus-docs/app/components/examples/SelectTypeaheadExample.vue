<script setup lang="ts">
const options = [
  { value: "csv", label: "CSV" },
  { value: "md", label: "Markdown" },
  { value: "pdf", label: "PDF" },
];
</script>

<template>
  <UISelect label="파일 형식" :options="options" placeholder="형식 선택" />
</template>
