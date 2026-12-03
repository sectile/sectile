<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef } from 'vue';
import { PopoverClose, PopoverContent, PopoverPortal, PopoverRoot, PopoverTitle } from '@sectile/vue/popover';

const fields = ['Status', 'Owner'] as const;
const controls = useTemplateRef<HTMLElement>('controls');
const panel = useTemplateRef<HTMLElement>('panel');
const exclusions = computed(() => controls.value ? [controls.value] : []);
const open = ref(false);
const active = ref<typeof fields[number]>('Status');
const anchor = shallowRef<HTMLElement | null>(null);
const initialFocus = ref(false);
let pendingFocus: HTMLElement | undefined;

function setOpen(value: boolean) {
  open.value = value;
  if (!value) pendingFocus = undefined;
}

function activate(field: typeof fields[number], event: MouseEvent) {
  const trigger = event.currentTarget;
  if (!(trigger instanceof HTMLElement)) return;
  if (open.value && anchor.value === trigger) {
    setOpen(false);
    return;
  }
  const keyboard = event.detail === 0;
  if (!open.value) initialFocus.value = keyboard;
  pendingFocus = keyboard ? trigger : undefined;
  active.value = field;
  anchor.value = trigger;
  setOpen(true);
}

function onAnchorPositioned(positioned: HTMLElement) {
  if (open.value && positioned === pendingFocus && positioned === anchor.value) {
    pendingFocus = undefined;
    const content = panel.value;
    if (content?.ownerDocument.activeElement === positioned) content.focus({ preventScroll: true });
  }
}
</script>

<template>
  <PopoverRoot
    :open="open" :anchor="anchor" :restore-focus-target="anchor" :auto-focus="initialFocus"
    v-bind="panel ? { initialFocus: panel } : {}"
    :interact-outside-exclusions="exclusions" :described-by="null" align="start" :side-offset="8"
    @update:open="setOpen" @anchor-positioned="onAnchorPositioned"
  >
    <div ref="controls">
      <button
        v-for="field in fields" :key="field" type="button" aria-haspopup="dialog"
        :aria-expanded="open && active === field" :aria-controls="open && active === field ? panel?.id : undefined"
        @click="activate(field, $event)"
      >{{ field }} details</button>
    </div>
    <PopoverPortal>
      <PopoverContent as-child>
        <section ref="panel" class="docs-example-popover-content" tabindex="-1">
          <PopoverTitle>{{ active }} details</PopoverTitle>
          <PopoverClose>Close details</PopoverClose>
        </section>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
