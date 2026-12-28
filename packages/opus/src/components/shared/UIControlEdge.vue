<script setup lang="ts">
import type { Component } from 'vue'
import UIItemIcon from './UIItemIcon.vue'

// One part at an end of a control. `control-edge.css` places it, in the frame of a field and over a control alike.
defineProps<{ side: 'start' | 'end'; icon?: Component | undefined }>()
defineSlots<{ default?(): unknown }>()
</script>

<template>
  <span class="opus-control-edge" :class="`opus-control-edge--${side}`"><slot><UIItemIcon :icon="icon" /></slot></span>
</template>
