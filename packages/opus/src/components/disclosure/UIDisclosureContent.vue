<script setup lang="ts">
import { DisclosureContent, type DisclosureContentProps, type DisclosureSlotProps } from '@sectile/vue/disclosure'
import { inject, useTemplateRef } from 'vue'
import { useAppearanceMotion } from '../shared/appearance.motion'
import { definedControlAttrs } from '../shared/control.attributes'
import { useExitContent } from '../shared/exit-content'
import { actionElement } from '../headless/action-source'
import { disclosureUnmountOnExit, trackExpandableSize } from './disclosure-presence'
import MountOnce from './MountOnce.vue'

const { divided, flush, lazyMount, forcePresent = true, unmountOnExit = undefined, ...contentProps } = defineProps<
  Omit<DisclosureContentProps, 'asChild'> & { divided?: boolean; flush?: boolean; lazyMount?: boolean; unmountOnExit?: boolean }
>()
defineSlots<{ default?(state: DisclosureSlotProps): unknown }>()
const inherited = inject(disclosureUnmountOnExit, () => false)
const unmount = () => unmountOnExit ?? inherited()
const panel = useTemplateRef('panel')
trackExpandableSize(() => actionElement(panel.value))
const renderBody = useExitContent(unmount, () => actionElement(panel.value))
const motion = useAppearanceMotion(() => unmount() || !forcePresent)
</script>

<template>
  <DisclosureContent ref="panel" v-bind="{ ...definedControlAttrs(contentProps), ...motion }" v-slot="state" class="ui-expandable-content" :force-present="forcePresent && !unmount()">
    <div class="ui-expandable-clip">
      <MountOnce :ready="!lazyMount || state.open">
        <template v-if="renderBody(state.open)">
          <div v-if="divided" class="ui-disclosure-content__divider" aria-hidden="true"></div>
          <slot v-if="flush" v-bind="state" />
          <div v-else class="ui-expandable-body"><slot v-bind="state" /></div>
        </template>
      </MountOnce>
    </div>
  </DisclosureContent>
</template>

<style>
.ui-disclosure-content__divider {
  border-block-start: 1px solid var(--ui-color-divider);
}
</style>
