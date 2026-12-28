<script setup lang="ts">
import type { Component } from 'vue'
import UIControlEdge from '../shared/UIControlEdge.vue'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'

defineProps<{ icon?: Component | undefined; hideIndicator?: boolean }>()
defineSlots<{
  default?(): unknown
  leading?(): unknown
  /** What stands in place of the mark that opens the popup. */
  trailing?(): unknown
}>()
</script>

<template>
  <UIControlEdge v-if="icon || $slots['leading']" side="start" :icon="icon" aria-hidden="true"><slot name="leading" /></UIControlEdge>
  <span class="opus-popup-trigger__content"><slot /></span>
  <UIControlEdge v-if="!hideIndicator || $slots['trailing']" side="end" class="opus-popup-trigger__indicator" aria-hidden="true">
    <UIOpeningIcon>
      <template v-if="$slots['trailing']" #default><slot name="trailing" /></template>
    </UIOpeningIcon>
  </UIControlEdge>
</template>
