<script setup lang="ts">
import {
  ProgressIndicator, ProgressRoot, ProgressTrack, ProgressValueText,
  type ProgressRootProps, type ProgressRootSlotProps,
} from '@sectile/vue/progress'
import { definedProps } from '../shared/control.attributes'

const { showValue, ...rootProps } = defineProps<Omit<ProgressRootProps, 'asChild'> & { showValue?: boolean }>()
defineSlots<{ value?(state: ProgressRootSlotProps): unknown }>()
</script>

<template>
  <ProgressRoot v-bind="definedProps(rootProps)" v-slot="{ percentage }">
    <ProgressValueText v-if="showValue || $slots['value']" v-slot="state" class="opus-progress__value">
      <slot name="value" v-bind="state">{{ state.valueText }}</slot>
    </ProgressValueText>
    <ProgressTrack class="opus-progress__track">
      <ProgressIndicator
        :key="percentage === null ? 'indeterminate' : 'determinate'"
        class="opus-progress__fill"
        :style="percentage === null ? undefined : { inlineSize: `${percentage}%` }"
      />
    </ProgressTrack>
  </ProgressRoot>
</template>

<style scoped>
.opus-progress__value {
  display: block;
  margin-block-end: var(--opus-space-xs);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

.opus-progress__track {
  overflow: hidden;
  block-size: var(--opus-progress-height, 0.625rem);
  border-radius: var(--opus-radius-full);
  background: var(--opus-color-accent-soft);
}

.opus-progress__fill {
  block-size: 100%;
  border-radius: inherit;
  background: var(--opus-color-accent);
  transition: inline-size var(--opus-motion-standard) var(--opus-ease-out);
}

.opus-progress__fill[data-status="indeterminate"] {
  --opus-progress-from: -100%;
  --opus-progress-to: 300%;

  inline-size: 33.333%;
  animation: opus-progress-sweep 1.4s var(--opus-ease-out) infinite;
}

.opus-progress__fill[data-status="indeterminate"]:dir(rtl) {
  --opus-progress-from: 100%;
  --opus-progress-to: -300%;
}

@keyframes opus-progress-sweep {
  from { transform: translateX(var(--opus-progress-from)); }
  to { transform: translateX(var(--opus-progress-to)); }
}

@media (prefers-reduced-motion: reduce) {
  .opus-progress__fill[data-status="indeterminate"] {
    animation: none;
    margin-inline: auto;
  }
}

@media (forced-colors: active) {
  .opus-progress__track {
    outline: 1px solid CanvasText;
  }

  .opus-progress__fill {
    forced-color-adjust: none;
    background: Highlight;
  }
}
</style>
