<script setup lang="ts">
import { provideUIConfirmation, type ConfirmOptions } from "./confirm";

defineSlots<{
  default(state: { confirm(request: ConfirmOptions): Promise<boolean> }): unknown;
  dialog(state: { open: boolean; request: Readonly<ConfirmOptions>; accept(): void; cancel(): void }): unknown;
}>();

const { open, request, settle, confirm: start } = provideUIConfirmation();
const owner = Symbol();
const confirm = (options: ConfirmOptions) => start(options, owner);
const accept = () => settle(true);
const cancel = () => settle(false);
</script>

<template>
  <slot :confirm="confirm" />
  <slot v-if="request" name="dialog" :open="open" :request="request" :accept="accept" :cancel="cancel" />
</template>
