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
  font-size: var(--opus-font-size-body);
}

.opus-progress__track {
  overflow: hidden;
  block-size: var(--opus-progress-height, 0.625rem);
  border-radius: var(--opus-radius-full);
  background: var(--opus-color-rail);
}

.opus-progress__fill {
  block-size: 100%;
  border-radius: inherit;
  background: var(--opus-color-accent);
  /* A faint edge for a bright accent, and the full one for a reader who asks for more contrast. */
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--opus-color-accent-line) 35%, transparent);
  transition: inline-size var(--opus-motion-standard) var(--opus-ease-out);

  @media (prefers-contrast: more) { box-shadow: inset 0 0 0 1px var(--opus-color-accent-line); }
}

/*
 * The fill rests centered, which is its still form when `--opus-motion-standard` is 0s and the sweep has no length.
 * The sweep runs from one side of the track to the other, measured from that centered position.
 */
.opus-progress__fill[data-status="indeterminate"] {
  --opus-progress-from: calc(-200% * var(--opus-direction));
  --opus-progress-to: calc(200% * var(--opus-direction));

  inline-size: 33.333%;
  margin-inline: auto;
  /* 1.4s at the default 220ms standard motion. */
  animation: opus-progress-sweep calc(var(--opus-motion-standard) * 1400 / 220) var(--opus-ease-out) infinite;
}

@keyframes opus-progress-sweep {
  from { transform: translateX(var(--opus-progress-from)); }
  to { transform: translateX(var(--opus-progress-to)); }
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
