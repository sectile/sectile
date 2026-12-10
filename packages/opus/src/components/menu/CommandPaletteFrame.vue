<script setup lang="ts">
import { useTemplateRef, watch } from 'vue'
import { UIDialog, UIDialogContent, UIDialogOverlay, UIDialogPortal, UIDialogTitle, UIDialogTrigger } from '../overlay/overlay.runtime'

const { open } = defineProps<{
  dialog: boolean
  open: boolean
  title: string
  inputElement?: HTMLElement | undefined
}>()
const emit = defineEmits<{ 'update:open': [open: boolean] }>()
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
    element.style.removeProperty('--ui-command-palette-visible-height')
    element.style.removeProperty('--ui-command-palette-visible-top')
    element.style.removeProperty('--ui-command-palette-preferred-top')
  }

  const fit = () => {
    // An on-screen keyboard can shrink the visible viewport without changing dvh.
    if (viewport.scale !== 1 || viewport.height >= view.innerHeight - 1) return reset()
    element.style.setProperty('--ui-command-palette-visible-height', `${viewport.height}px`)
    element.style.setProperty('--ui-command-palette-visible-top', `${viewport.offsetTop}px`)
    element.style.setProperty('--ui-command-palette-preferred-top', '0px')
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
  <UIDialog v-if="dialog" :open v-bind="inputElement === undefined ? {} : { initialFocus: inputElement }" @update:open="emit('update:open', $event)">
    <UIDialogTrigger v-if="$slots['trigger']" as-child><slot name="trigger" /></UIDialogTrigger>
    <UIDialogPortal>
      <UIDialogOverlay />
      <UIDialogContent as-child>
        <div ref="panel" class="ui-command-palette-dialog">
          <UIDialogTitle class="ui-command-palette-dialog__title">{{ title }}</UIDialogTitle>
          <slot />
        </div>
      </UIDialogContent>
    </UIDialogPortal>
  </UIDialog>
  <slot v-else />
</template>

<style scoped>
.ui-command-palette-dialog:not([hidden]) {
  --ui-command-palette-preferred-top: min(16dvh, 176px);
  --ui-command-palette-top: max(20px, env(safe-area-inset-top, 0px), var(--ui-command-palette-preferred-top));
  --ui-command-palette-bottom: max(var(--ui-space-lg), env(safe-area-inset-bottom, 0px));

  display: flex;
  flex-direction: column;
  gap: var(--ui-command-palette-dialog-gap, var(--ui-space-md));
  inset: calc(var(--ui-command-palette-top) + var(--ui-command-palette-visible-top, 0px))
    max(var(--ui-space-lg), env(safe-area-inset-right, 0px)) auto
    max(var(--ui-space-lg), env(safe-area-inset-left, 0px));
  translate: none;
  inline-size: auto;
  max-inline-size: 44rem;
  max-block-size: calc(var(--ui-command-palette-visible-height, 100dvh) - var(--ui-command-palette-top) - var(--ui-command-palette-bottom));
  margin-inline: auto;
  padding: var(--ui-command-palette-dialog-padding, var(--ui-space-lg));
  overflow: clip;
  transform-origin: center top;
}

.ui-command-palette-dialog__title {
  flex: none;
  overflow-wrap: anywhere;
}

@media (width <= 36rem), (height <= 36rem) {
  .ui-command-palette-dialog:not([hidden]) {
    --ui-command-palette-preferred-top: 0px;
    --ui-command-palette-dialog-gap: var(--ui-space-sm);
    --ui-command-palette-dialog-padding: var(--ui-space-md);
  }
}

@media (width <= 36rem), (height <= 36rem) and (pointer: coarse) {
  .ui-command-palette-dialog:not([hidden]) {
    inset: var(--ui-command-palette-visible-top, 0px) 0 auto;
    block-size: var(--ui-command-palette-visible-height, 100dvh);
    max-block-size: none;
    max-inline-size: none;
    margin: 0;
    padding: max(var(--ui-space-md), env(safe-area-inset-top, 0px))
      max(var(--ui-space-md), env(safe-area-inset-right, 0px))
      max(var(--ui-space-md), env(safe-area-inset-bottom, 0px))
      max(var(--ui-space-md), env(safe-area-inset-left, 0px));
    border: 0;
    border-radius: 0;
    box-shadow: none;
    transform: none;
    transition-property: opacity;
  }
}
</style>
