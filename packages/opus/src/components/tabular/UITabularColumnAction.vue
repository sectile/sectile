<script setup lang="ts">
import { ArrowDown, ArrowUp, ArrowUpDown, Ellipsis, ListFilter } from '@lucide/vue'
import UIButton from '../button/UIButton.vue'

defineProps<{
  kind: 'sort' | 'filter' | 'menu'
  label: string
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
        <ArrowUp class="opus-tabular-column-action__ascending" />
        <ArrowDown class="opus-tabular-column-action__descending" />
      </template>
      <Ellipsis v-else-if="kind === 'menu'" />
      <ListFilter v-else />
    </template>
    <template v-if="priority || description" #trailing>
      <span v-if="priority" class="opus-tabular-column-action__priority" aria-hidden="true">{{ priority }}</span>
      <span v-if="description" :id="description.id" hidden>{{ description.text }}</span>
    </template>
  </UIButton>
</template>

<style>
.opus-tabular-column-action {
  --opus-control-size-height: var(--opus-tabular-action-size, var(--opus-control-height-small));
  --opus-control-size-padding-block: 0px;
  --opus-control-size-radius: var(--opus-radius-sm);

  flex: none;
  min-inline-size: var(--opus-control-size-height);
  color: var(--opus-color-text-muted);
}

.opus-tabular-column-action__priority {
  font-size: var(--opus-font-size-metadata);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
</style>
