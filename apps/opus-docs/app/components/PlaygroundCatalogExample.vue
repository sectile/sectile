<script setup lang="ts">
import { ref, type Component } from "vue";
import { useExampleRestore, type ExampleRestore } from "~/composables/example-restoration";
import type { ExamplePresentation } from "~/utils/example-source-file";

const props = defineProps<{
  example: ExamplePresentation;
  preview?: Component;
  readonlySource?: string;
  framed?: boolean;
  restore?: ExampleRestore;
}>();

const readonly = ref(false);
const restoreBindings = useExampleRestore(props.restore);
</script>

<template>
  <component v-if="framed && preview" :is="preview" v-bind="{ ...example, ...restoreBindings }" />
  <PlaygroundExample v-else v-bind="example" :source="readonly ? (readonlySource ?? example.source) : example.source">
    <template v-if="readonlySource" #header>
      <UISwitch v-model="readonly" variant="outline" size="sm" label="읽기 전용" />
    </template>
    <slot>
      <component :is="preview" v-bind="{ ...restoreBindings, ...(readonlySource ? { readonly } : {}) }" />
    </slot>
  </PlaygroundExample>
</template>
