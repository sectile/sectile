<script setup lang="ts">
import { ArrowDown, ArrowUp, ArrowUpDown, Ellipsis, ListFilter } from '@lucide/vue'
import UIButton from '../button/UIButton.vue'

defineProps<{
  kind: 'sort' | 'filter' | 'menu'
  label: string
  active?: boolean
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
</style>
