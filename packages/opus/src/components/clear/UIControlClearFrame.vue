<script setup lang="ts">
import UIFieldClear from './UIFieldClear.vue'
import { useFieldClear } from './clearable'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { clearRecipe } from './clear.style'

withDefaults(defineProps<{ active?: boolean; indicator?: boolean; size?: ControlSize | undefined }>(), { active: true })
const enabled = useFieldClear()?.enabled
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
