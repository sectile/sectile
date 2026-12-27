<script setup lang="ts">
import { shallowRef, useId, useTemplateRef, watch } from 'vue'

const props = defineProps<{
  label: string
  parts: Readonly<Record<string, string>>
}>()

const selected = defineModel<string>({ required: true })
const diagram = useTemplateRef<HTMLElement>('diagram')
const descriptionID = useId()
const preferredTarget = shallowRef<HTMLElement>()
const indicator = shallowRef<{
  x: number
  y: number
  width: number
  height: number
  alignEnd: boolean
  labelWidth: number
}>()

function selectTarget(event: Event) {
  const target = event.target instanceof Element
    ? event.target.closest<HTMLElement>('[data-opus-anatomy-part]')
    : null
  const part = target?.dataset.opusAnatomyPart
  if (target && part && Object.hasOwn(props.parts, part) && diagram.value?.contains(target)) {
    preferredTarget.value = target
    selected.value = part
  }
}

function onPointerOver(event: PointerEvent) {
  if (event.pointerType !== 'touch') selectTarget(event)
}

function selectPart(name: string) {
  preferredTarget.value = undefined
  selected.value = name
}

function previewPart(event: PointerEvent, name: string) {
  if (event.pointerType !== 'touch') selectPart(name)
}

function measure() {
  const canvas = diagram.value
  const preferred = preferredTarget.value
  const target = preferred?.dataset.opusAnatomyPart === selected.value && canvas?.contains(preferred)
    ? preferred
    : canvas?.querySelector(`[data-opus-anatomy-part="${CSS.escape(selected.value)}"]`)
  if (!canvas || !target?.getClientRects().length) {
    indicator.value = undefined
    return
  }

  const area = canvas.getBoundingClientRect()
  const box = target.getBoundingClientRect()
  const spaceFromStart = area.right - box.left
  const spaceFromEnd = box.right - area.left
  indicator.value = {
    x: box.left - area.left,
    y: box.top - area.top,
    width: box.width,
    height: box.height,
    alignEnd: spaceFromEnd > spaceFromStart,
    labelWidth: Math.max(spaceFromStart, spaceFromEnd),
  }
}

watch([selected, preferredTarget], measure, { flush: 'post' })
watch(diagram, (canvas, _previous, onCleanup) => {
  if (!canvas) return
  const resizeObserver = new ResizeObserver(measure)
  const observeTargets = () => {
    resizeObserver.disconnect()
    resizeObserver.observe(canvas)
    for (const target of canvas.querySelectorAll('[data-opus-anatomy-part]')) {
      resizeObserver.observe(target)
    }
    measure()
  }
  const mutationObserver = new MutationObserver(observeTargets)
  mutationObserver.observe(canvas, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-opus-anatomy-part'],
  })
  observeTargets()
  onCleanup(() => {
    mutationObserver.disconnect()
    resizeObserver.disconnect()
  })
}, { flush: 'post' })
</script>

<template>
  <figure class="opus-anatomy">
    <div class="opus-anatomy__stage">
      <div
        ref="diagram"
        class="opus-anatomy__diagram"
        @pointerover="onPointerOver"
        @focusin="selectTarget"
        @click="selectTarget"
      >
        <slot />
      </div>
      <div
        class="opus-anatomy__indicator"
        aria-hidden="true"
        :data-visible="Boolean(indicator)"
        :style="indicator && {
          width: `${indicator.width}px`,
          height: `${indicator.height}px`,
          transform: `translate(${indicator.x}px, ${indicator.y}px)`,
        }"
      >
        <span
          class="opus-anatomy__label"
          :data-align-end="indicator?.alignEnd"
          :style="indicator && { maxWidth: `${indicator.labelWidth}px` }"
        >{{ selected }}</span>
      </div>
    </div>
    <figcaption>
      <div class="opus-anatomy__parts" role="group" :aria-label="label">
        <template v-for="(description, name, index) in parts" :key="name">
          <UIToggleButton
            size="sm"
            :variant="selected === name ? 'soft' : 'ghost'"
            :model-value="selected === name"
            :aria-describedby="`${descriptionID}-${index}`"
            @pointerenter="previewPart($event, name)"
            @focus="selectPart(name)"
            @update:model-value="selectPart(name)"
          >{{ name }}</UIToggleButton>
          <span :id="`${descriptionID}-${index}`" hidden>{{ description }}</span>
        </template>
      </div>
      <p class="opus-anatomy__description">{{ parts[selected] }}</p>
    </figcaption>
  </figure>
</template>

<style scoped>
.opus-anatomy {
  min-inline-size: 0;
  margin: 0;
}

.opus-anatomy__stage {
  position: relative;
  isolation: isolate;
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-panel-radius);
  background: var(--opus-color-surface-muted);
}

.opus-anatomy__diagram {
  padding: var(--opus-space-lg);
}

.opus-anatomy__indicator {
  position: absolute;
  inset: 0 auto auto 0;
  z-index: 1;
  box-sizing: border-box;
  border: 2px dashed var(--opus-color-accent-line);
  border-radius: var(--opus-control-radius);
  opacity: 0;
  pointer-events: none;
  transition:
    transform var(--opus-motion-standard) var(--opus-ease-out),
    width var(--opus-motion-standard) var(--opus-ease-out),
    height var(--opus-motion-standard) var(--opus-ease-out),
    opacity var(--opus-motion-fast) var(--opus-ease-out);
}

.opus-anatomy__indicator[data-visible="true"] {
  opacity: 1;
}

.opus-anatomy__label {
  position: absolute;
  inset-block-start: -2px;
  left: -2px;
  width: max-content;
  box-sizing: border-box;
  padding: var(--opus-space-2xs) var(--opus-space-sm);
  border-radius: var(--opus-control-radius);
  background: var(--opus-color-accent);
  color: var(--opus-color-on-accent);
  font-size: var(--opus-font-size-caption);
  font-weight: 650;
  line-height: 1.25;
  overflow-wrap: anywhere;
  transform: translateY(-50%);
  transition:
    left var(--opus-motion-standard) var(--opus-ease-out),
    transform var(--opus-motion-standard) var(--opus-ease-out);
}

.opus-anatomy__label[data-align-end="true"] {
  left: calc(100% + 2px);
  transform: translate(-100%, -50%);
}

.opus-anatomy__parts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
  margin-block-start: var(--opus-space-md);
}

.opus-anatomy__description {
  min-block-size: 2lh;
  margin: var(--opus-space-sm) 0 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body);
  overflow-wrap: anywhere;
}
</style>
