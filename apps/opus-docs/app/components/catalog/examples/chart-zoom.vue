<script setup lang="ts">
import { shallowRef } from "vue";
import Example, { axes } from "../sources/chart-zoom.vue";

const state = shallowRef<ExampleResult["state"]>();

type ExampleResult = Pick<Parameters<NonNullable<InstanceType<typeof import("#components")["UIChart"]>["$slots"]["default"]>>[0], "state">;

defineOptions({ inheritAttrs: false });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:state="state" />
    <template #footer>
        <output aria-live="off">
          <span v-for="({ axisID, visible }, index) in state?.view?.axes" :key="axisID">
            <template v-if="visible.kind === 'continuous'">
              {{ index ? ", " : "" }}{{ axes.find(axis => axis.id === axisID)?.label }}
              {{ visible.minimum.toFixed(0) }}–{{ visible.maximum.toFixed(0) }}
            </template>
          </span>
        </output>
      </template>
  </PlaygroundExample>
</template>
