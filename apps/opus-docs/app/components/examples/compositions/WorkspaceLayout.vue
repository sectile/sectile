<script setup lang="ts" generic="Item extends DescriptionItem">
import { type DescriptionItem } from "@connextable/ui";
import type { VNodeChild } from "vue";

defineProps<{
  label: string;
  properties?: readonly Item[];
  inspectorId?: string;
}>();

defineSlots<{
  header?(): VNodeChild;
  tools?(): VNodeChild;
  default(): VNodeChild;
  "inspector-heading"?(): VNodeChild;
  property?(scope: { item: Item }): VNodeChild;
  status?(): VNodeChild;
}>();
</script>

<template>
  <UIWorkspace :label="label" tools-label="작업 도구" inspector-label="선택 항목의 속성">
    <template v-if="$slots.header" #header><slot name="header" /></template>
    <template v-if="$slots.tools" #tools><slot name="tools" /></template>
    <slot />
    <template v-if="properties?.length" #inspector>
      <div :id="inspectorId">
        <slot name="inspector-heading" />
        <UIDescriptionList :items="properties" density="compact" class="workspace-properties">
          <template v-if="$slots.property" #value="{ item }"><slot name="property" :item="item" /></template>
        </UIDescriptionList>
      </div>
    </template>
    <template v-if="$slots.status" #status><slot name="status" /></template>
  </UIWorkspace>
</template>

<style scoped>
.workspace-properties { --ui-description-divider-width: 0px; }
</style>
