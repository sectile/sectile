<script setup lang="ts">
import { DownloadIcon } from '../shared/icons'
import { createTabularCSVExportAdapter, type TabularCSVExportResult, type TabularExportAdapter, type TabularExportOptions, type TabularExportScope } from '@sectile/tabular/interchange'
import type { TabularResult } from '@sectile/tabular'
import { computed, onScopeDispose, ref, useTemplateRef } from 'vue'
import { isMotionEnabled } from '../../styles/css-duration'
import UIButton from '../button/UIButton.vue'
import { UIMenuButton } from '../menu/menu.composition'
import { useMessages } from '../shared/opus.messages'
import { downloadText } from './tabular.download'
import { tabularMessages } from './tabular.messages'

const props = defineProps<{
  /**
   * Runs one export, such as `(adapter, options) => exportDataTable(table, adapter, options)`; the source's own
   * resolver answers the windows an all-matching export asks for. The menu owns the file, never the rows.
   */
  exporter: (adapter: TabularExportAdapter<TabularCSVExportResult>, options: Pick<TabularExportOptions, 'scope' | 'signal'>) => Promise<TabularResult<TabularCSVExportResult>>
  /** The downloaded file's name without its extension. */
  fileName?: string
  /** Which scopes the menu offers, in this order. */
  scopes?: readonly TabularExportScope[]
  /** Disables the selection scope while no row is selected. */
  selectionEmpty?: boolean
  unmountOnExit?: boolean
  /**
   * Where the outcome text of an export shows: `visible` (the default) beside the button, `hidden` for an
   * application that shows the outcome itself from `done` and `error`. Either way a polite live region announces it.
   */
  status?: 'visible' | 'hidden'
}>()

const emit = defineEmits<{
  /** An export finished and its file, named with its extension, was handed to the browser. */
  done: [details: { readonly scope: TabularExportScope; readonly rowCount: number; readonly fileName: string }]
  /** An export failed; nothing was downloaded. */
  error: [details: { readonly scope: TabularExportScope; readonly error: unknown }]
}>()

const messages = useMessages('tabular', tabularMessages)
const busy = ref(false)
// Counts outcomes so the text appears anew, and replays its fade, on every export.
const outcome = ref<{ readonly count: number; readonly text: string; readonly failed: boolean; readonly still: boolean } | null>(null)
const outcomeHost = useTemplateRef('outcomeHost')
let controller: AbortController | null = null
let lastCount = 0
// Leaving the page or removing the menu stops an export that is still reading rows.
onScopeDispose(() => controller?.abort())

const labels = computed<Readonly<Record<TabularExportScope, string>>>(() => ({
  view: messages.value.exportView,
  selection: messages.value.exportSelection,
  'all-matching': messages.value.exportAllMatching,
}))
const scopes = computed<readonly TabularExportScope[]>(() => props.scopes ?? ['view', 'selection', 'all-matching'])
const items = computed(() => scopes.value.map(scope => ({ id: scope, parentID: null, label: labels.value[scope] })))
// Only a scope the menu offers can be disabled; a table without selection offers no selection scope.
const disabledItems = computed(() => busy.value ? scopes.value : props.selectionEmpty && scopes.value.includes('selection') ? ['selection'] : [])

async function run(id: string) {
  const scope = id as TabularExportScope
  controller?.abort()
  controller = new AbortController()
  busy.value = true
  outcome.value = null
  // Without motion the result stays instead of fading out: a zero-length fade would end hidden.
  const report = (text: string, failed: boolean) => {
    outcome.value = { count: (lastCount += 1), text, failed, still: outcomeHost.value !== null && !isMotionEnabled(outcomeHost.value) }
  }
  try {
    const result = await props.exporter(createTabularCSVExportAdapter(), { scope, signal: controller.signal })
    if (!result.ok) {
      if (result.error.code !== 'interchange-aborted') { report(messages.value.exportFailed, true); emit('error', { scope, error: result.error }) }
      return
    }
    const fileName = `${props.fileName ?? 'export'}.csv`
    downloadText(result.value.text ?? '', fileName, 'text/csv')
    report(messages.value.exported({ rowCount: result.value.rowCount, fileName }), false)
    emit('done', { scope, rowCount: result.value.rowCount, fileName })
  } catch (error) {
    report(messages.value.exportFailed, true)
    emit('error', { scope, error })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <span class="opus-tabular-export">
    <UIMenuButton :items="items" :disabled-items="disabledItems" :unmount-on-exit="unmountOnExit" @invoke="run">
      <template #trigger>
        <UIButton size="sm" variant="outline" :aria-busy="busy || undefined">
          <template #leading>
            <DownloadIcon />
          </template>
          {{ messages.exportRows }}
        </UIButton>
      </template>
    </UIMenuButton>
    <span ref="outcomeHost" class="opus-tabular-export__outcome" :class="{ 'opus-tabular-visually-hidden': status === 'hidden' }" role="status">
      <span v-if="outcome" :key="outcome.count" :data-kind="outcome.failed ? 'failed' : 'done'" :data-still="outcome.still || undefined">{{ outcome.text }}</span>
    </span>
  </span>
</template>

<style>
@layer opus.sectile {
  .opus-tabular-export {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--opus-space-sm);
    min-inline-size: 0;
    max-inline-size: 100%;
  }

  .opus-tabular-export__outcome {
    min-inline-size: 0;
    color: var(--opus-color-text-muted);
    font-size: var(--opus-font-size-body-sm);
    overflow-wrap: anywhere;
  }

  /* A failure stays until the next export; a finished export fades by itself and the live region keeps the text for readers. */
  .opus-tabular-export__outcome > [data-kind="failed"] {
    color: var(--opus-color-danger-ink);
  }

  /* 2.4s at the default 220ms standard motion. Without motion the component marks the result `data-still`, which stays. */
  .opus-tabular-export__outcome > [data-kind="done"]:not([data-still]) {
    animation: opus-tabular-outcome-fade calc(var(--opus-motion-standard) * 2400 / 220) var(--opus-ease-out) forwards;
  }
}
</style>
