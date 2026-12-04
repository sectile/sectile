<script setup lang="ts">
const attachment = defineModel<InstanceType<typeof import("#components").UIFileInput> | null>("attachment", { default: null });

const attributes = { label: "검토할 문서" };
</script>

<template>
  <UIFileInput ref="attachment" v-bind="attributes" />
</template>
