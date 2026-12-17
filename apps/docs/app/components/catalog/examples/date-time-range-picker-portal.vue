<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/date-time-range-picker-portal.vue'

const portal = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="portal" variant="outline" size="sm" label="포털 사용" />
    </template>
    <!-- The dashed boundary clips its content, so only a portaled popup escapes it. -->
    <div class="portal-boundary">
      <Example :portal />
    </div>
  </InternalExample>
</template>

<style scoped>
.portal-boundary {
  box-sizing: border-box;
  max-inline-size: 100%;
  clip-path: inset(0 round var(--opus-control-radius));
  padding: var(--opus-space-md);
  padding-block-end: calc(var(--opus-space-md) + 3rem);
  border: 1px dashed var(--opus-color-border);
  border-radius: var(--opus-control-radius);
}
</style>
