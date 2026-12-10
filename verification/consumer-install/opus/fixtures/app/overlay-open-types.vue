<script setup lang="ts">
import { useOverlay } from "@connextable/ui";
const dialog = useOverlay({
  load(id: string) { return { heading: id }; },
});
</script>

<template>
  <AppDialog :controller="dialog" title="Document">
    <template #body="{ data }">{{ data.heading.toUpperCase() }}</template>
  </AppDialog>
  <AppDialog :controller="dialog" v-slot="{ ready, data }">
    <span v-if="ready">{{ data.heading }}</span>
  </AppDialog>
  <!-- @vue-expect-error -->
  <AppDialog :controller="dialog" :open="true" />
  <!-- @vue-expect-error -->
  <AppDialog :controller="dialog" default-open />
</template>
