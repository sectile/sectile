<script setup lang="ts">
const attachment = defineModel<InstanceType<typeof import("#components").UIFileInput> | null>("attachment", { default: null });

const attributes = { label: "첨부 문서", variant: "card", maxFileSize: 1024, hint: "파일당 최대 1 KB" } as const;
</script>

<template>
  <UIFileInput ref="attachment" v-bind="attributes" />
</template>
