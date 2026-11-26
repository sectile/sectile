<script setup lang="ts">
import { DisclosureContent, type DisclosureContentProps, type DisclosureSlotProps } from "@sectile/vue/disclosure";
import { useAppearanceMotion } from "../appearance-motion";
import MountOnce from "./MountOnce.vue";

const { divided, flush, lazyMount, forcePresent = true, ...contentProps } = defineProps<
  Omit<DisclosureContentProps, "asChild"> & { divided?: boolean; flush?: boolean; lazyMount?: boolean }
>();
defineSlots<{ default?(state: DisclosureSlotProps): unknown }>();
const motion = useAppearanceMotion(() => !forcePresent);
</script>

<template>
  <DisclosureContent v-bind="{ ...contentProps, ...motion }" v-slot="state" class="ui-expandable-content" :force-present="forcePresent">
    <div class="ui-expandable-clip">
      <MountOnce :ready="!lazyMount || state.open">
        <div v-if="divided" class="ui-disclosure-content__divider" aria-hidden="true"></div>
        <slot v-if="flush" v-bind="state" />
        <div v-else class="ui-expandable-body"><slot v-bind="state" /></div>
      </MountOnce>
    </div>
  </DisclosureContent>
</template>

<style>
.ui-disclosure-content__divider {
  border-block-start: 1px solid var(--ui-color-divider);
}
</style>
