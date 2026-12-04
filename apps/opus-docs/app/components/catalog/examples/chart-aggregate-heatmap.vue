<script setup lang="ts">
import { shallowRef } from "vue";
import Example, { averages, samples } from "../sources/chart-aggregate-heatmap.vue";

const projection = shallowRef<ExampleResult["projection"]>();

type ExampleResult = Pick<Parameters<NonNullable<InstanceType<typeof import("#components")["UIChart"]>["$slots"]["default"]>>[0], "projection">;

const detail = samples.filter(sample => sample.region === "싱가포르" && sample.hour === "16시");

const measurements = detail.map(sample => sample.latency).join(", ");

defineOptions({ inheritAttrs: false });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:projection="projection" />
    <template #footer>
          <output v-if="projection">
            측정 {{ samples.length }}건 → 평균 셀 {{ projection.diagnostics.emittedPrimitives }}개.
            싱가포르 16시의 {{ measurements }}ms는 평균 {{ averages[2]?.[4] }}ms입니다.
          </output>
        </template>
  </PlaygroundExample>
</template>
