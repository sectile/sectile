<script setup lang="ts">
import { X } from '@lucide/vue'
import UIButton from '../button/UIButton.vue'
import { clearRecipe } from './clear.style'

withDefaults(defineProps<{ label?: string | undefined; disabled?: boolean; text?: boolean; visible?: boolean | undefined }>(), { visible: true })
const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <UIButton
    v-bind="clearRecipe({ button: text ? undefined : 'icon' }).button"
    :class="{ 'ui-clear-button--hidden': !visible }"
    :inert="!visible || undefined"
    type="button"
    size="sm"
    variant="ghost"
    :label="text ? undefined : label ?? '값 지우기'"
    :disabled="disabled"
    @mousedown.prevent
    @keydown.enter.stop
    @keydown.space.stop
    @click.stop="emit('click', $event)"
  >
    <template #leading><X /></template>
    <template v-if="text" #default>{{ label ?? '값 지우기' }}</template>
  </UIButton>
</template>

<style scoped>
.ui-clear-button--hidden {
  visibility: hidden;
}
</style>
