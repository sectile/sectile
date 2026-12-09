<script setup lang="ts">
import type { MenuSubContent } from "@sectile/vue/menu"
import type { VNodeChild } from "vue"
import { useRetainedOverlayTarget } from "../overlay/anchored-overlay"

const { content, openPath, depth = 0, parent = null, isBranch } = defineProps<{
  content: typeof MenuSubContent
  openPath: readonly string[]
  depth?: number
  parent?: string | null
  isBranch: (id: string, parent: string | null) => boolean
}>()
defineSlots<{ default(state: { branch: string }): VNodeChild }>()

const branch = useRetainedOverlayTarget(() => openPath[depth], id => isBranch(id, parent))
</script>

<template>
  <component :is="content" v-if="branch !== undefined" :for="branch">
    <slot :branch="branch" />
    <UIMenuPanels :content="content" :open-path="openPath" :depth="depth + 1" :parent="branch" :is-branch="isBranch">
      <template #default="state"><slot v-bind="state" /></template>
    </UIMenuPanels>
  </component>
</template>
