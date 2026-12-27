<script setup lang="ts">
import { MoreIcon } from '../shared/icons'
import { PaginationItem, PaginationRoot, type PaginationControlLabelResolver, type PaginationRootProps, type PaginationRootSlotProps } from '@sectile/vue/pagination'
import { computed, provide } from 'vue'
import { interactionStyleAttributes } from '../../styles/interaction.state'
import UIButton from '../button/UIButton.vue'
import { definedProps } from '../shared/control.attributes'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { defineRecipe } from '../shared/recipe-variants'
import { navigationMessages } from './navigation.messages'
import { paginationControlMessages, paginationSizeKey, UIPaginationFirst, UIPaginationLast, UIPaginationNext, UIPaginationPrevious } from './pagination.parts'
import { vPaginationMotion } from './pagination.motion'

const paginationRecipe = defineRecipe({
  slots: { root: { class: 'opus-pagination' } },
  variants: {
    composition: { default: { root: { class: 'opus-pagination--default' } } },
  },
})

const props = withDefaults(defineProps<PaginationRootProps & { size?: ControlSize }>(), {
  size: 'md',
  // An absent end is not the same as an open one.
  ended: undefined,
  siblingCount: 1,
  showControls: true,
  showEdges: true,
})
provide(paginationSizeKey, () => props.size)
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
    ...(pagination.siblingCount === 1 ? {} : { style: { '--opus-pagination-siblings': pagination.siblingCount } }),
  }
})

defineEmits<{ 'update:modelValue': [page: number]; 'update:itemsPerPage': [size: number] }>()
defineSlots<{ default?(state: PaginationRootSlotProps): unknown }>()
</script>

<template>
  <PaginationRoot v-bind="{ ...rootProps, ...paginationRecipe({ composition: $slots['default'] ? undefined : 'default' }).root, ...controlRecipe({ size }).root }"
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
.opus-pagination {
  padding: 0;
}

/*
 * A container query cannot read a custom property but measures `em` and `lh` on its container. The text and the line
 * of the strip are therefore the text and the height of a button, and one set of steps serves every size and theme.
 *
 * A button is as wide as it is high. A page number is as wide as its digits, each up to 0.74em, and 0.75rem of
 * padding, so one of four digits takes max(1lh, 2.96em + 0.75rem). The widest strip has the four buttons, the first
 * page, two ellipses, the current page between its siblings and the last page, and that is the width it asks for.
 * Every step below leaves room for what the step before it keeps with one sibling on each side. A strip that is still
 * too wide scrolls.
 *
 * Step 1 hides the edge buttons and the gap, step 2 the ellipsis, and step 3 every page but the current one.
 * tests/pagination.fit.test.mjs derives the same widths and checks these steps.
 */
.opus-pagination--default {
  --opus-preferred-width: 30rem;

  font-size: var(--opus-control-size-font);
  line-height: var(--opus-control-size-height);

  @supports (inline-size: 1lh) {
    --opus-preferred-width: calc(7lh + (2 + 2 * var(--opus-pagination-siblings, 1)) * (max(1lh, 2.96em + 0.75rem) + 0.125rem) + 1rem);
  }
}

.opus-pagination:not(.opus-pagination--default),
.opus-pagination__strip {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  max-inline-size: 100%;
  overflow-x: auto;
  overscroll-behavior-x: contain;
}

.opus-pagination:not(.opus-pagination--default) {
  gap: var(--opus-space-2xs);
}

.opus-pagination__strip {
  position: relative;
  isolation: isolate;
  container: opus-pagination / inline-size;
  justify-content: safe center;
}

.opus-pagination__strip > * {
  line-height: var(--opus-line-height-body);
}

/* The space between the items is theirs, because a query cannot change the gap of its own container. */
.opus-pagination__strip > :not(.opus-pagination__thumb, .opus-pagination__thumb + *, .opus-pagination__departing) {
  margin-inline-start: var(--opus-pagination-gap, var(--opus-space-2xs));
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
  padding-inline: 0.375rem;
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

@container opus-pagination (inline-size < calc(7lh + 4 * max(1lh, 2.96em + 0.75rem) + 1.25rem)) {
  .opus-pagination__strip > * {
    --opus-pagination-gap: 0px;
  }

  .opus-pagination__strip > .opus-pagination__edge.opus-button {
    display: none;
  }
}

@container opus-pagination (inline-size < calc(5lh + 4 * max(1lh, 2.96em + 0.75rem))) {
  .opus-pagination__ellipsis {
    display: none;
  }
}

/* Without its ellipsis the strip of the first five pages and the last one can be the wider one. */
@container opus-pagination (inline-size < calc(3lh + max(4lh + max(1lh, 2.96em + 0.75rem), 4 * max(1lh, 2.96em + 0.75rem)))) {
  .opus-pagination__strip > .opus-pagination__page:not([aria-current="page"]) {
    display: none;
  }
}
</style>
