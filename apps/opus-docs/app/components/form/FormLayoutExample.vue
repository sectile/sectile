<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { controlSizes } from "./FormLayoutExampleDemo.vue";
import source from "./FormLayoutExampleDemo.vue?example-code&raw";

const availableWidth = ref(0);

const requestedWidth = ref<number>();

const width = computed({
  get: () => String(Math.min(requestedWidth.value ?? availableWidth.value, availableWidth.value)),
  set: (value: string) => {
    const next = Number(value);
    requestedWidth.value = next === availableWidth.value ? undefined : next;
  },
});

function formatWidth(value: string) {
  return `${value}px`;
}

const groups = [
  { value: "text", label: "텍스트" },
  { value: "number", label: "숫자" },
  { value: "choice", label: "선택" },
  { value: "temporal", label: "날짜와 시간" },
  { value: "file", label: "파일" },
];

const group = ref("text");

const sizeOptions = [{ value: "default", label: "기본값" }, ...controlSizes.map(value => ({ value, label: value }))];

const selectedSize = ref<string | null>("default");

const minimumWidth = computed(() => Math.min(320, Math.floor(availableWidth.value * 0.85)));

const submitted = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" wide :source="source">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="입력 종류">
        <UISelect :model-value="group" :options="groups" size="sm" :aria-labelledby="labelId"
          @update:model-value="group = $event ?? 'text'" />
      </PlaygroundExampleControl>
      <PlaygroundExampleControl v-slot="{ labelId }" label="컨트롤 크기">
        <UISelect v-model="selectedSize" :options="sizeOptions" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <PlaygroundExampleControl class="form-layout-example__width" label="폼 너비">
        <UISlider
          v-model="width"
          class="form-layout-example__slider"
          size="sm"
          label="폼 너비"
          :min="minimumWidth"
          :max="Math.max(1, availableWidth)"
          :disabled="availableWidth === 0"
          :format-value="formatWidth"
        />
        <span aria-hidden="true">{{ formatWidth(width) }}</span>
      </PlaygroundExampleControl>
    </template>
    <Example v-model:group="group" v-model:selected-size="selectedSize" v-model:submitted="submitted" v-model:available-width="availableWidth" :requested-width="requestedWidth" />
    <template v-if="group === 'text'" #footer>
      <output>{{ submitted }}</output>
    </template>
  </PlaygroundExample>
</template>

<style scoped>
.form-layout-example__width {
  flex: 1 1 18rem;
  font-size: var(--ui-font-size-metadata);
  font-variant-numeric: tabular-nums;
}

.form-layout-example__slider {
  flex: 1 1 8rem;
  min-inline-size: 0;
}
</style>
