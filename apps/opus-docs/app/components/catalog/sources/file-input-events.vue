<script setup lang="ts">
import { FileInput, useComponentEvent, useComponentTransition } from "@connextable/ui";
import { shallowRef } from "vue";

const files = shallowRef<readonly File[]>([]);
const { latest, transition } = useComponentTransition("FileInput", "dragState");
const accepted = useComponentEvent("FileInput", "accept:selection");
const rejected = useComponentEvent("FileInput", "reject:selection");
const bindings = { ...accepted.bindings, ...rejected.bindings };

defineExpose({ files, latest, accepted: accepted.latest, rejected: rejected.latest });
</script>

<template>
  <FileInput v-bind="bindings" v-model="files" :transition label="검토 파일" variant="card" accept="text/plain" :max-file-size="64" />
</template>
