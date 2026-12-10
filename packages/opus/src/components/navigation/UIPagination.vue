<script setup lang="ts">
import { Ellipsis } from '@lucide/vue'
import { PaginationItem, PaginationRoot, type PaginationControlLabelResolver, type PaginationRootProps, type PaginationRootSlotProps } from '@sectile/vue/pagination'
import { computed } from 'vue'
import { interactionStyleAttributes } from '../../styles/interaction.state'
import UIButton from '../button/UIButton.vue'
import { definedControlAttrs } from '../shared/control.attributes'
import { useLabelLanguage } from '../shared/control-labels'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { defineRecipe } from '../shared/recipe-variants'
import { paginationControlLabels, UIPaginationFirst, UIPaginationLast, UIPaginationNext, UIPaginationPrevious } from './pagination.parts'
import { vPaginationMotion } from './pagination.motion'

const paginationRecipe = defineRecipe({
  slots: { root: { class: 'ui-pagination' } },
  variants: { composition: { default: { root: { class: 'ui-pagination--default' } } } },
})

const props = withDefaults(defineProps<PaginationRootProps & { size?: ControlSize }>(), {
  size: 'sm',
  siblingCount: 1,
  showControls: true,
  showEdges: true,
})
const language = useLabelLanguage('ko')
const rootProps = computed(() => {
  const { size: _size, ...pagination } = props
  const currentLanguage = language.value
  return {
    ...definedControlAttrs(pagination),
    label: pagination.label ?? (currentLanguage === 'ko' ? '페이지 탐색' : 'Pagination'),
    getPageLabel: pagination.getPageLabel ?? ((page: number) => currentLanguage === 'ko' ? `${page} 페이지` : `Page ${page}`),
    getControlLabel: pagination.getControlLabel ?? ((control: Parameters<PaginationControlLabelResolver>[0]) =>
      paginationControlLabels[control][currentLanguage]),
  }
})

defineEmits<{ 'update:modelValue': [page: number]; 'update:itemsPerPage': [size: number] }>()
defineSlots<{ default?(state: PaginationRootSlotProps): unknown }>()
</script>

<template>
  <PaginationRoot v-bind="{ ...rootProps, ...paginationRecipe({ composition: $slots['default'] ? undefined : 'default' }).root }"
    @update:model-value="$emit('update:modelValue', $event)"
    @update:items-per-page="$emit('update:itemsPerPage', $event)"
    v-slot="state">
    <slot v-bind="state">
      <div v-if="state.pageCount" v-pagination-motion="state.page" class="ui-pagination__strip">
        <span class="ui-pagination__thumb" aria-hidden="true" />
        <UIPaginationFirst v-if="showControls" :size="size" :aria-label="rootProps.getControlLabel('first-page')" class="ui-pagination__edge" />
        <UIPaginationPrevious v-if="showControls" :size="size" :aria-label="rootProps.getControlLabel('previous-page')" />
        <template v-for="item in state.items" :key="item.type === 'page' ? item.page : item.type === 'ellipsis' ? item.side : item.control">
          <PaginationItem v-if="item.type === 'page'" as-child :item="item" v-slot="{ selected }">
            <UIButton v-bind="interactionStyleAttributes({ selected })" :size="size"
              :variant="selected ? 'soft' : 'ghost'" :label="rootProps.getPageLabel(item.page)"
              :data-ui-pagination-page="item.page" class="ui-pagination__page">
              <span class="ui-pagination__number">{{ item.page }}</span>
            </UIButton>
          </PaginationItem>
          <span v-else-if="item.type === 'ellipsis'" v-bind="controlRecipe({ size }).root" :data-ui-pagination-gap="item.side"
            class="ui-pagination__ellipsis" aria-hidden="true">
            <Ellipsis focusable="false" />
          </span>
        </template>
        <UIPaginationNext v-if="showControls" :size="size" :aria-label="rootProps.getControlLabel('next-page')" />
        <UIPaginationLast v-if="showControls" :size="size" :aria-label="rootProps.getControlLabel('last-page')" class="ui-pagination__edge" />
      </div>
    </slot>
  </PaginationRoot>
</template>

<style>
.ui-pagination--default {
  container: ui-pagination / inline-size;
  inline-size: 30rem;
}

.ui-pagination,
.ui-pagination__strip {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: var(--ui-space-2xs);
  max-inline-size: 100%;
  overflow-x: auto;
}

.ui-pagination__strip {
  position: relative;
  isolation: isolate;
  inline-size: 100%;
  justify-content: safe center;
}

.ui-pagination__thumb,
.ui-pagination__departing {
  position: absolute;
  pointer-events: none;
}

.ui-pagination__thumb {
  display: none;
  z-index: -1;
  transform-origin: left center;
}

.ui-pagination__strip[data-moving-selection] > .ui-pagination__thumb {
  display: block;
}

.ui-pagination__strip[data-moving-selection] > .ui-pagination__page[aria-current="page"] {
  background-color: transparent;
}

.ui-pagination__number {
  display: block;
}

.ui-pagination__departing {
  font-variant-numeric: tabular-nums;
}

.ui-pagination__departing > svg {
  display: block;
  inline-size: 100%;
  block-size: 100%;
}

.ui-pagination > :is(button, [data-part="item"]),
.ui-pagination__strip > * {
  flex: none;
}

.ui-pagination :where([data-scope="pagination"][data-part="control"][data-ui-button-layout="neutral-icon"][data-variant="ghost"]) {
  --ui-input-state-surface: transparent;
}

.ui-pagination .ui-pagination__page {
  min-inline-size: var(--ui-control-size-height);
  padding-inline: var(--ui-control-size-padding-block);
  font-variant-numeric: tabular-nums;
  transition-property: none;
}

.ui-pagination__ellipsis {
  display: grid;
  place-items: center;
  inline-size: var(--ui-control-size-height);
  block-size: var(--ui-control-size-height);
  padding: 0;
  color: var(--ui-color-text-muted);
}

.ui-pagination__ellipsis > svg {
  inline-size: var(--ui-control-size-icon);
  block-size: var(--ui-control-size-icon);
}

@container ui-pagination (inline-size < 26rem) {
  .ui-pagination__strip {
    gap: 0;
  }

  .ui-pagination__strip > .ui-pagination__edge.ui-button {
    display: none;
  }
}

@container ui-pagination (inline-size < 17rem) {
  .ui-pagination__strip > .ui-pagination__page:not([aria-current="page"]),
  .ui-pagination__ellipsis {
    display: none;
  }
}
</style>
