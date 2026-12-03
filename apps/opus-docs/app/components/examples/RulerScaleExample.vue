<script setup lang="ts">
import { computed, ref } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const scales = [
  { value: "from-zero", label: "0부터 100", start: 0, end: 100 },
  { value: "centered", label: "중앙이 0인 눈금", start: -250, end: 250 },
] as const;
const orientations = [
  { value: "horizontal", label: "가로" },
  { value: "vertical", label: "세로" },
] as const;

const selected = ref<string | null>("from-zero");
const direction = ref<string | null>("horizontal");
const narrow = ref(false);
const fixedSpacing = ref(false);
const scale = computed(() => selected.value === "centered" ? scales[1] : scales[0]);
const orientation = computed(() => direction.value === "vertical" ? "vertical" : "horizontal");
const unit = "mm";
const attributes = computed(() => ({
  start: scale.value.start || undefined,
  end: scale.value.end,
  step: fixedSpacing.value ? (scale.value.end - scale.value.start) / 20 : undefined,
  orientation: orientation.value === "vertical" ? orientation.value : undefined,
  unit,
  label: `${scale.value.start}에서 ${scale.value.end}까지의 눈금`,
} as const));
const code = computed(() => vueExampleCode("UIRuler", {
  script: [],
  attributes: attributes.value,
}));
</script>

<template>
  <PlaygroundExample id="ruler-scale" title="한 축의 범위와 눈금 간격 바꾸기" :code="code" wide
    description="가로 눈금에서 영역을 좁혀 보세요. `step`을 생략하면 눈금 간격도 바뀝니다. 숫자 라벨은 눈금 사이의 공간에 맞춰 표시합니다.">
    <template #header>
      <UISelect v-model="selected" label="좌표 범위" :options="scales" size="sm" :clearable="false" />
      <UISelect v-model="direction" label="눈금 방향" :options="orientations" size="sm" :clearable="false" />
      <UISwitch v-model="narrow" label="좁은 영역" size="sm" variant="outline" :disabled="orientation === 'vertical'" />
      <UISwitch v-model="fixedSpacing" label="간격 고정" size="sm" variant="outline" />
    </template>
    <div :style="{ maxInlineSize: narrow && orientation === 'horizontal' ? '12rem' : undefined }">
      <UIRuler v-bind="attributes" />
    </div>
    <template #footer>
      <output>{{ scale.start }}–{{ scale.end }}, {{ attributes.step ? `간격 ${attributes.step}` : "자동 간격" }} ({{ unit }})</output>
    </template>
  </PlaygroundExample>
</template>
