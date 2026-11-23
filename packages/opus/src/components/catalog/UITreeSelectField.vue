<script setup lang="ts">
import { TreeSelectInput } from "@sectile/vue/tree-select";
import UIFieldClear from "../clear/UIFieldClear.vue";
import UIOpeningIcon from "../UIOpeningIcon.vue";

defineOptions({ inheritAttrs: false });
defineProps<{ selected?: boolean; asChild?: boolean }>();
</script>

<template>
  <div class="ui-tree-select-field" :data-has-selection="selected || undefined">
    <TreeSelectInput v-bind="$attrs" :as-child="asChild"><slot /></TreeSelectInput>
    <UIFieldClear v-if="!asChild" />
    <UIOpeningIcon class="ui-tree-select-field__indicator" />
  </div>
</template>
