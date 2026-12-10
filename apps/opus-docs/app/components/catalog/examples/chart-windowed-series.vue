<script setup lang="ts">
import { type ComponentHandlers } from "@connextable/ui";
import { computed, ref, shallowRef } from "vue";
import Example, { minutesPerDay, number, time, timeWindow } from "../sources/chart-windowed-series.vue";

const result = shallowRef<ExampleResult>();

const projection = computed(() => result.value?.projection ?? null);

const state = computed(() => result.value?.state ?? null);

type ViewState = Parameters<NonNullable<ComponentHandlers<"Chart">["update:view"]>>[0];

type ExampleResult = Pick<Parameters<NonNullable<InstanceType<typeof import("#components")["UIChart"]>["$slots"]["default"]>>[0], "projection" | "state">;

const sampleCount = ref(0);

function windowLabel(view: ViewState) {
  const { minimum, maximum } = timeWindow(view);
  return time.formatRange(minimum, maximum);
}

defineOptions({ inheritAttrs: false });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:result="result" v-model:sample-count="sampleCount" />
    <template #footer>
        <output v-if="projection" aria-live="off">
          {{ windowLabel(state?.view ?? null) }} UTC
          <br>
          캐시한 관측값 {{ number.format(sampleCount) }}개 ({{ sampleCount / minutesPerDay }}일),
          그린 점 {{ number.format(projection.diagnostics.emittedPrimitives) }}개
        </output>
      </template>
  </PlaygroundExample>
</template>
