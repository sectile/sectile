<script setup lang="ts">
import type { RulerView } from "@connextable/ui";
import { ref } from "vue";
import Example from "./RulerViewportExampleDemo.vue";
import source from "./RulerViewportExampleDemo.vue?example-code&raw";

const view = ref<RulerView | null>(null);

const showRulers = ref(true);

const grid = ref(true);
</script>

<template>
  <PlaygroundExample id="ruler-viewport" title="작업물과 눈금을 함께 이동하고 확대하기" description="`interactive`를 켜면 작업물을 끌어서 이동하고 확대와 축소 버튼으로 배율을 바꿀 수 있습니다. 작업 영역에 포커스를 두면 방향키로 이동하고 Home 키로 다시 맞출 수 있습니다." :source="source">
    <template #header>
      <UISwitch v-model="showRulers" label="눈금자 표시" size="sm" variant="outline" />
      <UISwitch v-model="grid" label="격자 표시" size="sm" variant="outline" />
    </template>
    <Example v-model:show-rulers="showRulers" v-model:grid="grid" v-model:view="view" />
    <template #footer>
      <output>작업물 이동 X {{ Math.round(view?.x ?? 0) }} px, Y {{ Math.round(view?.y ?? 0) }} px</output>
    </template>
  </PlaygroundExample>
</template>
