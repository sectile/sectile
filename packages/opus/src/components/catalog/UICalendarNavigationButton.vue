<script setup lang="ts">
import { ChevronLeft, ChevronRight } from "@lucide/vue";
import type { DateValue } from "@sectile/temporal/date-field";
import { nextTick } from "vue";

const { direction, target } = defineProps<{
  direction: -1 | 1;
  target?: DateValue;
  label: string;
  scope: string;
  unit: "week" | "month" | "year" | "page";
}>();
const emit = defineEmits<{ navigate: [target: DateValue] }>();

async function navigate(event: MouseEvent) {
  if (!target) return;
  const button = event.currentTarget as HTMLButtonElement;
  const container = button.parentElement?.parentElement;
  const hadFocus = button.ownerDocument.activeElement === button;
  emit("navigate", target);
  await nextTick();
  if (hadFocus && !button.isConnected) {
    const grid = container?.querySelector<HTMLElement>(':scope > [data-part="grid"]');
    const cell = grid?.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]');
    (cell ?? grid)?.focus({ preventScroll: true });
  }
}
</script>

<template>
  <button v-if="target" :data-scope="scope" :data-part="`${direction < 0 ? 'previous' : 'next'}-${unit}`"
    :aria-label="label" type="button" @click="navigate">
    <ChevronLeft v-if="direction < 0" aria-hidden="true" />
    <ChevronRight v-else aria-hidden="true" />
  </button>
</template>
