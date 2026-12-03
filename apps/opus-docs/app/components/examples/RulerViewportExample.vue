<script setup lang="ts">
import type { RulerView } from "@connextable/ui";
import { computed, ref } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const view = ref<RulerView | null>(null);
const showRulers = ref(true);
const grid = ref(true);
const attributes = computed(() => ({
  width: 160,
  height: 100,
  unit: "mm",
  interactive: true,
  grid: grid.value || undefined,
  showRulers: showRulers.value ? undefined : false,
}));
const code = computed(() => vueExampleCode("UIRuler", {
  script: [],
  attributes: attributes.value,
  children: ["<span>160 × 100</span>"],
}));
</script>

<template>
  <PlaygroundExample id="ruler-viewport" title="작업물과 눈금을 함께 이동하고 확대하기" :code="code"
    description="`interactive`를 켜면 작업물을 끌어서 이동하고 확대와 축소 버튼으로 배율을 바꿀 수 있습니다. 작업 영역에 포커스를 두면 방향키로 이동하고 Home 키로 다시 맞출 수 있습니다.">
    <template #header>
      <UISwitch v-model="showRulers" label="눈금자 표시" size="sm" variant="outline" />
      <UISwitch v-model="grid" label="격자 표시" size="sm" variant="outline" />
    </template>
    <UIRuler v-model:view="view" v-bind="attributes">
      <span>160 × 100</span>
    </UIRuler>
    <template #footer>
      <output>작업물 이동 X {{ Math.round(view?.x ?? 0) }} px, Y {{ Math.round(view?.y ?? 0) }} px</output>
    </template>
  </PlaygroundExample>
</template>
