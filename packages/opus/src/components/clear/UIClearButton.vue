<script setup lang="ts">
import UIButton from '../button/UIButton.vue'
import { ClearIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { clearMessages } from './clear.messages'
import { clearRecipe } from './clear.style'

withDefaults(defineProps<{ label?: string | undefined; disabled?: boolean; text?: boolean; visible?: boolean | undefined }>(), { visible: true })
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const messages = useMessages('clear', clearMessages)
</script>

<template>
  <UIButton
    v-bind="clearRecipe({ button: text ? undefined : 'icon' }).button"
    :class="{ 'opus-clear-button--hidden': !visible }"
    :inert="!visible || undefined"
    type="button"
    size="sm"
    variant="ghost"
    :label="text ? undefined : label ?? messages.button"
    :disabled="disabled"
    @mousedown.prevent
    @keydown.enter.stop
    @keydown.space.stop
    @click.stop="emit('click', $event)"
  >
    <template #leading><ClearIcon /></template>
    <template v-if="text" #default>{{ label ?? messages.button }}</template>
  </UIButton>
</template>

<style scoped>
.opus-clear-button--hidden {
  visibility: hidden;
}
</style>
