<script setup lang="ts">
import { AccordionContent, type AccordionContentProps } from '@sectile/vue/accordion'
import { useTemplateRef } from 'vue'
import { useAppearanceMotion } from '../shared/appearance.motion'
import { definedProps } from '../shared/control.attributes'
import { actionElement } from '../headless/action-source'
import { trackExpandableSize } from './disclosure-presence'

const { forcePresent = true, unmountOnExit = false, ...props } = defineProps<AccordionContentProps & { unmountOnExit?: boolean }>()
const panel = useTemplateRef('panel')
trackExpandableSize(() => actionElement(panel.value))
const motion = useAppearanceMotion(() => unmountOnExit || !forcePresent)
</script>

<template>
  <AccordionContent v-if="props.asChild" v-bind="definedProps(props)" :force-present="forcePresent" v-slot="state">
    <slot v-bind="state" />
  </AccordionContent>
  <AccordionContent v-else ref="panel" v-bind="{ ...definedProps(props), ...motion }" :force-present="forcePresent && !unmountOnExit" v-slot="state" class="opus-expandable-content">
    <div class="opus-expandable-clip">
      <div v-if="!unmountOnExit || state.present" class="opus-expandable-body"><slot v-bind="state" /></div>
    </div>
  </AccordionContent>
</template>

<style>
[data-scope="accordion"][data-part="root"] {
  display: grid;
  gap: var(--opus-space-xs);
  inline-size: min(var(--opus-available-inline-size), 28rem);
  max-inline-size: 100%;
  min-inline-size: 0;
  contain: inline-size;
  contain-intrinsic-inline-size: 28rem;
}

[data-scope="accordion"][data-part="item"] {
  --opus-expandable-radius: var(--opus-radius-md);

  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-expandable-radius);
}

:where([data-scope="accordion"][data-part="item"]) {
  background-color: var(--opus-color-surface);
}

[data-scope="accordion"][data-part="header"] {
  margin: 0;
  font-size: inherit;
}

[data-scope="accordion"] .opus-expandable-content {
  padding: 0;
}
</style>
