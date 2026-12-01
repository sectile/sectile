<script setup lang="ts" generic="Input, Result">
import type { AsyncWork } from "./actions";
import { useAsyncAction, type AsyncActionOutcome, type AsyncActionState } from "./async-action-controller";

const props = defineProps<{ work: AsyncWork<Input, Result> }>();
const { state, run, cancel } = useAsyncAction((input: Input, context) => props.work(input, context));

defineSlots<{
  default(scope: {
    state: AsyncActionState<Awaited<Result>>;
    run(input: Input): Promise<AsyncActionOutcome<Awaited<Result>>>;
    cancel(reason?: unknown): void;
  }): unknown;
}>();
</script>

<template>
  <slot :state="state" :run="run" :cancel="cancel" />
</template>
