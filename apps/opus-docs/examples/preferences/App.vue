<script setup lang="ts">
import { AppProvider, providePreferences } from "@connextable/ui"
import ProjectLayout from "./ProjectLayout.vue"

providePreferences({ namespace: "project-console", storage: "local" })
</script>

<template>
  <AppProvider>
    <ProjectLayout />
  </AppProvider>
</template>
