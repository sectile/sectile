<script setup lang="ts">
import { UIAnchor, UIDashboardNavItem } from "@connextable/ui";
import { computed } from "vue";
import { sidebarSearchTransition } from "~/utils/sidebar-search-motion";

const { path, title, partGroups, matchingParts, activePart, visible, expanded } = defineProps<{
  path: string;
  title: string;
  partGroups: readonly { title: string; names: readonly string[] }[];
  matchingParts?: ReadonlySet<string>;
  activePart?: string;
  visible: boolean;
  expanded: boolean;
}>();

defineEmits<{ "update:expanded": [expanded: boolean] }>();

function showsPart(part: string) {
  return matchingParts?.has(part) ?? true;
}

const currentPage = computed(() => {
  if (activePart === undefined) return;
  const activeChild = expanded && activePart && showsPart(activePart)
    && partGroups.some(section => section.names.includes(activePart));
  return activeChild ? undefined : "page";
});
</script>

<template>
  <Transition v-bind="sidebarSearchTransition">
    <UIDashboardNavItem
      v-show="visible"
      :inert="!visible"
      class="playground-sidebar-search-result"
      :class="{ 'playground-sidebar-item--leaf': !partGroups.length }"
      :disclosure-label="partGroups.length ? `${title} 구성 항목` : undefined"
      :expanded="expanded"
      @update:expanded="$emit('update:expanded', $event)"
    >
      <UIAnchor class="playground-sidebar-link" :to="path" :title="title" :current="currentPage">
        <span>{{ title }}</span>
      </UIAnchor>
      <template v-if="partGroups.length" #children>
        <li v-for="section in partGroups" :key="section.title"
          v-show="section.names.some(showsPart)" class="playground-sidebar-part-group">
          <span class="playground-sidebar-part-label">{{ section.title }}</span>
          <ul :aria-label="section.title" role="list">
            <UIDashboardNavItem v-for="part in section.names" :key="part" v-show="showsPart(part)">
              <UIAnchor
                class="playground-sidebar-link"
                :to="`${path}#${part}`"
                :aria-label="part"
                :title="part"
                :current="activePart === part ? 'location' : undefined"
              >
                <span v-if="part.startsWith(title)" class="playground-sidebar-part">
                  <span>{{ title }}</span><span>{{ part.slice(title.length) }}</span>
                </span>
                <span v-else>{{ part }}</span>
              </UIAnchor>
            </UIDashboardNavItem>
          </ul>
        </li>
      </template>
    </UIDashboardNavItem>
  </Transition>
</template>
