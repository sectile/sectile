<script setup lang="ts">
import { AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@sectile/vue/alert-dialog'
import type { Component } from 'vue'
import DialogLayout from './DialogLayout.vue'
import { overlayPanelRecipe } from './overlay-panel.style'
import { withOverlayContentSlot } from './overlay-content-slot'

const Content = withOverlayContentSlot(AlertDialogContent)
const headings = [AlertDialogTitle, AlertDialogDescription]

const { as, asChild } = defineProps<{ as?: string | Component; asChild?: boolean }>()
defineSlots<{
  default?(): unknown
  'footer-leading'?(): unknown
  actions?(): unknown
}>()
</script>

<template>
  <Content :as="as" :as-child="asChild" :adopted-slot="asChild ? $slots['default'] : undefined" v-bind="overlayPanelRecipe({ surface: asChild ? undefined : 'alert' }).root">
    <DialogLayout v-if="!asChild" animate-size :headings="headings">
      <slot />
      <template v-if="$slots['footer-leading']" #footer-leading><slot name="footer-leading" /></template>
      <template v-if="$slots['actions']" #actions><slot name="actions" /></template>
    </DialogLayout>
  </Content>
</template>
