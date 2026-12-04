<script setup lang="ts">
import { BookOpen, Braces, FileText, LayoutDashboard, MonitorPlay, Search } from "@lucide/vue";
import { defineComponentHandlers, useCommandPalette, useShortcuts, type CommandPaletteGroup } from "@connextable/ui";
import { computed, ref, useTemplateRef, watch } from "vue";
import { createDocsSearch, type DocsSearchEntry, type DocsSearchKind } from "~/data/docs-search";
import { docsSection, docsSections, docsTopicPages } from "~/data/docs-navigation";
import { docsHeaderButton } from "~/data/docs-appearance";
import { apiGroups, publicApiPath } from "~/data/public-api";
import { showcaseApps } from "~/data/showcase-apps";
import { items } from "#build/docs-public-api.js";

const { guides } = defineProps<{ guides: Iterable<Pick<DocsSearchEntry, "path" | "title" | "description" | "parts">> }>();
const kinds = new Map(apiGroups.map(group => [group.id, group.title]));
const categories = {
  guide: { title: "가이드", icon: BookOpen },
  component: { title: "컴포넌트 사용법", icon: FileText },
  layout: { title: "레이아웃 사용법", icon: LayoutDashboard },
  showcase: { title: "쇼케이스", icon: MonitorPlay },
  api: { title: "API 참조", icon: Braces },
};
const sectionKinds: Record<(typeof docsSections)[number]["id"], DocsSearchKind> = {
  start: "guide",
  design: "guide",
  components: "component",
  layouts: "layout",
  showcase: "showcase",
  api: "api",
};
const shortcuts = docsSections.map(section => ({ ...section, kind: sectionKinds[section.id] }));
const candidates: DocsSearchEntry[] = [
  ...shortcuts.filter(entry => entry.kind !== "guide"),
  ...docsTopicPages.map(topic => ({ ...topic, kind: "guide" as const })),
  ...Array.from(guides, guide => ({ ...guide, kind: sectionKinds[docsSection(guide.path).id] })),
  ...showcaseApps.map(({ id, title, description }) => ({ path: `/showcase/${id}`, title, description, kind: "showcase" as const })),
  ...items.map(item => ({ title: item.name, path: publicApiPath(item.slug), kind: "api" as const, detail: kinds.get(item.kind) })),
];
const search = createDocsSearch(candidates);

const open = ref(false);
const query = ref("");
const activePath = ref<string>();
const searchRegion = useTemplateRef<HTMLDivElement>("searchRegion");
const resultsList = useTemplateRef<HTMLDivElement>("resultsList");
const router = useRouter();
const searchBox = () => searchRegion.value?.querySelector<HTMLInputElement>('[role="searchbox"]') ?? undefined;
type SearchItem = DocsSearchEntry & { id: string; label: string };
const paletteGroups = computed((): readonly CommandPaletteGroup<SearchItem>[] => {
  const makeItems = (entries: readonly DocsSearchEntry[]) => entries.map(entry => ({ ...entry, id: entry.path, label: entry.title }));
  if (!query.value.trim()) return [{ id: "shortcuts", label: "바로가기", items: makeItems(shortcuts) }];
  return Array.from(search(query.value), ([kind, entries]) => ({
    id: kind, label: categories[kind].title, items: makeItems(entries), filter: (_term, items) => items,
  }));
});
const palette = useCommandPalette({ groups: paletteGroups, query, active: open });
const groups = computed(() => palette.value.map(group => ({ title: group.label, entries: group.items })));
const results = computed(() => groups.value.flatMap(group => group.entries));
const selected = computed(() => results.value.find(item => item.path === activePath.value) ?? results.value[0]);

useShortcuts({ "Mod+K": { allowInEditable: true, handler: () => { open.value = true; } } });
watch(open, value => {
  if (value) return;
  query.value = "";
  activePath.value = undefined;
});
watch(query, () => {
  activePath.value = undefined;
  resultsList.value?.scrollTo({ top: 0 });
});

