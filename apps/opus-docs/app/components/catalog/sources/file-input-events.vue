<script setup lang="ts">
import { FileInput, useComponentEvent } from "@connextable/ui";
import { shallowRef, useTemplateRef } from "vue";

const input = useTemplateRef<InstanceType<typeof FileInput>>("input");
const files = shallowRef<readonly File[]>([]);
const drag = useComponentEvent(input, "change:dragState");
const accepted = useComponentEvent(input, "accept:selection");
const rejected = useComponentEvent(input, "reject:selection");

defineExpose({ files, drag, accepted, rejected });
</script>

<template>
  <FileInput ref="input" v-model="files" label="검토 파일" variant="card" accept="text/plain" :max-file-size="64" />
</template>
