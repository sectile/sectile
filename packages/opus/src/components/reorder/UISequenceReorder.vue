<script setup lang="ts" generic="ID extends string">
import { SequenceReorderRoot, type ReorderRootSlotProps, type SequenceReorderRootProps } from "@sectile/vue/reorder";
import { nextTick, useTemplateRef, watch } from "vue";
import { omitComponentListeners } from "../../component.events";
import { createTransitionReporter, type TransitionHandler } from "../../component.transitions";
import { captureFocus } from "../../utils/focus.restoration";
import { observeReorderInteraction, useReorderSelection, type ReorderInteractionTransitionContext } from "./reorder.selection";

defineOptions({ inheritAttrs: false });
type Transitions = { interaction: ReorderInteractionTransitionContext<NoInfer<ID>> };
const props = defineProps<SequenceReorderRootProps<ID> & { multiple?: boolean; transition?: TransitionHandler<Transitions> }>();
const selected = defineModel<readonly ID[]>("selected", { default: () => [] });
const emit = defineEmits<{
  "update:items": [items: readonly NoInfer<ID>[]];
}>();
const report = createTransitionReporter<Transitions>(() => props.transition);
const reportInteraction = observeReorderInteraction<ID>(context => report({ name: "interaction", ...context }));
defineSlots<{
  default?(state: ReorderRootSlotProps<ID>): unknown;
}>();

const selectedSources = useReorderSelection({
  multiple: () => props.multiple ?? false,
  locked: () => props.disabled ?? false,
  contains: id => props.items.includes(id),
  selected,
});

const root = useTemplateRef<InstanceType<typeof SequenceReorderRoot>>("root");
watch(() => props.items, async () => {
  const element = root.value?.$el;
  if (!(element instanceof HTMLElement)) return;
  const focus = captureFocus(element);
  if (!focus || !(focus.element instanceof HTMLElement)) return;
  const focused = focus.element;

  // Moving a keyed item can detach its focused element during the DOM patch.
  await nextTick();
  if (focus.status === "lost" && element.isConnected && element.contains(focused)) {
    focused.focus({ preventScroll: true });
  }
});
</script>

<template>
  <SequenceReorderRoot
    ref="root"
    v-bind="omitComponentListeners($attrs, 'onInteractionChange')"
    :items="items"
    :controlled="controlled"
    :getSourceIDs="getSourceIDs ?? selectedSources"
    :as="as"
    :as-child="asChild"
    :disabled="disabled"
    :handle-only="handleOnly"
    :label="label"
    :orientation="orientation"
    :role-description="roleDescription"
    :keyboard-mode="keyboardMode ?? (multiple ? 'preview' : undefined)"
    @update:items="emit('update:items', $event)"
    @interaction-change="reportInteraction"
    v-slot="state"
  >
    <slot v-bind="state" />
  </SequenceReorderRoot>
</template>
