<script setup lang="ts">
import { RemoveIcon } from '../shared/icons'
import { nextTick, useTemplateRef } from 'vue'
import UIButton from '../button/UIButton.vue'
import { useMessages } from '../shared/opus.messages'
import { tabularMessages } from './tabular.messages'

const { controller, groups, labels } = defineProps<{
  /** The query's groups, outermost first, from the root's `query.groups`. */
  groups: readonly { readonly columnID: string }[]
  /** The TreeGrid controller that receives the grouping events. */
  controller: { dispatch(event: never): unknown }
  /** Column names for the buttons, by column id; a column without one shows its id. */
  labels?: Readonly<Record<string, string>>
}>()

const messages = useMessages('tabular', tabularMessages)
const dispatch = (event: object) => (controller as { dispatch(event: object): unknown }).dispatch(event)
const nameOf = (columnID: string) => labels?.[columnID] ?? columnID

const list = useTemplateRef<HTMLElement>('list')
const GRID_ROOT = '[data-scope="data-tree-grid"][data-part="root"]'

/**
 * Dispatches a grouping event for the button that was activated. The button leaves with its group, and focus
 * with it, so focus moves to the chip that takes its place, to the one before when the last chip left, and to
 * the grid when no chip is left, because the list leaves with the last group.
 */
async function change(event: Event, grouping: object) {
  const button = event.currentTarget as HTMLButtonElement | null
  const buttons = Array.from(list.value?.querySelectorAll('button') ?? [])
  const index = button === null ? -1 : buttons.indexOf(button)
  // The nearest ancestor that holds a grid is the toolbar's place in the page; the grid is looked up after the update.
  let page: HTMLElement | null = list.value?.parentElement ?? null
  while (page !== null && page.querySelector(GRID_ROOT) === null) page = page.parentElement
  dispatch(grouping)
  await nextTick()
  if (button === null || button.isConnected) return
  const chips = Array.from(list.value?.querySelectorAll('button') ?? [])
  // The last button is the one that clears the groups, so the chips are the ones before it.
  const chip = chips[Math.min(index, chips.length - 2)] ?? chips.at(-1)
  if (chip !== undefined) chip.focus()
  else {
    const root = page?.querySelector<HTMLElement>(GRID_ROOT) ?? null
    ;(root?.querySelector<HTMLElement>('[data-part="cell"][tabindex="0"]') ?? root)?.focus()
  }
}
</script>

<template>
  <ol v-if="groups.length > 0" ref="list" class="opus-tabular-group-path" :aria-label="messages.groupedBy">
    <li v-for="group in groups" :key="group.columnID" class="opus-tabular-group-path__item">
      <UIButton
        size="sm"
        variant="soft"
        :label="messages.removeGroup(nameOf(group.columnID))"
        @click="change($event, { type: 'toggle-column-group', columnID: group.columnID })"
      >
        {{ nameOf(group.columnID) }}
        <template #trailing>
          <RemoveIcon />
        </template>
      </UIButton>
    </li>
    <li class="opus-tabular-group-path__item">
      <UIButton size="sm" variant="ghost" @click="change($event, { type: 'set-groups', groups: [] })">
        {{ messages.clearGroups }}
      </UIButton>
    </li>
  </ol>
</template>
