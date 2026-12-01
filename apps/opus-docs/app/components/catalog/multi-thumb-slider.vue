<script setup lang="ts">
import { computed, ref } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const thumbs = ["시작값", "끝값"];
const values = ref(["120", "340"]);
const orientations = ["horizontal", "vertical"] as const;
const options = orientations.map(value => ({ value, label: value }));
const orientation = ref<string | null>("horizontal");
const rightToLeft = ref(false);
const attributes = computed(() => ({
  min: "50",
  max: "500",
  step: "10",
  label: "선택 범위",
  orientation: orientations.find(value => value === orientation.value),
  direction: rightToLeft.value ? "rtl" as const : undefined,
}));
const code = computed(() => vueExampleCode("UIMultiThumbSlider", {
  script: [
    'import { ref } from "vue"',
    "",
    'const thumbs = ["시작값", "끝값"]',
    'const values = ref(["120", "340"])',
  ],
  attributes: {
    "v-model": "values",
    thumbs: { expression: "thumbs" },
    getThumbLabel: { expression: "thumb => thumb" },
    ...attributes.value,
  },
}));
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :code="code">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="orientation">
        <UISelect v-model="orientation" :options="options" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <UISwitch v-model="rightToLeft" variant="outline" size="sm" label="오른쪽에서 왼쪽" />
    </template>
    <UIMultiThumbSlider v-model="values" :thumbs="thumbs" :get-thumb-label="thumb => thumb" v-bind="attributes" />
  </PlaygroundExample>
</template>
