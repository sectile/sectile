<script setup lang="ts">
import UIFieldClear from "./UIFieldClear.vue";
import { useFieldClear } from "./clearable";
import { controlRecipe, type ControlSize } from "../shared/control-recipes";
import { clearRecipe } from "./clear-recipe";

withDefaults(defineProps<{ active?: boolean; indicator?: boolean; size?: ControlSize }>(), { active: true });
const enabled = useFieldClear()?.enabled;
</script>

<template>
  <span
    v-if="enabled && active !== false"
    v-bind="{ ...clearRecipe({ placement: indicator ? 'trigger' : 'input' }).frame, ...controlRecipe({ size }).root }"
  >
    <slot />
    <UIFieldClear />
  </span>
  <slot v-else />
</template>
