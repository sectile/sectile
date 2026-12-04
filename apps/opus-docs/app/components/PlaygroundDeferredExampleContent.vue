<script setup lang="ts">
import { defineAsyncComponent, h, type Component } from "vue";
import type { ExamplePresentation } from "~/utils/example-source-file";
import type { ExampleRestore } from "~/composables/example-restoration";

const props = defineProps<{
  example: ExamplePresentation;
  load: () => Promise<Component>;
  framed?: boolean;
  restore?: ExampleRestore;
}>();

const Preview = defineAsyncComponent({
  loader: props.load,
  suspensible: false,
  delay: 0,
  loadingComponent: () => h("div", { "aria-hidden": "true", class: "playground-example-loading" }),
  errorComponent: () => h("p", { role: "status" }, "미리보기를 불러오지 못했습니다."),
});
</script>

<template>
  <PlaygroundCatalogExample :example :preview="Preview" :framed :restore />
</template>
