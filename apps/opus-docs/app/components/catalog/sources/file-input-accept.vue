<script setup lang="ts">
const attachment = defineModel<InstanceType<typeof import("#components").UIFileInput> | null>("attachment", { default: null });

const attributes = { label: "CSV 파일", accept: ".csv,text/csv", hint: "CSV 파일만 선택할 수 있습니다." };
</script>

<template>
  <UIFileInput ref="attachment" v-bind="attributes" />
</template>
