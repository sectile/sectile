<script setup lang="ts">
import { useTemplateRef } from "vue";
import type { TooltipArrow } from "@connextable/ui";

const arrow = useTemplateRef<InstanceType<typeof TooltipArrow>>("arrow");
function click(event: MouseEvent) {
  if (arrow.value?.$el?.isConnected) event.preventDefault();
}
</script>

<template>
  <AppDialogTrigger :as-child="true" @click="click"><button type="button">Open</button></AppDialogTrigger>
  <AppDialogPortal to="#portal" defer><AppDialogTitle as="h2">Title</AppDialogTitle></AppDialogPortal>
  <AppDrawerHandle as="div" :as-child="false" />
  <AppSheet size="sm" block swipe-to-dismiss>
    <AppSheetContent size="lg" block><AppSheetTitle>Sort options</AppSheetTitle></AppSheetContent>
  </AppSheet>
  <AppPopoverAnchor :as-child="true"><span>Anchor</span></AppPopoverAnchor>
  <AppTooltipArrow ref="arrow" />

  <!-- @vue-expect-error -->
  <AppAlertDialogTrigger :as-child="42" />
  <!-- @vue-expect-error -->
  <AppAlertDialogPortal :to="42" />
  <!-- @vue-expect-error -->
  <AppAlertDialogOverlay :as-child="42" />
  <!-- @vue-expect-error -->
  <AppAlertDialogTitle :as-child="42" />
  <!-- @vue-expect-error -->
  <AppAlertDialogDescription :as-child="42" />
  <!-- @vue-expect-error -->
  <AppAlertDialogClose :as-child="42" />
  <!-- @vue-expect-error -->
  <AppDialogTrigger :as-child="42" />
  <!-- @vue-expect-error -->
  <AppDialogPortal :to="42" />
  <!-- @vue-expect-error -->
  <AppDialogOverlay :as-child="42" />
  <!-- @vue-expect-error -->
  <AppDialogTitle :as-child="42" />
  <!-- @vue-expect-error -->
  <AppDialogDescription :as-child="42" />
  <!-- @vue-expect-error -->
  <AppDialogClose :as-child="42" />
  <!-- @vue-expect-error -->
  <AppDrawerTrigger :as-child="42" />
  <!-- @vue-expect-error -->
  <AppDrawerPortal :to="42" />
  <!-- @vue-expect-error -->
  <AppDrawerOverlay :as-child="42" />
  <!-- @vue-expect-error -->
  <AppDrawerHandle :as-child="42" />
  <!-- @vue-expect-error -->
  <AppDrawerTitle :as-child="42" />
  <!-- @vue-expect-error -->
  <AppDrawerDescription :as-child="42" />
  <!-- @vue-expect-error -->
  <AppDrawerClose :as-child="42" />
  <!-- @vue-expect-error -->
  <AppSheetContent size="large" />
  <!-- @vue-expect-error -->
  <AppSheetContent :block="42" />
  <!-- @vue-expect-error -->
  <AppSheetTrigger :as-child="42" />
  <!-- @vue-expect-error -->
  <AppSheetPortal :to="42" />
  <!-- @vue-expect-error -->
  <AppSheetOverlay :as-child="42" />
  <!-- @vue-expect-error -->
  <AppSheetHandle :as-child="42" />
  <!-- @vue-expect-error -->
  <AppSheetTitle :as-child="42" />
  <!-- @vue-expect-error -->
  <AppSheetDescription :as-child="42" />
  <!-- @vue-expect-error -->
  <AppSheetClose :as-child="42" />
  <!-- @vue-expect-error -->
  <AppPopoverTrigger :as-child="42" />
  <!-- @vue-expect-error -->
  <AppPopoverAnchor :as-child="42" />
  <!-- @vue-expect-error -->
  <AppPopoverPortal :to="42" />
  <!-- @vue-expect-error -->
  <AppPopoverContent :as-child="42" />
  <!-- @vue-expect-error -->
  <AppPopoverTitle :as-child="42" />
  <!-- @vue-expect-error -->
  <AppPopoverDescription :as-child="42" />
  <!-- @vue-expect-error -->
  <AppPopoverClose :as-child="42" />
  <!-- @vue-expect-error -->
  <AppPopoverArrow :as-child="42" />
  <!-- @vue-expect-error -->
  <AppTooltipTrigger :as-child="42" />
  <!-- @vue-expect-error -->
  <AppTooltipPortal :to="42" />
  <!-- @vue-expect-error -->
  <AppTooltipContent :as-child="42" />
  <!-- @vue-expect-error -->
  <AppTooltipArrow :as-child="42" />
</template>
