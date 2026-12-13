<script setup lang="ts">
import { computed } from 'vue'
import { editErrorMessage, parseFailure, parseSuccess, useTabularEditorParts, type TabularEditorFeedback, type TabularEditorParseResult } from './tabular.editing'
import { useMessages } from '../shared/opus.messages'
import { tabularMessages } from './tabular.messages'

defineOptions({ inheritAttrs: false })
// The default slot replaces the error message, for feedback such as a conflict with the source's value.
defineSlots<{ default?: (feedback: TabularEditorFeedback) => unknown }>()

export interface TabularSelectOption {
  readonly value: string | number | boolean
  readonly label: string
  readonly disabled?: boolean
}

const props = withDefaults(defineProps<{
  /** The column this editor writes; the row is the one the editor is rendered in. */
  column: string
  rowID?: string
  /** The values the person can choose; the chosen option's `value` is what commits, whatever its type. */
  options: readonly TabularSelectOption[]
  /** What leaving the editor does: commit it (default; an invalid value is reverted), cancel it or leave it open. */
  blur?: 'commit' | 'cancel' | 'keep'
  /** `change` (default) commits the choice at once; `settle` waits for Enter or a blur. */
  commitOn?: 'settle' | 'change'
}>(), { commitOn: 'change' })

const { Editor, EditorError, editorTabIndex } = useTabularEditorParts('UITabularSelectEditor')
const messages = useMessages('tabular', tabularMessages)
const identity = computed(() => ({ column: props.column, ...(props.rowID === undefined ? {} : { rowID: props.rowID }) }))
const policy = computed(() => ({ commitOn: props.commitOn, ...(props.blur === undefined ? {} : { blur: props.blur }) }))
// The element holds text, so the choice is read back by position rather than parsed from its text.
const read = (element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): TabularEditorParseResult => {
  const option = element instanceof HTMLSelectElement ? props.options[element.selectedIndex] : undefined
  return option === undefined ? parseFailure(messages.value.valueRequired) : parseSuccess(option.value)
}
</script>

<template>
  <component :is="Editor" v-bind="{ ...identity, ...policy }" :read-value="read" as-child>
    <select class="opus-tabular-editor opus-tabular-editor--select" :tabindex="editorTabIndex" v-bind="$attrs">
      <option v-for="option in options" :key="String(option.value)" :value="String(option.value)" :disabled="option.disabled">
        {{ option.label }}
      </option>
    </select>
  </component>
  <component :is="EditorError" v-if="EditorError" v-bind="identity" class="opus-tabular-editor__error" v-slot="state">
    <slot v-bind="state as TabularEditorFeedback">{{ editErrorMessage(state.editError) }}</slot>
  </component>
</template>
