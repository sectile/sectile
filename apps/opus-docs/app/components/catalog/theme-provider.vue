<script setup lang="ts">
import { defineTheme } from "@connextable/ui";

const mint = defineTheme({ tokens: { "color-accent": "#195a45", "color-on-accent": "#fff", "color-surface": "#eefbf6" } });
const violet = defineTheme({ tokens: { "color-accent": "#553390", "color-on-accent": "#fff", "color-surface": "#f8f2ff" } });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIHostProvider portal-target="#teleports">
      <UIThemeProvider :theme="mint" class="theme-example">
        <UIButton>기본 범위</UIButton>
        <UIThemeProvider :theme="violet">
          <UIPopover title="안쪽 테마" trigger-label="포털 내용 보기" unmount-on-exit>
            <template #body><UIButton>포털 안의 조작부</UIButton></template>
          </UIPopover>
        </UIThemeProvider>
      </UIThemeProvider>
    </UIHostProvider>
  </PlaygroundExample>
</template>

<style scoped>
.theme-example { display: flex; align-items: center; gap: var(--ui-space-md); }
</style>
