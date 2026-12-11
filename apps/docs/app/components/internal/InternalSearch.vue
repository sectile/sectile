<script setup lang="ts">
import { BookOpen, Braces, FileText, LayoutDashboard, MonitorPlay, Search } from '@lucide/vue'
import type { CommandPaletteGroup, CommandPaletteItem } from '@sectile/opus'
import { computed, ref } from 'vue'
import { createInternalSearch, type InternalSearchEntry, type InternalSearchKind } from '~/data/docs-search'
import { docsSection, docsSections, docsTopicPages } from '~/data/docs-navigation'
import { docsHeaderButton } from '~/data/docs-appearance'
import { apiGroups, publicApiPath } from '~/data/public-api'
import { showcaseApps } from '~/data/showcase-apps'
import { items } from '#build/docs-public-api.js'

const { guides } = defineProps<{ guides: Iterable<Pick<InternalSearchEntry, 'path' | 'title' | 'description' | 'parts'>> }>()
const kinds = new Map(apiGroups.map(group => [group.id, group.title]))
const categories = {
  guide: { title: '가이드', icon: BookOpen },
  component: { title: '컴포넌트 사용법', icon: FileText },
  layout: { title: '레이아웃 사용법', icon: LayoutDashboard },
  showcase: { title: '쇼케이스', icon: MonitorPlay },
  api: { title: 'API 참조', icon: Braces },
}
const sectionKinds: Record<(typeof docsSections)[number]['id'], InternalSearchKind> = {
  start: 'guide',
  design: 'guide',
  components: 'component',
  layouts: 'layout',
  showcase: 'showcase',
  api: 'api',
}
const shortcuts = docsSections.map(section => ({ ...section, kind: sectionKinds[section.id] }))
const candidates: InternalSearchEntry[] = [
  ...shortcuts.filter(entry => entry.kind !== 'guide'),
  ...docsTopicPages.map(topic => ({ ...topic, kind: 'guide' as const })),
  ...Array.from(guides, guide => ({ ...guide, kind: sectionKinds[docsSection(guide.path).id] })),
  ...showcaseApps.map(({ id, title, description }) => ({ path: `/showcase/${id}`, title, description, kind: 'showcase' as const })),
  ...items.map(item => ({ title: item.name, path: publicApiPath(item.slug), kind: 'api' as const, detail: kinds.get(item.kind) })),
]
const search = createInternalSearch(candidates)

const query = ref('')
const paletteGroups = computed((): readonly CommandPaletteGroup<CommandPaletteItem>[] => {
  const makeItems = (entries: readonly InternalSearchEntry[]) => entries.map(entry => ({
    id: entry.path, href: entry.path, label: entry.title, detail: entry.detail, icon: categories[entry.kind].icon,
  }))
  if (!query.value.trim()) return [{ id: 'shortcuts', label: '바로가기', items: makeItems(shortcuts) }]
  return Array.from(search(query.value), ([kind, entries]) => ({
    id: kind, label: categories[kind].title, items: makeItems(entries), filter: (_term, items) => items,
  }))
})
</script>

<template>
  <UICommandPalette v-model="query" mode="dialog" title="문서 검색" :groups="paletteGroups" role="search" aria-label="문서"
    label="검색어" placeholder="컴포넌트, 가이드, API 검색" clear-label="검색어 지우기">
    <template #trigger>
      <UIButton v-bind="docsHeaderButton" :icon="Search" label="문서 검색" title="문서 검색 (Ctrl/⌘ K)" aria-keyshortcuts="Control+K Meta+K">
        <span class="internal-search-label">검색</span>
      </UIButton>
    </template>
  </UICommandPalette>
</template>

<style scoped>
@media (width <= 36rem) {
  .internal-search-label { display: none; }
}
</style>
