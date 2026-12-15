<script setup lang="ts">
import { CalendarIcon } from '../shared/icons'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from '@sectile/vue/popover'
import { computed, ref, watch } from 'vue'
import UIButton from '../button/UIButton.vue'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import { useMessages } from '../shared/opus.messages'
import { UICalendar, type DateValue } from '../temporal/temporal.runtime'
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
  /** `settle` (default) commits on Enter or a blur; `change` commits as soon as a complete date is typed or picked. */
  commitOn?: 'settle' | 'change'
  /** Whether an empty value commits `null`; otherwise it is refused. */
  nullable?: boolean
  /** The earliest and latest date, as `YYYY-MM-DD`. */
  min?: string
  max?: string
}>()

const CalendarSurface = withAnimatedOverlayPart(PopoverContent, { frame: true })

const { Editor, EditorError, editorTabIndex } = useTabularEditorParts('UITabularDateEditor')
const messages = useMessages('tabular', tabularMessages)
const identity = computed(() => ({ column: props.column, ...(props.rowID === undefined ? {} : { rowID: props.rowID }) }))
const policy = computed(() => ({
  ...(props.blur === undefined ? {} : { blur: props.blur }),
  ...(props.commitOn === undefined ? {} : { commitOn: props.commitOn }),
}))

const pad = (value: number, width: number) => String(value).padStart(width, '0')
const isoOf = (value: DateValue) => `${pad(value.year, 4)}-${pad(value.month, 2)}-${pad(value.day, 2)}`
// A date is typed as year, month and day in that order, separated by `-`, `.` or `/`; an existing day is the only complete one.
const dateOf = (text: string): DateValue | null => {
  const match = /^(\d{4})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})\.?$/.exec(text.trim())
  if (match === null) return null
  const value = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
  const probe = new Date(Date.UTC(value.year, value.month - 1, value.day))
  return probe.getUTCFullYear() === value.year && probe.getUTCMonth() === value.month - 1 && probe.getUTCDate() === value.day ? value : null
}
const bound = (text: string | undefined) => text === undefined ? null : dateOf(text)
const min = computed(() => bound(props.min))
const max = computed(() => bound(props.max))
const bounds = computed(() => ({ ...min.value === null ? {} : { min: min.value }, ...max.value === null ? {} : { max: max.value } }))

const parse = (text: string): TabularEditorParseResult => {
  if (text.trim() === '') return props.nullable ? parseSuccess(null) : parseFailure(messages.value.notADate)
  const value = dateOf(text)
  if (value === null) return parseFailure(messages.value.notADate)
  const iso = isoOf(value)
  if (props.min !== undefined && min.value !== null && iso < isoOf(min.value)) return parseFailure(messages.value.onOrAfter(props.min))
  if (props.max !== undefined && max.value !== null && iso > isoOf(max.value)) return parseFailure(messages.value.onOrBefore(props.max))
  return parseSuccess(iso)
}

// The picker is a popup outside the cell, so focus inside it still belongs to the edit and leaving the field for it does not commit.
const ownsFocus = (node: Node) => node instanceof Element && node.closest('.opus-tabular-editor__picker, .opus-tabular-editor__calendar') !== null
const open = ref(false)
const field = ref<HTMLInputElement | null>(null)
const selected = ref<DateValue | null>(null)
watch(open, isOpen => { if (isOpen) selected.value = dateOf(field.value?.value ?? '') })

function pick(value: unknown) {
  const picked = value as DateValue | null
  const input = field.value
  if (input === null || picked === null) return
  input.value = isoOf(picked)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  open.value = false
  input.focus({ preventScroll: true })
}
</script>

<template>
  <component
    :is="Editor" v-bind="{ ...identity, ...policy }" :parse-value="parse" :owns-focus="ownsFocus" as-child
  >
    <input
      ref="field" class="opus-tabular-editor opus-tabular-editor--date" type="text" inputmode="numeric" autocomplete="off"
      placeholder="YYYY-MM-DD" :tabindex="editorTabIndex" v-bind="$attrs"
    >
  </component>
  <PopoverRoot v-model:open="open" side="bottom" align="end" :side-offset="6" strategy="fixed" auto-focus restore-focus>
    <PopoverTrigger as-child>
      <UIButton
        class="opus-tabular-editor__picker" size="sm" variant="ghost" :tabindex="editorTabIndex"
        :label="messages.openCalendar" :title="messages.openCalendar"
      >
        <template #leading><CalendarIcon /></template>
      </UIButton>
    </PopoverTrigger>
    <PopoverPortal>
      <CalendarSurface class="opus-tabular-editor__calendar">
        <UICalendar
          v-bind="bounds" :model-value="selected" :label="messages.openCalendar"
          @update:model-value="pick"
        />
      </CalendarSurface>
    </PopoverPortal>
  </PopoverRoot>
  <component :is="EditorError" v-if="EditorError" v-bind="identity" class="opus-tabular-editor__error" v-slot="state">
    <slot v-bind="state as TabularEditorFeedback">{{ editErrorMessage(state.editError) }}</slot>
  </component>
</template>

<style>
@layer opus.sectile {
  /* The picker button sits over the end of the editor, which leaves room for it. */
  .opus-tabular-editor__picker {
    --opus-control-size-height: var(--opus-tabular-action-size, var(--opus-control-height-small));
    --opus-control-size-padding-block: 0px;
    --opus-control-size-radius: var(--opus-radius-sm);

    position: absolute;
    z-index: 1;
    inset-block: 0;
    inset-inline-end: var(--opus-tabular-cell-padding);
    min-inline-size: var(--opus-control-size-height);
    margin-block: auto;
    color: var(--opus-color-text-muted);
  }

  /* The calendar belongs to the open editor; while the cell only shows its value the button is not there. */
  .opus-tabular-editor--date[hidden] ~ .opus-tabular-editor__picker.opus-tabular-editor__picker {
    display: none !important;
  }

  .opus-tabular-editor.opus-tabular-editor--date[data-part="editor"] {
    padding-inline-end: calc(var(--opus-tabular-action-size, 1.75rem) + var(--opus-space-xs));
  }
}
</style>
