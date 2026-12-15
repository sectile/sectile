<script setup lang="ts">
import { ColumnsIcon } from '../shared/icons'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTitle, PopoverTrigger } from '@sectile/vue/popover'
import { computed } from 'vue'
import UIButton from '../button/UIButton.vue'
import MountOnce from '../disclosure/MountOnce.vue'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import { UICheckboxGroup } from '../selection/selection.components'
import { useMessages } from '../shared/opus.messages'
import { readProjection, type TabularProjectionController } from './tabular.query'
import { tabularMessages } from './tabular.messages'

const VisibilitySurface = withAnimatedOverlayPart(PopoverContent, { frame: true })

const props = defineProps<{
  /** The Table, Grid or TreeGrid controller whose columns are shown and hidden. */
  controller: TabularProjectionController
  /** Every column a person can show or hide, in the order the list offers them, with the name each shows. */
  columns: readonly { readonly id: string; readonly label: string }[]
  /** The name of the button and the list; defaults to the "Columns" message. */
  label?: string
  unmountOnExit?: boolean
}>()

const messages = useMessages('tabular', tabularMessages)
const name = computed(() => props.label ?? messages.value.columnVisibility)
const shown = computed(() => readProjection(props.controller).columns)
const options = computed(() => {
  // The columns this list offers count, not the selection or action columns the projection also holds, so a
  // table never ends up with only those: the last offered column that is visible stays.
  const visible = props.columns.filter(({ id }) => shown.value.includes(id))
  const last = visible.length === 1 ? visible[0]?.id : undefined
  return props.columns.map(({ id, label }) => ({ value: id, label, ...id === last ? { disabled: true } : {} }))
})
const model = computed(() => props.columns.filter(({ id }) => shown.value.includes(id)).map(({ id }) => id))

function update(next: readonly string[] | undefined) {
  const wanted = new Set(next ?? [])
  const dispatch = (props.controller as { dispatch(event: object): unknown }).dispatch
  for (const { id } of props.columns) {
    const visible = shown.value.includes(id)
    if (wanted.has(id) !== visible) dispatch.call(props.controller, { type: 'set-column-visibility', columnID: id, visible: !visible })
  }
}
</script>

<template>
  <PopoverRoot class="opus-tabular-visibility-root" side="bottom" align="end" :side-offset="6" strategy="fixed"
    v-slot="state" auto-focus restore-focus :unmount-on-exit="unmountOnExit"
  >
    <PopoverTrigger as-child>
      <UIButton size="sm" variant="outline">
        <template #leading>
          <ColumnsIcon />
        </template>
        {{ name }}
      </UIButton>
    </PopoverTrigger>
    <PopoverPortal>
      <VisibilitySurface class="opus-tabular-visibility-popover">
        <PopoverTitle class="opus-tabular-visibility-popover__title">{{ name }}</PopoverTitle>
        <div class="opus-tabular-visibility-popover__body">
          <MountOnce :ready="state.open">
            <UICheckboxGroup :model-value="model" :options="options" :aria-label="name"
              @update:model-value="update"
            />
          </MountOnce>
        </div>
      </VisibilitySurface>
    </PopoverPortal>
  </PopoverRoot>
</template>

<style>
@layer opus.sectile {
  .opus-tabular-visibility-root {
    display: inline-flex;
  }

  .opus-tabular-visibility-popover {
    --opus-popup-padding: var(--opus-space-sm);
    --opus-popup-radius: var(--opus-radius-md);

    inline-size: 16rem;
    max-inline-size: min(calc(100vw - 2rem), var(--sectile-position-available-width, 100vw));
    max-block-size: min(20rem, 70dvh, var(--sectile-position-available-height, 100dvh));
  }

  .opus-tabular-visibility-popover:not([hidden]) > .opus-overlay-part-frame {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--opus-space-xs);
    overflow: hidden;
  }

  .opus-tabular-visibility-popover__title {
    margin: 0;
    padding-inline: var(--opus-space-sm);
    color: var(--opus-color-text);
    font-size: var(--opus-font-size-body-sm);
    font-weight: 650;
    overflow-wrap: anywhere;
  }

  .opus-tabular-visibility-popover__body {
    min-inline-size: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }

  .opus-tabular-visibility-popover__body [data-scope="checkbox-group"][data-part="root"] {
    gap: var(--opus-space-2xs);
    inline-size: 100%;
    padding: 0;
    border: 0;
    background: transparent;

    > [data-scope="checkbox-group"][data-part="item"] {
      justify-content: flex-start;
      inline-size: 100%;
      min-block-size: var(--opus-control-height-small);
      padding-block: var(--opus-space-xs);
      padding-inline: var(--opus-space-sm) var(--opus-space-lg);
      border-radius: var(--opus-radius-sm);
      font-size: var(--opus-font-size-body-sm);
      font-weight: 500;
      line-height: var(--opus-line-height-body);
      overflow-wrap: anywhere;

      &:focus-visible {
        outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
        outline-offset: var(--opus-focus-ring-offset);
      }
    }
  }
}
</style>
