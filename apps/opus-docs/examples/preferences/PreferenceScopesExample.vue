<script setup lang="ts">
import { providePreferences, type PreferenceStorageOption } from "@connextable/ui";
import WorkspaceGridPreference from "./compositions/WorkspaceGridPreference.vue"

const { storage = "local" } = defineProps<{ storage?: PreferenceStorageOption }>()
const namespace = "editor"
providePreferences({ namespace, storage })
</script>

<template>
  <div class="preference-scopes">
    <div class="preference-scopes__root">앱 이름 공간 <code>{{ namespace }}</code></div>
    <div class="preference-scopes__workspaces">
      <WorkspaceGridPreference namespace="print" label="인쇄 편집기" />
      <WorkspaceGridPreference namespace="web" label="웹 편집기" />
    </div>
  </div>
</template>

<style scoped>
.preference-scopes {
  display: grid;
  gap: var(--ui-space-lg);
  inline-size: min(100%, 44rem);
  margin-inline: auto;
}

.preference-scopes__root {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  overflow-wrap: anywhere;
}

.preference-scopes__workspaces {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
  gap: var(--ui-space-sm);
}
</style>
