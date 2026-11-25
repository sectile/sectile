<script setup lang="ts" generic="ID extends string">
import {
  TreeReorderRoot, type TreeReorderExpose, type TreeReorderNode,
  type TreeReorderRootProps, type TreeReorderRootSlotProps, type TreeReorderTarget,
} from "@sectile/vue/reorder";
import { computed, useTemplateRef } from "vue";
import { useReorderSelection, type ReorderInteractionChange } from "./reorder-selection";

defineOptions({ inheritAttrs: false });
type MovePredicate = NonNullable<TreeReorderRootProps<ID>["policies"]>["canMove"];
const props = defineProps<Omit<TreeReorderRootProps<ID>, "policies"> & {
  multiple?: boolean;
  canMove?: MovePredicate;
  capacity?: (parent: NoInfer<ID> | null) => number | undefined;
}>();
const policies = computed(() => ({ canMove: props.canMove, capacity: props.capacity }));
const selected = defineModel<readonly ID[]>("selected", { default: () => [] });
const emit = defineEmits<{
  "update:nodes": [nodes: readonly TreeReorderNode<NoInfer<ID>>[]];
  "interaction-change": [change: ReorderInteractionChange<NoInfer<ID>>];
}>();
defineSlots<{
  default?(state: TreeReorderRootSlotProps<ID>): unknown;
}>();
const root = useTemplateRef<TreeReorderExpose<ID>>("root");

const selectedSources = useReorderSelection({
  multiple: () => props.multiple ?? false,
  locked: () => Boolean(props.disabled || props.readonly),
  contains: id => props.nodes.some(node => node.id === id),
  selected,
});

defineExpose({
  element: computed(() => root.value?.element ?? null),
  move: (id: NoInfer<ID>, target: TreeReorderTarget<NoInfer<ID>>) => root.value?.move(id, target) ?? false,
  canMove: (id: NoInfer<ID>, target: TreeReorderTarget<NoInfer<ID>>) => root.value?.canMove(id, target) ?? false,
  focus: (id?: NoInfer<ID>) => root.value?.focus(id),
});
</script>

<template>
  <TreeReorderRoot
    ref="root"
    v-bind="{ ...$attrs, policies }"
    :nodes="nodes"
    :controlled="controlled"
    :getSourceIDs="getSourceIDs ?? selectedSources"
    :as="as"
    :as-child="asChild"
    :direction="direction"
    :disabled="disabled"
    :handle-only="handleOnly"
    :label="label"
    :layout="layout"
    :orientation="orientation"
    :readonly="readonly"
    :role-description="roleDescription"
    :keyboard-mode="keyboardMode ?? (multiple ? 'preview' : undefined)"
    @update:nodes="emit('update:nodes', $event)"
    @interaction-change="emit('interaction-change', $event)"
    v-slot="state"
  >
    <slot v-bind="state" />
  </TreeReorderRoot>
</template>
