<script setup lang="ts">
import { EditIcon } from '../shared/icons'
import { computed } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIButton from '../button/UIButton.vue'
import { editErrorMessage } from './tabular.editing'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  /** The cell's `cellError` while its save failed; its message shows under the cell while it is hovered, focused or current. */
  error?: unknown
  /** The cell's `errorID`, which the cell's `aria-describedby` names while its save failed. */
  errorId?: string
}>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const message = computed(() => editErrorMessage(props.error))

// The grid moves focus to the cell's editor when this click begins its edit.
const activateHandlers = defineComponentHandlers(UIButton, {
  click(event) { emit('click', event) },
})
</script>

<template>
  <UIButton
    variant="ghost"
    size="sm"
    layout="inline"
    block
    class="opus-tabular-edit-trigger"
    v-bind="{ ...$attrs, ...activateHandlers }"
    @keydown.enter.stop
    @keydown.space.stop
  >
    <span class="opus-tabular-edit-trigger__value"><slot /></span>
    <template #trailing><EditIcon /></template>
  </UIButton>
  <span v-if="message !== ''" :id="errorId" class="opus-tabular-edit-trigger__error">{{ message }}</span>
</template>

<style scoped>
.opus-tabular-edit-trigger {
  min-inline-size: 0;
  margin-block: calc((1em * var(--opus-line-height-body) - var(--opus-control-size-height)) / 2);
}

.opus-tabular-edit-trigger :deep(.opus-button__content) {
  inline-size: 100%;
}

.opus-tabular-edit-trigger__value {
  flex: 1;
  min-inline-size: 0;
}

:where([data-opus-tabular-align="end"]) .opus-tabular-edit-trigger__value {
  text-align: end;
}
</style>
