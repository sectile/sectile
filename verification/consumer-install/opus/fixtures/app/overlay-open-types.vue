<script setup lang="ts">
import { useOverlay } from '@sectile/opus'
const open = defineModel<boolean>('open')
const dialog = useOverlay({
  load(id: string) { return { heading: id } },
})
</script>

<template>
  <AppDialog :controller="dialog" title="Document">
    <template #body="{ data }">{{ data.heading.toUpperCase() }}</template>
  </AppDialog>
  <AppDialog :controller="dialog" v-slot="{ ready, data }">
    <span v-if="ready">{{ data.heading }}</span>
  </AppDialog>
  <!-- @vue-expect-error -->
  <AppDialog :controller="dialog" default-open />
  <AppDialog title="Document" default-open />
  <!-- @vue-expect-error -->
  <AppDialog title="Document" :open="true" />
  <!-- @vue-expect-error -->
  <AppDialog v-model:open="open" title="Document" />
  <!-- @vue-expect-error -->
  <AppDialog title="Document" @update:open="() => {}" />
</template>