function openSelected() {
  if (!selected.value) return;
  void router.push(selected.value.path);
  open.value = false;
}

function selectResult(event: KeyboardEvent) {
  if (event.isComposing || !selected.value) return;
  event.preventDefault();
  openSelected();
}

function focusFirst(event: KeyboardEvent) {
  if (event.isComposing || !results.value.length) return;
  event.preventDefault();
  resultsList.value?.querySelector("a")?.focus();
}

function moveResult(event: KeyboardEvent, direction: -1 | 1) {
  const links = Array.from(resultsList.value?.querySelectorAll("a") ?? []);
  const index = links.findIndex(link => link === event.target);
  if (index < 0) return;
  event.preventDefault();
  if (index === 0 && direction === -1) searchBox()?.focus();
  else links[index + direction]?.focus();
}

const openSelectedHandlers = defineComponentHandlers("Button", { click: openSelected });
</script>

<template>
  <UIDialog v-model:open="open" title="문서 검색" panel-class="docs-search-panel" :show-close="false"
    :initial-focus="searchBox()">
    <template #trigger>
      <UIButton v-bind="docsHeaderButton" :icon="Search" label="문서 검색" title="문서 검색 (Ctrl/⌘ K)" aria-keyshortcuts="Control+K Meta+K">
        <span class="docs-search-label">검색</span>
      </UIButton>
    </template>
    <template #body="{ close }">
      <div ref="searchRegion" role="search" aria-label="문서" class="docs-search">
        <UIInput v-model="query" class="docs-search__input" :icon="Search" size="lg" variant="soft"
          label="검색어" placeholder="컴포넌트, 가이드, API 검색"
          role="searchbox" autocomplete="off" clearable clear-label="검색어 지우기"
          @keydown.enter="selectResult" @keydown.down="focusFirst" />
        <div ref="resultsList" class="docs-search__results ui-scrollbar" :data-empty="!results.length || undefined"
          @keydown.down="moveResult($event, 1)" @keydown.up="moveResult($event, -1)">
          <template v-if="results.length">
            <section v-for="group in groups" :key="group.title" class="docs-search__group">
              <h2>{{ group.title }}</h2>
              <ul role="list" :aria-label="group.title">
                <li v-for="result in group.entries" :key="result.path">
                  <UIAnchor :to="result.path" :data-highlighted="result.path === selected?.path || undefined"
                    @focus="activePath = result.path" @pointermove="activePath = result.path" @click="open = false">
                    <component :is="categories[result.kind].icon" class="docs-search__result-icon" aria-hidden="true" />
                    <span>{{ result.title }}</span>
                    <small v-if="result.detail">{{ result.detail }}</small>
                  </UIAnchor>
                </li>
              </ul>
            </section>
          </template>
          <p v-else class="docs-search__empty" role="status">검색 결과가 없습니다.</p>
        </div>
        <div class="docs-search__island">
          <span class="docs-search__hint">
            <kbd data-symbol>↑</kbd>
            <kbd data-symbol>↓</kbd>
            이동
          </span>
          <UIButton class="docs-search__action" size="sm" variant="ghost" :disabled="!selected" v-bind="openSelectedHandlers">
            열기 <kbd data-symbol aria-hidden="true">↵</kbd>
          </UIButton>
          <UIButton class="docs-search__action" size="sm" variant="ghost" label="검색 닫기" @click="close">
            닫기 <kbd aria-hidden="true">Esc</kbd>
          </UIButton>
        </div>
      </div>
    </template>
  </UIDialog>
</template>

<style>
.docs-search-panel.ui-dialog-panel:not([hidden]) {
  --docs-search-top: clamp(var(--ui-space-lg), 10dvh, 6rem);
  --ui-dialog-padding: var(--ui-space-lg);

  inset: var(--docs-search-top) auto auto 50%;
  translate: -50% 0;
  inline-size: min(44rem, calc(100vi - 2 * var(--ui-space-lg)));
  max-block-size: calc(100dvh - var(--docs-search-top) - var(--ui-space-lg));
}

