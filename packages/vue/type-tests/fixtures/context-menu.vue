<script setup lang="ts">
import { shallowRef, useTemplateRef } from 'vue'
import { ContextMenuRoot, ContextMenuTrigger, ContextMenuContent, ContextMenuList, ContextMenuItem, ContextMenuSeparator, type ContextMenuOpenOptions } from '@sectile/vue/context-menu'
const open = shallowRef(false)
const opening = shallowRef<ContextMenuOpenOptions | null>(null)
const uncontrolled = useTemplateRef('uncontrolled')
const items = [{ id: 'copy', parentID: null }, { id: 'remove', parentID: null }] as const
const invoke = (value: string): void => { void value }
function openSelection(event: MouseEvent): void {
  const target = event.currentTarget
  if (!(target instanceof HTMLButtonElement)) return
  const request = { anchorRect: target.getBoundingClientRect(), restoreFocusTarget: target }
  if (!uncontrolled.value?.openAt(request)) {
    opening.value = request
    open.value = true
  }
}
</script>

<template>
  <button @click="openSelection">Open selection actions</button>
  <ContextMenuRoot v-model:open="open" :opening="opening" :items="items" :flip="false" :shift="true" @invoke="invoke">
    <ContextMenuTrigger>Parcel actions</ContextMenuTrigger>
    <ContextMenuContent>
      <ContextMenuList>
        <ContextMenuItem value="copy">Copy</ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem value="remove">Remove</ContextMenuItem>
      </ContextMenuList>
    </ContextMenuContent>
  </ContextMenuRoot>
  <ContextMenuRoot ref="uncontrolled" :items="items">
    <ContextMenuTrigger>Parcel shortcuts</ContextMenuTrigger>
    <ContextMenuContent>
      <ContextMenuList>
        <ContextMenuItem value="copy">Copy</ContextMenuItem>
      </ContextMenuList>
    </ContextMenuContent>
  </ContextMenuRoot>
</template>
