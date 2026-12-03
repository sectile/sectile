<script setup lang="ts">
import { FileInput, useComponentEvent } from "@connextable/ui";
import { shallowRef } from "vue";

const files = shallowRef<readonly File[]>([]);
const drag = useComponentEvent("FileInput", "change:dragState");
const accepted = useComponentEvent("FileInput", "accept:selection");
const rejected = useComponentEvent("FileInput", "reject:selection");
const bindings = { ...drag.bindings, ...accepted.bindings, ...rejected.bindings };

defineExpose({ files, latest: drag.latest, accepted: accepted.latest, rejected: rejected.latest });
</script>

<template>
  <FileInput v-model="files" v-bind="bindings" label="검토 파일" variant="card" accept="text/plain" :max-file-size="64" />
</template>
