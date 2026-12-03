<script setup lang="ts" generic="Input, Result">
import { createComponentEvents, type ComponentEventSource } from "../../component-events";
import type { AsyncWork } from "./actions";
import { useAsyncAction, type AsyncActionOutcome, type AsyncActionState, type AsyncActionStatusTransitionContext } from "./async-action-controller";

const props = defineProps<{ work: AsyncWork<Input, Result> }>();
type Events = { "change:status": [context: AsyncActionStatusTransitionContext<Awaited<Result>>] };
defineEmits<Events>();
const events = createComponentEvents<Events>();
defineExpose<ComponentEventSource<Events>>(events.source);

const { state, run, cancel } = useAsyncAction(
  (input: Input, context) => props.work(input, context),
  context => events.emit("change:status", context),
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
