<script setup lang="ts">
import { AccordionContent, type AccordionContentProps } from '@sectile/vue/accordion'
import { useTemplateRef } from 'vue'
import { useAppearanceMotion } from '../shared/appearance.motion'
import { definedControlAttrs } from '../shared/control.attributes'
import { useExitContent } from '../shared/exit-content'
import { actionElement } from '../headless/action-source'
import { trackExpandableSize } from './disclosure-presence'

const { forcePresent = true, unmountOnExit = false, ...props } = defineProps<AccordionContentProps & { unmountOnExit?: boolean }>()
const panel = useTemplateRef('panel')
trackExpandableSize(() => actionElement(panel.value))
const renderBody = useExitContent(() => unmountOnExit, () => actionElement(panel.value))
const motion = useAppearanceMotion(() => unmountOnExit || !forcePresent)
</script>

<template>
  <AccordionContent v-if="props.asChild" v-bind="definedControlAttrs(props)" :force-present="forcePresent" v-slot="state">
    <slot v-bind="state" />
  </AccordionContent>
  <AccordionContent v-else ref="panel" v-bind="{ ...definedControlAttrs(props), ...motion }" :force-present="forcePresent && !unmountOnExit" v-slot="state" class="ui-expandable-content">
    <div class="ui-expandable-clip">
      <div v-if="renderBody(state.open)" class="ui-expandable-body"><slot v-bind="state" /></div>
    </div>
  </AccordionContent>
</template>

<style>
[data-scope="accordion"][data-part="root"] {
  display: grid;
  gap: var(--ui-space-xs);
  inline-size: 28rem;
  max-inline-size: 100%;
  min-inline-size: 0;
}

[data-scope="accordion"][data-part="item"] {
  --ui-expandable-radius: var(--ui-radius-md);

  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-expandable-radius);
}

:where([data-scope="accordion"][data-part="item"]) {
  background-color: var(--ui-color-surface);
}

[data-scope="accordion"][data-part="header"] {
  margin: 0;
  font-size: inherit;
}

[data-scope="accordion"] .ui-expandable-content {
  padding: 0;
}
</style>
