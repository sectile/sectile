<script setup lang="ts">
import { CopyIcon } from '../shared/icons'
import { getTabularRangeValues, serializeTabularHTMLTable, serializeTabularTSV, type TabularRangeProjection } from '@sectile/tabular/interchange'
import { ref, useTemplateRef } from 'vue'
import { isMotionEnabled } from '../../styles/css-duration'
import UIButton from '../button/UIButton.vue'
import { useMessages } from '../shared/opus.messages'
import { tabularMessages } from './tabular.messages'

const props = defineProps<{
  /** The Grid or TreeGrid controller whose cell range, or current cell, is copied. */
  controller: { getProjection(): TabularRangeProjection }
  /** Columns to leave out of the copied text, such as a selection column that holds no data. */
  exclude?: readonly string[]
  /**
   * Where the outcome text shows: `visible` (the default) beside the button, `hidden` for an application that
   * shows the outcome itself from `copied` and `error`. Either way a polite live region announces it.
   */
  status?: 'visible' | 'hidden'
}>()

const emit = defineEmits<{
  /** The range was written to the clipboard. */
  copied: [details: { readonly rowCount: number; readonly columnCount: number }]
  /** Nothing was copied: `no-cell` when there is no range or current cell, `clipboard` when the browser refused the write. */
  error: [details: { readonly error: unknown; readonly reason: 'no-cell' | 'clipboard' }]
}>()

const messages = useMessages('tabular', tabularMessages)
// Counts copies so the outcome text appears anew, and replays its fade, on every press.
const outcome = ref<{ readonly kind: 'copied' | 'failed'; readonly count: number; readonly reason?: 'no-cell'; readonly still: boolean } | null>(null)
const outcomeHost = useTemplateRef('outcomeHost')
// Without motion the confirmation stays instead of fading out: a zero-length fade would end hidden.
const still = () => outcomeHost.value !== null && !isMotionEnabled(outcomeHost.value)

async function copy() {
  // The matrix is serialized synchronously, in the same task as the click, which Safari requires of a clipboard write.
  const range = getTabularRangeValues(props.controller.getProjection())
  if (!range.ok) { fail(range.error, 'no-cell'); return }
  const { columnIDs } = range.value
  const kept = props.exclude === undefined || props.exclude.length === 0 ? null : columnIDs.flatMap((id, index) => props.exclude!.includes(id) ? [] : [index])
  const values = kept === null ? range.value.values : range.value.values.map(row => kept.map(index => row[index]!))
  const text = serializeTabularTSV(values)
  try {
    if (typeof ClipboardItem === 'function' && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({
        'text/plain': new Blob([text], { type: 'text/plain' }),
        'text/html': new Blob([serializeTabularHTMLTable(values)], { type: 'text/html' }),
      })])
    } else {
      await navigator.clipboard.writeText(text)
    }
    outcome.value = { kind: 'copied', count: (outcome.value?.count ?? 0) + 1, still: still() }
    emit('copied', { rowCount: values.length, columnCount: values[0]?.length ?? 0 })
  } catch (error) {
    fail(error, 'clipboard')
  }
}

function fail(error: unknown, reason: 'no-cell' | 'clipboard') {
  outcome.value = { kind: 'failed', count: (outcome.value?.count ?? 0) + 1, still: still(), ...reason === 'no-cell' ? { reason } : {} }
  emit('error', { error, reason })
}
</script>

<template>
  <span class="opus-tabular-copy">
    <UIButton size="sm" variant="outline" :data-state="outcome?.kind" @click="copy">
      <template #leading>
        <CopyIcon />
      </template>
      {{ messages.copyRange }}
    </UIButton>
    <span ref="outcomeHost" class="opus-tabular-copy__outcome" :class="{ 'opus-tabular-visually-hidden': status === 'hidden' }" role="status">
      <span v-if="outcome" :key="outcome.count" :data-kind="outcome.kind" :data-still="outcome.still || undefined">{{ outcome.kind === 'copied' ? messages.copied : outcome.reason === 'no-cell' ? messages.copyNoCell : messages.copyFailed }}</span>
    </span>
  </span>
</template>

<style>
@layer opus.sectile {
  .opus-tabular-copy {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--opus-space-sm);
    min-inline-size: 0;
    max-inline-size: 100%;
  }

  .opus-tabular-copy__outcome {
    min-inline-size: 0;
    color: var(--opus-color-text-muted);
    font-size: var(--opus-font-size-body-sm);
    overflow-wrap: anywhere;
  }

  .opus-tabular-copy__outcome > [data-kind="failed"] {
    color: var(--opus-color-danger-ink);
  }

  /* The confirmation fades by itself, so no timer has to remove it; the live region keeps the text for readers. */
  /* 2.4s at the default 220ms standard motion. Without motion the component marks the confirmation `data-still`, which stays. */
  .opus-tabular-copy__outcome > [data-kind="copied"]:not([data-still]) {
    animation: opus-tabular-outcome-fade calc(var(--opus-motion-standard) * 2400 / 220) var(--opus-ease-out) forwards;
  }
}
</style>
