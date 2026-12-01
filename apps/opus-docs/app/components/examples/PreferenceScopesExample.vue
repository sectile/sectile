<script setup lang="ts">
import { providePreferences } from "@connextable/ui";
import WorkspaceGridPreference from "./compositions/WorkspaceGridPreference.vue";

const namespace = "docs-preference-preview";
providePreferences({ namespace, storage: "local" });
</script>

<template>
  <div class="preference-scopes">
    <div class="preference-scopes__root">
      <strong>앱 범위</strong>
      <code>{{ namespace }}</code>
      <span>로컬 저장</span>
    </div>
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
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--ui-space-2xs) var(--ui-space-sm);
  padding: var(--ui-space-sm) var(--ui-space-md);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-accent);
}

.preference-scopes__root::after {
  position: absolute;
  inset-block-start: 100%;
  inset-inline-start: 50%;
  block-size: var(--ui-space-lg);
  border-inline-start: var(--ui-frame-border-width) solid var(--ui-color-border-strong);
  content: "";
}

.preference-scopes__root code { overflow-wrap: anywhere; }

.preference-scopes__root > span {
  margin-inline-start: auto;
  font-size: var(--ui-font-size-body-sm);
}

.preference-scopes__workspaces {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
  gap: var(--ui-space-sm);
}
</style>
