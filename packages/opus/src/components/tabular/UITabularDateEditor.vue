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
  /** `settle` (default) commits on Enter or a blur; `change` commits as soon as a complete date is chosen. */
  commitOn?: 'settle' | 'change'
  /** Whether an empty value commits `null`; otherwise it is refused. */
  nullable?: boolean
  /** The earliest and latest date, as `YYYY-MM-DD`. */
  min?: string
  max?: string
}>()

const { Editor, EditorError } = useTabularEditorParts('UITabularDateEditor')
const messages = useMessages('tabular', tabularMessages)
const identity = computed(() => ({ column: props.column, ...(props.rowID === undefined ? {} : { rowID: props.rowID }) }))
const policy = computed(() => ({
  ...(props.blur === undefined ? {} : { blur: props.blur }),
  ...(props.commitOn === undefined ? {} : { commitOn: props.commitOn }),
}))
// A date input answers an incomplete entry with an empty string, so empty means no date here too.
const parse = (text: string): TabularEditorParseResult => {
  if (text === '') return props.nullable ? parseSuccess(null) : parseFailure(messages.value.notADate)
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? parseSuccess(text) : parseFailure(messages.value.notADate)
}
</script>

<template>
  <component :is="Editor" v-bind="{ ...identity, ...policy }" :parse-value="parse" as-child>
    <input class="opus-tabular-editor opus-tabular-editor--date" type="date" tabindex="-1" :min="min" :max="max" v-bind="$attrs">
  </component>
  <component :is="EditorError" v-bind="identity" class="opus-tabular-editor__error" v-slot="state">
    <slot v-bind="state as TabularEditorFeedback">{{ editErrorMessage(state.editError) }}</slot>
  </component>
</template>
