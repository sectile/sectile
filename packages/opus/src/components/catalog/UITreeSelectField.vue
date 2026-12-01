<script setup lang="ts">
import { TreeSelectInput } from "@sectile/vue/tree-select";
import UIFieldClear from "../clear/UIFieldClear.vue";
import UIOpeningIcon from "../UIOpeningIcon.vue";
import { defineRecipe } from "../recipe-variants";

defineOptions({ inheritAttrs: false });
defineProps<{ selected?: boolean; asChild?: boolean }>();

const treeSelectFieldRecipe = defineRecipe({
  slots: { root: { class: "ui-tree-select-field" } },
  variants: { selection: { hasValue: { root: { "data-has-selection": "true" } } } },
});
</script>

<template>
  <div v-bind="treeSelectFieldRecipe({ selection: selected ? 'hasValue' : undefined }).root">
    <TreeSelectInput v-bind="$attrs" :as-child="asChild"><slot /></TreeSelectInput>
    <UIFieldClear v-if="!asChild" />
    <UIOpeningIcon class="ui-tree-select-field__indicator" />
  </div>
</template>
