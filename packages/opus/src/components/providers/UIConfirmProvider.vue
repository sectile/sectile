<script lang="ts">
import type { ConfirmOptions } from '../headless/confirm'
import type { OverlayController } from '../overlay/overlay.controller'

/** State of the slot that renders the confirmation dialog. */
export interface ConfirmDialogState {
  /** For a dialog that takes no `controller`. */
  open: boolean
  /** Opens the dialog for each request. A close by the user cancels the request. */
  controller: OverlayController<Readonly<ConfirmOptions>, Readonly<ConfirmOptions>>
  /** The request the dialog shows, also while it leaves. */
  request: Readonly<ConfirmOptions>
  accept(): void
  cancel(): void
}
</script>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { provideUIConfirmation } from '../headless/confirm'
import { overlayRuntime, useOverlay } from '../overlay/overlay.controller'

defineSlots<{
  default(state: { confirm(request: ConfirmOptions): Promise<boolean> }): unknown
  dialog(state: ConfirmDialogState): unknown
}>()

const { open, request, settle, confirm: start } = provideUIConfirmation()
const owner = Symbol()
const confirm = (options: ConfirmOptions) => start(options, owner)
const accept = () => settle(true)
const cancel = () => settle(false)

const controller = useOverlay({ load: (input: Readonly<ConfirmOptions>) => input })
const { available, view } = controller[overlayRuntime]
// A dialog that is leaving keeps the request it showed until it opens for the next one.
const shown = computed(() => view.value.ready ? view.value.data : request.value)

// Also opens a dialog that is loaded only after the confirmation was requested.
watch(() => open.value && available.value ? request.value : undefined, async (next, previous) => {
  if (!next) {
    if (previous) void controller.close()
    return
  }
  const { status } = await controller.requestOpen(next)
  if (status !== 'accepted' && open.value && request.value === next) cancel()
}, { flush: 'sync' })
watch(controller.open, shows => { if (!shows) cancel() }, { flush: 'sync' })
</script>

<template>
  <slot :confirm="confirm" />
  <slot v-if="shown" name="dialog" :open="open" :controller="controller" :request="shown" :accept="accept" :cancel="cancel" />
</template>
