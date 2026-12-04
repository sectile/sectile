<script setup lang="ts">
import type { Component } from "vue";
import { useExampleRestore, type ExampleRestore } from "~/composables/example-restoration";
import type { ExamplePresentation } from "~/utils/example-source-file";

const props = defineProps<{
  example: ExamplePresentation;
  preview?: Component;
  framed?: boolean;
  restore?: ExampleRestore;
}>();

const restoreBindings = useExampleRestore(props.restore);
</script>

<template>
  <component v-if="framed && preview" :is="preview" v-bind="{ ...example, ...restoreBindings }" />
  <PlaygroundExample v-else v-bind="example">
    <slot>
      <component :is="preview" v-bind="restoreBindings" />
    </slot>
  </PlaygroundExample>
</template>
