<script setup lang="ts">
import { Pencil } from "@lucide/vue";
import { nextTick } from "vue";
import { defineComponentHandlers } from "../../component-handlers";
import UIButton from "../button/UIButton.vue";

const emit = defineEmits<{ click: [event: MouseEvent] }>();

const activateHandlers = defineComponentHandlers(UIButton, {
  async onClick(event) {
    const cell = (event.currentTarget as HTMLButtonElement).closest("[data-part='cell']");
    emit("click", event);
    await nextTick();
    cell?.querySelector<HTMLElement>("[data-part='editor']:not([hidden])")?.focus();
  },
});
</script>

<template>
  <UIButton
    variant="ghost"
    size="sm"
    layout="inline"
    class="ui-tabular-edit-trigger"
    v-bind="activateHandlers"
    @keydown.enter.stop
    @keydown.space.stop
  >
    <slot />
    <template #trailing><Pencil /></template>
  </UIButton>
</template>

<style scoped>
.ui-tabular-edit-trigger {
  margin-block: calc((1em * var(--ui-line-height-body) - var(--ui-control-size-height)) / 2);
}
</style>
