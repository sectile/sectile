<script setup lang="ts">
const attachments = defineModel<InstanceType<typeof import("#components").UIFileInput> | null>("attachments", { default: null });

const attributes = { label: "첨부 파일", multiple: true, maxFiles: 2, hint: "최대 2개" };
</script>

<template>
  <UIFileInput ref="attachments" v-bind="attributes" />
</template>