.docs-search-panel .ui-overlay-panel-sections__header {
  position: absolute;
  clip-path: inset(50%);
}
</style>

<style scoped>
.docs-search {
  --docs-search-item-inset: var(--ui-space-md);
  --docs-search-icon-size: 1.25rem;

  display: grid;
  gap: var(--ui-space-md);
}

.docs-search__input {
  --ui-control-size-padding-inline: var(--docs-search-item-inset);
  --ui-control-size-icon: var(--docs-search-icon-size);

  box-sizing: border-box;
  inline-size: 100%;
}

.docs-search__results {
  min-block-size: min(6rem, 20dvh);
  max-block-size: min(26rem, 52dvh);
  overflow: auto;
  overscroll-behavior: contain;
}

.docs-search__results[data-empty] { display: grid; place-items: center; }
.docs-search__group + .docs-search__group { margin-block-start: var(--ui-space-md); }
.docs-search__group h2,
.docs-search__empty { margin: 0; color: var(--ui-color-text-muted); font-size: var(--ui-font-size-body-sm); }
.docs-search__group h2 {
  padding: var(--ui-space-xs) var(--docs-search-item-inset);
  font-weight: 650;
}
.docs-search ul {
  display: grid;
  gap: var(--ui-space-2xs);
  margin: 0;
  padding: 0;
  list-style: none;
}
.docs-search a {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--ui-space-sm);
  box-sizing: border-box;
  min-block-size: var(--ui-control-height);
  padding: var(--ui-space-sm) var(--docs-search-item-inset);
  border: var(--ui-frame-border-width) solid transparent;
  border-radius: var(--ui-control-radius);
  color: var(--ui-color-text);
  text-decoration: none;
  overflow-wrap: anywhere;
}
.docs-search a[data-highlighted] { background: var(--ui-color-selected); }
.docs-search a:focus-visible { outline-offset: calc(-1 * var(--ui-focus-ring-width)); }
.docs-search a > .docs-search__result-icon {
  inline-size: var(--docs-search-icon-size);
  block-size: var(--docs-search-icon-size);
  color: var(--ui-color-accent);
}
.docs-search small {
  max-inline-size: 13ch;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
  text-align: end;
}
.docs-search__island {
  --docs-search-key-size: calc(var(--ui-space-lg) + var(--ui-space-xs));

  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  justify-self: end;
  gap: var(--ui-space-2xs);
  box-sizing: border-box;
  max-inline-size: 100%;
  padding: var(--ui-space-2xs) var(--ui-space-xs);
  border: var(--ui-frame-border-width) solid var(--ui-color-border);
  border-radius: var(--ui-radius-full);
  background: var(--ui-color-surface-floating);
  backdrop-filter: var(--ui-floating-surface-filter);
  box-shadow: var(--ui-shadow-elevated);
}
.docs-search__island .docs-search__action {
  --ui-control-size-height: calc(var(--ui-control-height-small) - 3 * var(--ui-space-2xs));
  --ui-control-size-radius: var(--ui-radius-full);
  --ui-control-size-padding-block: 0;
  --ui-control-size-padding-inline: var(--ui-space-sm);

  font-weight: 500;
}
.docs-search__hint {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-xs);
  padding-inline: var(--ui-space-sm);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}
.docs-search__island kbd {
  display: inline-grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  min-inline-size: calc(var(--docs-search-key-size) + var(--ui-space-sm));
  block-size: var(--docs-search-key-size);
  padding-inline: var(--ui-space-2xs);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-xs);
  color: var(--ui-color-text-muted);
  font: var(--ui-font-size-caption) / 1 var(--ui-font-mono);
}

.docs-search__island kbd[data-symbol] {
  min-inline-size: 0;
  inline-size: var(--docs-search-key-size);
  padding-inline: 0;
  font: 400 var(--ui-font-size-body) / 1 var(--ui-font-sans);
}

@media (width <= 36rem) {
  .docs-search-label { display: none; }
}
</style>
