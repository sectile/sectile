<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../shared/opus.messages'
import { editErrorMessage, parseFailure, parseSuccess, useTabularEditorParts, type TabularEditorFeedback, type TabularEditorParseResult } from './tabular.editing'
import { tabularMessages } from './tabular.messages'

defineOptions({ inheritAttrs: false })
// The default slot replaces the error message, for feedback such as a conflict with the source's value.
defineSlots<{ default?: (feedback: TabularEditorFeedback) => unknown }>()
const props = defineProps<{
  /** The column this editor writes; the row is the one the editor is rendered in. */
  column: string
  rowID?: string
  /** What leaving the editor does: commit it (default; an invalid value is reverted), cancel it or leave it open. */
  blur?: 'commit' | 'cancel' | 'keep'
  /** `settle` (default) commits on Enter or a blur; `change` also commits on every change. */
  commitOn?: 'settle' | 'change'
  /** Whether an empty value is refused. */
  required?: boolean
  placeholder?: string
  /** Turns the text into the value to commit; the default commits the text itself. */
  parseValue?: (value: string) => TabularEditorParseResult
}>()

const { Editor, EditorError, editorTabIndex } = useTabularEditorParts('UITabularTextEditor')
const messages = useMessages('tabular', tabularMessages)
const identity = computed(() => ({ column: props.column, ...(props.rowID === undefined ? {} : { rowID: props.rowID }) }))
const policy = computed(() => ({
  ...(props.blur === undefined ? {} : { blur: props.blur }),
  ...(props.commitOn === undefined ? {} : { commitOn: props.commitOn }),
}))
const parse = (text: string): TabularEditorParseResult => {
  if (props.required && text.trim() === '') return parseFailure(messages.value.valueRequired)
  return props.parseValue === undefined ? parseSuccess(text) : props.parseValue(text)
}
</script>

<template>
  <component :is="Editor" v-bind="{ ...identity, ...policy }" :parse-value="parse" as-child>
    <input class="opus-tabular-editor" type="text" :tabindex="editorTabIndex" :placeholder="placeholder" v-bind="$attrs">
  </component>
  <component :is="EditorError" v-if="EditorError" v-bind="identity" class="opus-tabular-editor__error" v-slot="state">
    <slot v-bind="state as TabularEditorFeedback">{{ editErrorMessage(state.editError) }}</slot>
  </component>
</template>
