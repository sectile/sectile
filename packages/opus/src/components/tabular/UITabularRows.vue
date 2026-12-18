<script setup lang="ts">
import { OrderedTransitionGroup } from '../shared/ordered-transition-group'
</script>

<template>
  <OrderedTransitionGroup name="opus-tabular-rows">
    <slot />
  </OrderedTransitionGroup>
</template>

<style>
@layer opus.sectile {
  .opus-tabular-rows-move {
    transition: transform var(--opus-motion-standard) var(--opus-ease-out);
  }

  .opus-tabular-rows-enter-active {
    transition: opacity var(--opus-motion-fast) var(--opus-ease-out);
  }

  .opus-tabular-rows-enter-from {
    opacity: 0;
  }

  /* Remove outgoing rows before measuring the new table layout. */
  .opus-tabular-rows-leave-active {
    display: none;
  }
}
</style>
