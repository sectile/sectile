<script setup lang="ts" generic="Input, Result">
import { createTransitionReporter, type TransitionHandler } from "../../component-transitions";
import type { AsyncWork } from "./actions";
import { useAsyncAction, type AsyncActionOutcome, type AsyncActionState, type AsyncActionStatusTransitionContext } from "./async-action-controller";

type Transitions = { status: AsyncActionStatusTransitionContext<Awaited<Result>> };
const props = defineProps<{ work: AsyncWork<Input, Result>; transition?: TransitionHandler<Transitions> }>();
const report = createTransitionReporter<Transitions>(() => props.transition);

const { state, run, cancel } = useAsyncAction(
  (input: Input, context) => props.work(input, context),
  context => report({ name: "status", ...context }),
);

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
