<script setup lang="ts">
import { Download } from '@lucide/vue'
import { createTabularCSVExportAdapter, type TabularCSVExportResult, type TabularExportAdapter, type TabularExportOptions, type TabularExportScope } from '@sectile/tabular/interchange'
import type { TabularResult } from '@sectile/tabular'
import { computed, onScopeDispose, ref } from 'vue'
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
}>()

const emit = defineEmits<{
  /** An export finished and its file was handed to the browser. */
  done: [details: { readonly scope: TabularExportScope; readonly rowCount: number }]
  /** An export failed; nothing was downloaded. */
  error: [details: { readonly scope: TabularExportScope; readonly error: unknown }]
}>()

const messages = useMessages('tabular', tabularMessages)
const busy = ref(false)
const failed = ref(false)
let controller: AbortController | null = null
// Leaving the page or removing the menu stops an export that is still reading rows.
onScopeDispose(() => controller?.abort())

const labels = computed<Readonly<Record<TabularExportScope, string>>>(() => ({
  view: messages.value.exportView,
  selection: messages.value.exportSelection,
  'all-matching': messages.value.exportAllMatching,
}))
const scopes = computed<readonly TabularExportScope[]>(() => props.scopes ?? ['view', 'selection', 'all-matching'])
const items = computed(() => scopes.value.map(scope => ({ id: scope, parentID: null, label: labels.value[scope] })))
const disabledItems = computed(() => busy.value ? scopes.value : props.selectionEmpty ? ['selection'] : [])

async function run(id: string) {
  const scope = id as TabularExportScope
  controller?.abort()
  controller = new AbortController()
  busy.value = true
  failed.value = false
  try {
    const result = await props.exporter(createTabularCSVExportAdapter(), { scope, signal: controller.signal })
    if (!result.ok) {
      if (result.error.code !== 'interchange-aborted') { failed.value = true; emit('error', { scope, error: result.error }) }
      return
    }
    downloadText(result.value.text ?? '', `${props.fileName ?? 'export'}.csv`, 'text/csv')
    emit('done', { scope, rowCount: result.value.rowCount })
  } catch (error) {
    failed.value = true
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
            <Download />
          </template>
          {{ messages.exportRows }}
        </UIButton>
      </template>
    </UIMenuButton>
    <span v-if="failed" class="opus-tabular-export__error" role="status">{{ messages.exportFailed }}</span>
  </span>
</template>

<style>
@layer opus.sectile {
  .opus-tabular-export {
    display: inline-flex;
    align-items: center;
    gap: var(--opus-space-sm);
  }

  .opus-tabular-export__error {
    color: var(--opus-color-danger);
    font-size: var(--opus-font-size-body-sm);
  }
}
</style>
