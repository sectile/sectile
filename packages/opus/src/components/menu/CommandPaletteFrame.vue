<script setup lang="ts">
import type { LayerCloseReason, PopupOpenChangeRequestDetails } from '@sectile/vue/dialog'
import { useTemplateRef, watch } from 'vue'
import { ControlledDialog } from '../overlay/overlay-panel.composition'
import { UIDialogContent, UIDialogOverlay, UIDialogPortal, UIDialogTitle, UIDialogTrigger } from '../overlay/overlay.runtime'

const { open } = defineProps<{
  dialog: boolean
  open: boolean
  title: string
  inputElement?: HTMLElement | undefined
  closeOnEscape: boolean
  closeOnInteractOutside: boolean
  unmountOnExit: boolean
}>()
const emit = defineEmits<{
  'update:open': [open: boolean]
  openChangeRequest: [details: PopupOpenChangeRequestDetails]
  afterClose: []
}>()
const root = useTemplateRef<{ requestClose(reason?: LayerCloseReason): void }>('root')
defineExpose({ requestClose: (reason?: LayerCloseReason) => { root.value?.requestClose(reason) } })
defineSlots<{
  default?(): unknown
  trigger?(): unknown
}>()

const panel = useTemplateRef<HTMLDivElement>('panel')
watch(() => open ? panel.value : null, (element, _, onCleanup) => {
  const view = element?.ownerDocument.defaultView
  const viewport = view?.visualViewport
  if (!element || !view || !viewport) return

  const reset = () => {
    element.style.removeProperty('--opus-command-palette-visible-height')
    element.style.removeProperty('--opus-command-palette-visible-top')
    element.style.removeProperty('--opus-command-palette-preferred-top')
  }

  const fit = () => {
    // An on-screen keyboard can shrink the visible viewport without changing dvh.
    if (viewport.scale !== 1 || viewport.height >= view.innerHeight - 1) return reset()
    element.style.setProperty('--opus-command-palette-visible-height', `${viewport.height}px`)
    element.style.setProperty('--opus-command-palette-visible-top', `${viewport.offsetTop}px`)
    element.style.setProperty('--opus-command-palette-preferred-top', '0px')
  }

  fit()
  viewport.addEventListener('resize', fit)
  viewport.addEventListener('scroll', fit)
  onCleanup(() => {
    viewport.removeEventListener('resize', fit)
    viewport.removeEventListener('scroll', fit)
    reset()
  })
}, { flush: 'post' })
</script>

<template>
  <ControlledDialog v-if="dialog" ref="root" :open :close-on-escape="closeOnEscape" :close-on-interact-outside="closeOnInteractOutside"
    :unmount-on-exit="unmountOnExit" v-bind="inputElement === undefined ? {} : { initialFocus: inputElement }"
    @update:open="emit('update:open', $event)" @open-change-request="emit('openChangeRequest', $event)" @after-close="emit('afterClose')">
    <UIDialogTrigger v-if="$slots['trigger']" as-child><slot name="trigger" /></UIDialogTrigger>
    <UIDialogPortal>
      <UIDialogOverlay />
      <UIDialogContent as-child>
        <div ref="panel" class="opus-command-palette-dialog">
          <UIDialogTitle class="opus-command-palette-dialog__title">{{ title }}</UIDialogTitle>
          <slot />
        </div>
      </UIDialogContent>
    </UIDialogPortal>
  </ControlledDialog>
  <slot v-else />
</template>

<style scoped>
.opus-command-palette-dialog:not([hidden]) {
  --opus-command-palette-preferred-top: min(16dvh, 176px);
  --opus-command-palette-top: max(20px, env(safe-area-inset-top, 0px), var(--opus-command-palette-preferred-top));
  --opus-command-palette-bottom: max(var(--opus-space-lg), env(safe-area-inset-bottom, 0px));

  display: flex;
  flex-direction: column;
  gap: var(--opus-command-palette-dialog-gap, var(--opus-space-md));
  inset: calc(var(--opus-command-palette-top) + var(--opus-command-palette-visible-top, 0px))
    max(var(--opus-space-lg), env(safe-area-inset-right, 0px)) auto
    max(var(--opus-space-lg), env(safe-area-inset-left, 0px));
  translate: none;
  inline-size: auto;
  max-inline-size: 44rem;
  max-block-size: calc(var(--opus-command-palette-visible-height, 100dvh) - var(--opus-command-palette-top) - var(--opus-command-palette-bottom));
  margin-inline: auto;
  padding: var(--opus-command-palette-dialog-padding, var(--opus-space-lg));
  overflow: clip;
  transform-origin: center top;
}

.opus-command-palette-dialog__title {
  flex: none;
  overflow-wrap: anywhere;
}

@media (width <= 36rem), (height <= 36rem) {
  .opus-command-palette-dialog:not([hidden]) {
    --opus-command-palette-preferred-top: 0px;
    --opus-command-palette-dialog-gap: var(--opus-space-sm);
    --opus-command-palette-dialog-padding: var(--opus-space-md);
  }
}

@media (width <= 36rem), (height <= 36rem) and (pointer: coarse) {
  .opus-command-palette-dialog:not([hidden]) {
    inset: var(--opus-command-palette-visible-top, 0px) 0 auto;
    block-size: var(--opus-command-palette-visible-height, 100dvh);
    max-block-size: none;
    max-inline-size: none;
    margin: 0;
    padding: max(var(--opus-space-md), env(safe-area-inset-top, 0px))
      max(var(--opus-space-md), env(safe-area-inset-right, 0px))
      max(var(--opus-space-md), env(safe-area-inset-bottom, 0px))
      max(var(--opus-space-md), env(safe-area-inset-left, 0px));
    border: 0;
    border-radius: 0;
    box-shadow: none;
    transform: none;
    transition-property: opacity;
  }
}
</style>
