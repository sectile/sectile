<script setup lang="ts">
import { X } from '@lucide/vue'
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
</script>

<template>
  <ol v-if="groups.length > 0" class="opus-tabular-group-path" :aria-label="messages.groupedBy">
    <li v-for="group in groups" :key="group.columnID" class="opus-tabular-group-path__item">
      <UIButton
        size="sm"
        variant="soft"
        :label="messages.removeGroup(nameOf(group.columnID))"
        @click="dispatch({ type: 'toggle-column-group', columnID: group.columnID })"
      >
        {{ nameOf(group.columnID) }}
        <template #trailing>
          <X />
        </template>
      </UIButton>
    </li>
    <li class="opus-tabular-group-path__item">
      <UIButton size="sm" variant="ghost" @click="dispatch({ type: 'set-groups', groups: [] })">
        {{ messages.clearGroups }}
      </UIButton>
    </li>
  </ol>
</template>
