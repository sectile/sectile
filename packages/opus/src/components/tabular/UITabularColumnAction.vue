<script setup lang="ts">
import {
  ArrowDown, ArrowDown01, ArrowDownAZ, ArrowUp, ArrowUp01, ArrowUpAZ, ArrowUpDown, CalendarArrowDown, CalendarArrowUp, Ellipsis, Funnel,
} from '@lucide/vue'
import UIButton from '../button/UIButton.vue'

// A sort arrow says what the order means for the column's values: letters, numbers or dates.
const orders = {
  text: { ascending: ArrowUpAZ, descending: ArrowDownAZ },
  number: { ascending: ArrowUp01, descending: ArrowDown01 },
  date: { ascending: CalendarArrowUp, descending: CalendarArrowDown },
  other: { ascending: ArrowUp, descending: ArrowDown },
} as const

const { valueKind = 'other' } = defineProps<{
  kind: 'sort' | 'filter' | 'menu'
  label: string
  /** What the column holds, which picks the sort arrows; a column of another kind gets plain arrows. */
  valueKind?: 'text' | 'number' | 'date' | 'other'
  active?: boolean
  /** Place of a sort rule among the rules, shown beside the arrow while two or more columns sort the rows. */
  priority?: number | null
  /** The words that describe the rule to assistive technology, and the id the button's `aria-describedby` names. */
  description?: { readonly id: string; readonly text: string } | null
}>()
</script>

<template>
  <UIButton
    class="opus-tabular-column-action"
    size="sm"
    variant="ghost"
    data-opus-button-context="column-action"
    :label="label"
    :title="label"
    :data-active="active || undefined"
  >
    <template #leading>
      <template v-if="kind === 'sort'">
        <ArrowUpDown class="opus-tabular-column-action__unsorted" />
        <component :is="orders[valueKind].ascending" class="opus-tabular-column-action__ascending" />
        <component :is="orders[valueKind].descending" class="opus-tabular-column-action__descending" />
      </template>
      <Ellipsis v-else-if="kind === 'menu'" />
      <Funnel v-else :class="{ 'opus-tabular-column-action__filtered': active }" />
    </template>
    <template v-if="priority || description" #trailing>
      <span v-if="priority" class="opus-tabular-column-action__priority" aria-hidden="true">{{ priority }}</span>
      <span v-if="description" :id="description.id" hidden>{{ description.text }}</span>
    </template>
  </UIButton>
</template>

<style>
.opus-tabular-column-action {
  /* No taller than the title's line, so a header with actions is as high as one without. */
  --opus-control-size-height: 1.125rem;
  --opus-control-size-padding-block: 0px;
  --opus-control-size-radius: var(--opus-radius-sm);

  /* The glyph is about the size of the title beside it; the button keeps its room for a pointer. */
  --opus-control-size-icon: 0.875rem;

  flex: none;
  vertical-align: middle;
  min-inline-size: var(--opus-control-size-height);
  color: var(--opus-color-text-muted);
}

/* Hangul and Latin glyphs sit below the middle of their line box, so the arrow drops a little to share the title's middle. */
.opus-tabular-column-action .opus-button__icon {
  translate: 0 1px;
}

/* A filtered column shows a solid funnel, so the state does not rest on the colour alone. */
.opus-tabular-column-action__filtered {
  fill: currentColor;
}

.opus-tabular-column-action__priority {
  font-size: var(--opus-font-size-metadata);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
</style>
