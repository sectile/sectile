<script setup lang="ts">
import { providePreferences, type PreferenceStorageOption } from "@connextable/ui";
import ProjectLayout from "./ProjectLayout.vue"

const { storage = "local" } = defineProps<{ storage?: PreferenceStorageOption }>()
providePreferences({ namespace: "project-console", storage })
</script>

<template>
  <ProjectLayout />
</template>
