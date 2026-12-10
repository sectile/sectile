<script setup lang="ts">
import type { Component } from 'vue'
import { definedControlAttrs } from '../shared/control.attributes'
import UIButton, { type UIButtonProps } from './UIButton.vue'

export interface UIIconButtonProps extends Omit<UIButtonProps, 'block' | 'trailingIcon' | 'label' | 'icon'> {
  label: string
  icon: Component
  shape?: 'square' | 'circle'
}

const { shape = 'square', prefetch = undefined, noPrefetch = undefined, ...button } = defineProps<UIIconButtonProps>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <UIButton v-bind="definedControlAttrs({ ...button, prefetch, noPrefetch })" :data-ui-icon-button-shape="shape" @click="emit('click', $event)">
    <template v-if="$slots['loading']" #loading><slot name="loading" /></template>
    <template v-if="$slots['decoration']" #decoration><slot name="decoration" /></template>
  </UIButton>
</template>
