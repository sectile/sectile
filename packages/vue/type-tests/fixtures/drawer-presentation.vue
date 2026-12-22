<script setup lang="ts">
import { shallowRef, useTemplateRef } from 'vue'
import { DrawerRoot, DrawerContent } from '@sectile/vue/drawer'
import type { DrawerRootProps } from '@sectile/vue/drawer'

const root = useTemplateRef<InstanceType<typeof DrawerRoot>>('root')
const props = shallowRef<DrawerRootProps>({ inline: true, unmountOnExit: false })
function acceptInline(inline: boolean): string { return String(inline) }
root.value?.requestClose()
</script>

<template>
  <DrawerRoot ref="root" v-bind="props" v-slot="state">
    <DrawerContent>
      <nav aria-label="Workspace">{{ acceptInline(state.inline) }}</nav>
    </DrawerContent>
  </DrawerRoot>
  <!-- @vue-expect-error Inline content cannot accept an open state. -->
  <DrawerRoot inline :unmount-on-exit="false" :open="true" />
  <!-- @vue-expect-error Inline content must explicitly be retained. -->
  <DrawerRoot inline />
</template>
