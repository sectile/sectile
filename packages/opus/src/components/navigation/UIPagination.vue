<script setup lang="ts">
import { MoreIcon } from '../shared/icons'
import { PaginationItem, PaginationRoot, type PaginationControlLabelResolver, type PaginationRootProps, type PaginationRootSlotProps } from '@sectile/vue/pagination'
import { computed } from 'vue'
import { interactionStyleAttributes } from '../../styles/interaction.state'
import UIButton from '../button/UIButton.vue'
import { definedProps } from '../shared/control.attributes'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { navigationMessages } from './navigation.messages'
import { paginationControlMessages, UIPaginationFirst, UIPaginationLast, UIPaginationNext, UIPaginationPrevious } from './pagination.parts'
import { vPaginationMotion } from './pagination.motion'

const paginationRecipe = defineRecipe({
  slots: { root: { class: 'opus-pagination' } },
  variants: {
    composition: { default: { root: { class: 'opus-pagination--default' } } },
    // The strip's steps depend on the width of its buttons, which the size sets.
    size: attributeVariants('root', ['data-opus-pagination-size'], ['sm', 'md', 'lg']),
  },
})

const props = withDefaults(defineProps<PaginationRootProps & { size?: Extract<ControlSize, 'sm' | 'md' | 'lg'> }>(), {
  size: 'sm',
  // An absent end is not the same as an open one.
  ended: undefined,
  siblingCount: 1,
  showControls: true,
  showEdges: true,
})
const messages = useMessages('navigation', navigationMessages)
const rootProps = computed(() => {
  const { size: _size, ...pagination } = props
  const text = messages.value
  return {
    ...definedProps(pagination),
    label: pagination.label ?? text.pagination,
    getPageLabel: pagination.getPageLabel ?? text.page,
    getControlLabel: pagination.getControlLabel ?? ((control: Parameters<PaginationControlLabelResolver>[0]) =>
      text[paginationControlMessages[control]]),
  }
})

defineEmits<{ 'update:modelValue': [page: number]; 'update:itemsPerPage': [size: number] }>()
defineSlots<{ default?(state: PaginationRootSlotProps): unknown }>()
</script>

<template>
  <PaginationRoot v-bind="{ ...rootProps, ...paginationRecipe({ composition: $slots['default'] ? undefined : 'default', size }).root }"
    @update:model-value="$emit('update:modelValue', $event)"
    @update:items-per-page="$emit('update:itemsPerPage', $event)"
    v-slot="state">
    <slot v-bind="state">
      <div v-if="state.pageCount" v-pagination-motion="state.page" class="opus-pagination__strip">
        <span class="opus-pagination__thumb" aria-hidden="true" />
        <UIPaginationFirst v-if="showControls" :size="size" :aria-label="rootProps.getControlLabel('first-page')" class="opus-pagination__edge" />
        <UIPaginationPrevious v-if="showControls" :size="size" :aria-label="rootProps.getControlLabel('previous-page')" />
        <template v-for="item in state.items" :key="item.type === 'page' ? item.page : item.type === 'ellipsis' ? item.side : item.control">
          <PaginationItem v-if="item.type === 'page'" as-child :item="item" v-slot="{ selected }">
            <UIButton v-bind="interactionStyleAttributes({ selected })" :size="size"
              :variant="selected ? 'soft' : 'ghost'" :label="rootProps.getPageLabel(item.page)"
              :data-opus-pagination-page="item.page" class="opus-pagination__page">
              <span class="opus-pagination__number">{{ item.page }}</span>
            </UIButton>
          </PaginationItem>
          <span v-else-if="item.type === 'ellipsis'" v-bind="controlRecipe({ size }).root" :data-opus-pagination-gap="item.side"
            class="opus-pagination__ellipsis" aria-hidden="true">
            <MoreIcon focusable="false" />
          </span>
        </template>
        <UIPaginationNext v-if="showControls" :size="size" :aria-label="rootProps.getControlLabel('next-page')" />
        <UIPaginationLast v-if="showControls" :size="size" :aria-label="rootProps.getControlLabel('last-page')" class="opus-pagination__edge" />
      </div>
    </slot>
  </PaginationRoot>
</template>

<style>
.opus-pagination--default {
  container: opus-pagination / inline-size;
  inline-size: min(var(--opus-available-inline-size), 30rem);
  max-inline-size: 100%;
  contain-intrinsic-inline-size: 30rem;
}

.opus-pagination,
.opus-pagination__strip {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: var(--opus-space-2xs);
  max-inline-size: 100%;
  overflow-x: auto;
  overscroll-behavior-x: contain;
}

.opus-pagination__strip {
  position: relative;
  isolation: isolate;
  inline-size: 100%;
  justify-content: safe center;
}

.opus-pagination__thumb,
.opus-pagination__departing {
  position: absolute;
  pointer-events: none;
}

.opus-pagination__thumb {
  display: none;
  z-index: -1;
  transform-origin: left center;
}

