<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../shared/opus.messages'
import { editErrorMessage, parseFailure, parseSuccess, useTabularEditorParts, type TabularEditorFeedback, type TabularEditorParseResult } from './tabular.editing'
import { tabularMessages } from './tabular.messages'

defineOptions({ inheritAttrs: false })
// The default slot replaces the error message, for feedback such as a conflict with the source's value.
defineSlots<{ default?: (feedback: TabularEditorFeedback) => unknown }>()
const props = withDefaults(defineProps<{
  /** The column this editor writes; the row is the one the editor is rendered in. */
  column: string
  rowID?: string
  /** What leaving the editor does: commit it (default; an invalid value is reverted), cancel it or leave it open. */
  blur?: 'commit' | 'cancel' | 'keep'
  /** `settle` (default) commits on Enter or a blur; `change` also commits on every change. */
  commitOn?: 'settle' | 'change'
  /** Whether an empty value commits `null`; otherwise it is refused. */
  nullable?: boolean
  /** Whether a fractional value is refused. */
  integer?: boolean
  min?: number
  max?: number
  step?: number | 'any'
}>(), { step: 'any' })

const { Editor, EditorError, editorTabIndex } = useTabularEditorParts('UITabularNumberEditor')
const messages = useMessages('tabular', tabularMessages)
const identity = computed(() => ({ column: props.column, ...(props.rowID === undefined ? {} : { rowID: props.rowID }) }))
const policy = computed(() => ({
  ...(props.blur === undefined ? {} : { blur: props.blur }),
  ...(props.commitOn === undefined ? {} : { commitOn: props.commitOn }),
}))
const parse = (text: string): TabularEditorParseResult => {
  if (text.trim() === '') return props.nullable ? parseSuccess(null) : parseFailure(messages.value.valueRequired)
  const value = Number(text)
  if (!Number.isFinite(value)) return parseFailure(messages.value.notANumber)
  if (props.integer && !Number.isInteger(value)) return parseFailure(messages.value.notAnInteger)
  if (props.min !== undefined && value < props.min) return parseFailure(messages.value.atLeast(props.min))
  return props.max !== undefined && value > props.max ? parseFailure(messages.value.atMost(props.max)) : parseSuccess(value)
}

// The cell holds a text input that Sectile parses, not the browser's number input with its spinner, so the
// arrow keys step by `step` here. An empty or unparsable draft steps from zero or not at all.
function stepByKey(event: KeyboardEvent) {
  if (props.step === 'any' || event.defaultPrevented || event.isComposing) return
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
  const input = event.currentTarget as HTMLInputElement
  const current = input.value.trim() === '' ? 0 : Number(input.value)
  if (!Number.isFinite(current)) return
  event.preventDefault()
  event.stopPropagation()
  const decimals = (String(props.step).split('.')[1] ?? '').length
  const stepped = Number((current + (event.key === 'ArrowUp' ? props.step : -props.step)).toFixed(decimals))
  const clamped = Math.min(props.max ?? Infinity, Math.max(props.min ?? -Infinity, stepped))
  input.value = String(clamped)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
</script>

<template>
  <component :is="Editor" v-bind="{ ...identity, ...policy }" :parse-value="parse" as-child>
    <input
      class="opus-tabular-editor opus-tabular-editor--number" type="text" inputmode="decimal" autocomplete="off" :tabindex="editorTabIndex"
      v-bind="$attrs" @keydown="stepByKey"
    >
  </component>
  <component :is="EditorError" v-if="EditorError" v-bind="identity" class="opus-tabular-editor__error" v-slot="state">
    <slot v-bind="state as TabularEditorFeedback">{{ editErrorMessage(state.editError) }}</slot>
  </component>
</template>