.opus-pagination__strip[data-moving-selection] > .opus-pagination__thumb {
  display: block;
}

.opus-pagination__strip[data-moving-selection] > .opus-pagination__page[aria-current="page"] {
  background-color: transparent;
}

.opus-pagination__number {
  display: block;
  transition: opacity var(--opus-motion-fast) var(--opus-ease-out);
}

/* The page that is on its way, once its items take longer than a moment. */
.opus-pagination[aria-busy="true"] .opus-pagination__page[aria-current="page"] > * {
  opacity: 0.6;
  transition-delay: 200ms;
}

.opus-pagination__departing {
  font-variant-numeric: tabular-nums;
}

.opus-pagination__departing > svg {
  display: block;
  inline-size: 100%;
  block-size: 100%;
}

.opus-pagination > :is(button, [data-part="item"]),
.opus-pagination__strip > * {
  flex: none;
}

.opus-pagination :where([data-scope="pagination"][data-part="control"][data-opus-button-layout="neutral-icon"][data-variant="ghost"]) {
  --opus-input-state-surface: transparent;
}

.opus-pagination .opus-pagination__page {
  min-inline-size: var(--opus-control-size-height);
  padding-inline: var(--opus-control-size-padding-block);
  font-variant-numeric: tabular-nums;
  transition-property: none;
}

.opus-pagination__ellipsis {
  display: grid;
  place-items: center;
  inline-size: var(--opus-control-size-height);
  block-size: var(--opus-control-size-height);
  padding: 0;
  color: var(--opus-color-text-muted);
}

.opus-pagination__ellipsis > svg {
  inline-size: var(--opus-control-size-icon);
  block-size: var(--opus-control-size-icon);
}

/*
 * A container query cannot read a custom property, so each size has its own steps. Each step leaves room for the
 * widest strip the step before it keeps, with page numbers of up to four digits. A button is square at the size's
 * height (2.25, 3 and 3.5rem); a page number is as wide as its digits plus 0.75rem of padding, which measured in
 * Chromium is 53px at the small size, 56px at the medium one and 59px at the large one for four digits. The widest strip is either the first five
 * pages, an ellipsis and the last page, or the first page, two ellipses, three pages around the current one and
 * the last page; with all four numbers of four digits the second is wider. A strip that is still too wide scrolls.
 *
 * Step 1 hides the edge buttons and the gap, step 2 the ellipsis, and step 3 every page but the current one.
 * The needs are: small 30.35, 24.6 and 20.1rem; medium 36.35, 29.1 and 24.5rem; large 40.6, 32.35 and 28.2rem.
 * tests/pagination.fit.test.mjs derives them from the sizes and checks these breakpoints.
 */
@container opus-pagination (inline-size < 30.5rem) {
  .opus-pagination[data-opus-pagination-size="sm"] .opus-pagination__strip {
    gap: 0;
  }

  .opus-pagination[data-opus-pagination-size="sm"] .opus-pagination__strip > .opus-pagination__edge.opus-button {
    display: none;
  }
}

@container opus-pagination (inline-size < 24.75rem) {
  .opus-pagination[data-opus-pagination-size="sm"] .opus-pagination__ellipsis {
    display: none;
  }
}

@container opus-pagination (inline-size < 20.25rem) {
  .opus-pagination[data-opus-pagination-size="sm"] .opus-pagination__strip > .opus-pagination__page:not([aria-current="page"]) {
    display: none;
  }
}

@container opus-pagination (inline-size < 36.5rem) {
  .opus-pagination[data-opus-pagination-size="md"] .opus-pagination__strip {
    gap: 0;
  }

  .opus-pagination[data-opus-pagination-size="md"] .opus-pagination__strip > .opus-pagination__edge.opus-button {
    display: none;
  }
}

@container opus-pagination (inline-size < 29.25rem) {
  .opus-pagination[data-opus-pagination-size="md"] .opus-pagination__ellipsis {
    display: none;
  }
}

@container opus-pagination (inline-size < 24.75rem) {
  .opus-pagination[data-opus-pagination-size="md"] .opus-pagination__strip > .opus-pagination__page:not([aria-current="page"]) {
    display: none;
  }
}

@container opus-pagination (inline-size < 40.75rem) {
  .opus-pagination[data-opus-pagination-size="lg"] .opus-pagination__strip {
    gap: 0;
  }

  .opus-pagination[data-opus-pagination-size="lg"] .opus-pagination__strip > .opus-pagination__edge.opus-button {
    display: none;
  }
}

@container opus-pagination (inline-size < 32.5rem) {
  .opus-pagination[data-opus-pagination-size="lg"] .opus-pagination__ellipsis {
    display: none;
  }
}

@container opus-pagination (inline-size < 28.25rem) {
  .opus-pagination[data-opus-pagination-size="lg"] .opus-pagination__strip > .opus-pagination__page:not([aria-current="page"]) {
    display: none;
  }
}
</style>
