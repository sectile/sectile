<script setup lang="ts">
import {
  UIAnchor,
  UIDashboard,
  UIDashboardNavbar,
  UIDashboardNavGroup,
  UIDashboardNavItem,
  UIDashboardPanel,
  UIDashboardSidebar,
  UIHostProvider,
  UIInput,
  UITemporalProvider,
} from "@connextable/ui";
import { Search } from "@lucide/vue";
import { computed, nextTick, onMounted, ref, useTemplateRef, watch, type ComponentPublicInstance } from "vue";
import { catalog, catalogBySlug } from "~/data/catalog";
import { catalogNavigation, relatedComponents } from "~/data/catalog-navigation";
import { referencePartGroups } from "~/data/catalog-reference";
import { defaultDocsAppearance, type DocsAppearance } from "~/data/docs-appearance";
import { standaloneReference } from "~/data/standalone-references";
import { captureSidebarSearchPositions, sidebarSearchTransition } from "~/utils/sidebar-search-motion";
import "~/styles/docs-appearance.css";
import { guidePages } from "#shared/guide-pages";
import { sitePageUrl } from "#shared/utils/site-url";

type CatalogItem = {
  path: string;
  title: string;
  description?: string;
  parts: readonly string[];
};

const route = useRoute();
const router = useRouter();
const { app: { baseURL }, public: { siteUrl } } = useRuntimeConfig();
const brandMark = `${baseURL}connextable-ui-icon.svg`;
const brandWordmark = `${baseURL}connextable-ui-wordmark.png`;
const documentContent = useTemplateRef<HTMLElement>("documentContent");
const sidebar = useTemplateRef<InstanceType<typeof UIDashboardSidebar>>("sidebar");
const sidebarResults = useTemplateRef<ComponentPublicInstance>("sidebarResults");
const navbar = useTemplateRef<InstanceType<typeof UIDashboardNavbar>>("navbar");
const appearance = ref<DocsAppearance>({ ...defaultDocsAppearance });
const sidebarHeight = ref<number>();
const measuredStickyHeight = ref<number>();
const searchInput = useTemplateRef("searchInput");
const searchQuery = ref("");
const expandedItems = ref<Record<string, boolean>>({});
const expandedSearchItems = ref<Record<string, boolean>>({});
const mounted = ref(false);
const selectedPart = computed(() => mounted.value ? route.hash.slice(1) : "");
const catalogPage = computed(() =>
  route.name === "components-name" ? catalogBySlug.get(String(route.params.name)) : undefined,
);
const title = computed(() =>
  catalogPage.value?.title ?? route.meta.title,
);
const description = computed(() =>
  catalogPage.value?.description ?? route.meta.description,
);
const standalone = computed(() => route.path.startsWith("/components/") && !catalogPage.value
  ? standaloneReference(route.path.split("/").filter(Boolean).at(-1) ?? "", route.meta.componentParts ?? [])
  : undefined);
const entries = new Map<string, CatalogItem>();

for (const { path, meta, aliasOf } of router.getRoutes()) {
  if (aliasOf || !path.startsWith("/components/") || typeof meta.title !== "string") continue;
  entries.set(path.slice("/components/".length), {
    path, title: meta.title, description: typeof meta.description === "string" ? meta.description : undefined,
    parts: meta.componentParts ?? [],
  });
}

for (const { slug, title, description, parts } of catalog) {
  entries.set(slug, { path: `/components/${slug}`, title, description, parts: parts ?? [] });
}

const groups = catalogNavigation.map(({ title, slugs }) => ({
  title,
  searchTitle: normalizeSearch(title),
  items: slugs.map((slug) => {
    const entry = entries.get(slug);
    if (!entry) throw new Error(`Missing catalog page for ${slug}`);
    return {
      ...entry,
      partGroups: referencePartGroups(entry.parts),
      searchTitle: normalizeSearch(entry.title),
      searchDescription: normalizeSearch(entry.description ?? ""),
      searchParts: entry.parts.map(name => ({ name, text: normalizeSearch(name) })),
    };
  }),
}));
const categoryByPath = new Map(groups.flatMap(({ title, items }) => items.map(({ path }) => [path, title] as const)));
const category = computed(() => categoryByPath.get(route.path));
const related = computed(() => {
  if (!category.value) return [];
  const slug = route.path.split("/").filter(Boolean).at(-1)!;
  return (relatedComponents[slug] ?? []).map(target => {
    const entry = entries.get(target);
    if (!entry) throw new Error(`Missing related component ${slug} / ${target}`);
    return entry;
  });
});

function normalizeSearch(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[\s_-]+/gu, "");
}

const query = computed(() => normalizeSearch(searchQuery.value));
const guidePaths = new Set(guidePages.map(({ path }) => path));
const guideSearchResults = computed<{
  visible: boolean;
  items: ReadonlySet<string>;
}>((previous) => {
  const matches = new Set(guidePages
    .filter(({ title }) => normalizeSearch(title).includes(query.value))
    .map(({ path }) => path));
  return {
    visible: matches.size > 0,
    items: matches.size ? matches : previous?.items ?? guidePaths,
  };
});

type SidebarItemMatches = ReadonlyMap<string, true | ReadonlySet<string>>;

const searchResults = computed<{
  groups: ReadonlySet<string>;
  items: ReadonlyMap<string, SidebarItemMatches>;
} | undefined>((previous) => {
  const term = query.value;
  if (!term) return;

  const visibleGroups = new Set<string>();
  const renderedItems = new Map<string, SidebarItemMatches>();
  for (const group of groups) {
    const groupMatches = group.searchTitle.includes(term);
    const matches = new Map<string, true | ReadonlySet<string>>();
    for (const item of group.items) {
      if (item.searchTitle.includes(term)) {
        matches.set(item.path, true);
      } else {
        const parts = item.searchParts.filter(part => part.text.includes(term));
        if (parts.length) matches.set(item.path, new Set(parts.map(part => part.name)));
        else if (groupMatches || item.searchDescription.includes(term)) matches.set(item.path, true);
      }
    }
    if (matches.size) visibleGroups.add(group.title);
    // Keep the last matching rows in place while their group fades out.
    const items = matches.size ? matches : previous?.items.get(group.title);
    if (items) renderedItems.set(group.title, items);
  }
  return { groups: visibleGroups, items: renderedItems };
});
const noSearchResults = computed(() => !guideSearchResults.value.visible && searchResults.value?.groups.size === 0);

function showsGroup(group: string) {
  return searchResults.value?.groups.has(group) ?? true;
}

function showsItem(group: string, path: string) {
  return searchResults.value?.items.get(group)?.has(path) ?? true;
}

function matchingParts(group: string, path: string) {
  const match = searchResults.value?.items.get(group)?.get(path);
  return match === true ? undefined : match;
}

watch(query, () => {
  expandedSearchItems.value = {};
  sidebar.value?.scrollNavigationToTop();
  const container = sidebarResults.value?.$el;
  if (container instanceof HTMLElement) captureSidebarSearchPositions(container);
});

watch([sidebar, navbar, () => appearance.value.dashboard], ([sidebarComponent, navbarComponent], _, onCleanup) => {
  const sidebarElement = sidebarComponent?.$el;
  const header = navbarComponent?.$el?.parentElement;
  if (!(sidebarElement instanceof HTMLElement) || !(header instanceof HTMLElement)) return;

  let frame = 0;
  const measure = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(async () => {
      sidebarHeight.value = sidebarElement.getBoundingClientRect().height;
      await nextTick();
      const inset = Number.parseFloat(getComputedStyle(header).insetBlockStart) || 0;
      measuredStickyHeight.value = inset + header.getBoundingClientRect().height;
    });
  };
  const observer = new ResizeObserver(measure);
  observer.observe(header);
  observer.observe(sidebarElement);
  measure();
  onCleanup(() => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  });
}, { flush: "post" });

function isExpanded(group: string, path: string) {
  if (query.value) {
    return expandedSearchItems.value[path] ?? Boolean(matchingParts(group, path));
  }

  return expandedItems.value[path] ?? false;
}

function setExpanded(path: string, expanded: boolean) {
  const items = query.value ? expandedSearchItems : expandedItems;
  items.value[path] = expanded;
}

function clearSearch() {
  searchQuery.value = "";
  searchInput.value?.focus({ preventScroll: true });
}

function onSearchEscape(event: KeyboardEvent) {
  if (event.isComposing || !searchQuery.value) return;
  event.stopPropagation();
  clearSearch();
}

const canonical = computed(() => title.value ? sitePageUrl(siteUrl, route.path) : undefined);
useSeoMeta({
  description: () => typeof description.value === "string" ? description.value : undefined,
  ogSiteName: "Connextable UI",
  ogDescription: () => typeof description.value === "string" ? description.value : undefined,
  ogTitle: () => title.value ? `${title.value} | Connextable UI` : "Connextable UI",
  ogUrl: () => canonical.value,
});
useHead(() => ({
  title: title.value ? `${title.value} | Connextable UI` : "Connextable UI",
  link: [
    { rel: "icon", type: "image/svg+xml", sizes: "any", href: brandMark },
    ...(canonical.value ? [{ rel: "canonical" as const, href: canonical.value }] : []),
  ],
  htmlAttrs: {
    lang: "ko",
    "data-docs-theme": appearance.value.theme,
    "data-docs-accent": appearance.value.accent,
    "data-docs-corners": appearance.value.corners,
    "data-docs-density": appearance.value.density,
    style: measuredStickyHeight.value !== undefined
      ? `--playground-sticky-height: ${measuredStickyHeight.value}px;`
      : undefined,
  },
}));

onMounted(() => { mounted.value = true; });
</script>

<template>
  <UIDashboard :variant="appearance.dashboard" fixed-frame class="playground-dashboard" :data-docs-sidebar="appearance.sidebar"
    :style="sidebarHeight === undefined ? undefined : { '--playground-sidebar-height': `${sidebarHeight}px` }">
    <template #sidebar>
      <UIDashboardSidebar ref="sidebar" label="문서">
        <template #header>
          <a class="playground-skip" href="#playground-content">본문으로 건너뛰기</a>
          <UIAnchor class="playground-brand" to="/">
            <img class="playground-brand__wordmark" :src="brandWordmark" alt="Connextable UI" width="960" height="102" />
          </UIAnchor>
        </template>
        <template #navigation-header>
          <div role="search" aria-label="문서" @keydown.esc="onSearchEscape">
            <UIInput
              ref="searchInput"
              v-model="searchQuery"
              size="sm"
              variant="outline"
              role="searchbox"
              label="문서 검색"
              placeholder="문서 검색"
              autocomplete="off"
              clearable
              clear-label="검색어 지우기"
            >
              <template #leading><Search aria-hidden="true" /></template>
            </UIInput>
          </div>
        </template>
        <TransitionGroup ref="sidebarResults" tag="div" class="playground-sidebar-results" v-bind="sidebarSearchTransition">
          <p
            v-show="noSearchResults"
            key="no-search-results"
            class="playground-sidebar-search-result playground-sidebar-search__empty"
            role="status"
            :inert="!noSearchResults"
          >
            검색 결과가 없습니다.
          </p>
          <UIDashboardNavGroup
            v-show="guideSearchResults.visible"
            key="guide-pages"
            label="시작하기"
            class="playground-sidebar-search-result"
            :inert="!guideSearchResults.visible"
          >
            <TransitionGroup v-bind="sidebarSearchTransition">
              <UIDashboardNavItem
                v-for="guide in guidePages"
                :key="guide.path"
                v-show="guideSearchResults.items.has(guide.path)"
                class="playground-sidebar-search-result"
                :inert="!guideSearchResults.items.has(guide.path)"
              >
                <UIAnchor :to="guide.path" :current="route.path === guide.path ? 'page' : undefined">
                  {{ guide.title }}
                </UIAnchor>
              </UIDashboardNavItem>
            </TransitionGroup>
          </UIDashboardNavGroup>
          <UIDashboardNavGroup
            v-for="group in groups"
            :key="group.title"
            v-show="showsGroup(group.title)"
            :label="group.title"
            class="playground-sidebar-search-result"
            :inert="!showsGroup(group.title)"
          >
            <DocsCatalogNavItem
              v-for="item in group.items"
              :key="item.path"
              :path="item.path"
              :title="item.title"
              :part-groups="item.partGroups"
              :matching-parts="matchingParts(group.title, item.path)"
              :active-part="route.path === item.path ? selectedPart : undefined"
              :visible="showsItem(group.title, item.path)"
              :expanded="isExpanded(group.title, item.path)"
              @update:expanded="setExpanded(item.path, $event)"
            />
          </UIDashboardNavGroup>
        </TransitionGroup>
        <template #footer>
          <code class="playground-package">@connextable/ui</code>
        </template>
      </UIDashboardSidebar>
    </template>
    <UIDashboardPanel as="main" id="playground-content" class="playground-main" tabindex="-1" sticky-header>
      <template #header>
        <UIDashboardNavbar ref="navbar" class="playground-navbar">
          <p class="playground-location ui-control-text" data-ui-control-size="sm">
            문서
            <template v-if="category">
              <span aria-hidden="true">/</span>
              {{ category }}
            </template>
          </p>
          <template #trailing>
            <UIHostProvider portal-target="#teleports">
              <DocsAppearanceControl v-model="appearance" />
            </UIHostProvider>
          </template>
        </UIDashboardNavbar>
      </template>
      <div class="playground-document">
        <header v-if="title" class="playground-document__header">
          <h1>{{ title }}</h1>
          <p v-if="description" class="playground-intro">{{ description }}</p>
          <nav v-if="related.length" class="playground-related" aria-label="관련 컴포넌트">
            <span>관련 컴포넌트</span>
            <UIAnchor v-for="entry in related" :key="entry.path" :to="entry.path">{{ entry.title }}</UIAnchor>
          </nav>
        </header>
        <PlaygroundOutline :content="documentContent" class="playground-document__outline" />
        <article ref="documentContent" class="playground-document__content">
          <PlaygroundComponentExamples :key="route.path" :visual-states="route.path.startsWith('/components/') && Boolean(title) && catalogPage?.visualStates !== false && route.meta.visualStates !== false">
            <UIHostProvider portal-target="#teleports">
              <UITemporalProvider>
                <NuxtPage />
              </UITemporalProvider>
            </UIHostProvider>
            <PlaygroundReference v-if="standalone && typeof title === 'string'" :component="title" v-bind="standalone" />
          </PlaygroundComponentExamples>
        </article>
      </div>
    </UIDashboardPanel>
  </UIDashboard>
</template>

<style>
html {
  --playground-section-title-tracking: -0.025em;
  --playground-example-title-size: clamp(var(--ui-font-size-lg), 2vw, 1.375rem);
  --playground-content-padding-inline: clamp(var(--ui-space-xl), 4vw, 3rem);
  --playground-sticky-height: calc(3.5rem + var(--ui-space-sm));
  scroll-padding-block-start: var(--playground-sticky-height);
  scroll-padding-block-end: var(--ui-space-sm);
}

body {
  margin: 0;
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
  font-family: var(--ui-font-sans);
  line-height: var(--ui-line-height-body);
}

.playground-skip {
  position: absolute;
  z-index: 1;
  inset-block-start: var(--ui-space-sm);
  inset-inline-start: var(--ui-space-sm);
  padding: 0.625rem var(--ui-space-md);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
}

.playground-skip:not(:focus) {
  clip-path: inset(50%);
  overflow: hidden;
  white-space: nowrap;
}

.playground-brand {
  display: inline-flex;
  align-items: center;
  max-inline-size: 100%;
  min-block-size: 2rem;
}

.playground-brand__wordmark {
  display: block;
  inline-size: 11rem;
  max-inline-size: 100%;
  block-size: auto;
}

.playground-brand:focus-visible,
.playground-skip:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-focus-ring-offset);
}

.playground-package {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-caption);
}

.playground-sidebar-search__empty {
  margin: 0;
  padding-inline: var(--ui-space-xs);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.playground-sidebar-results {
  position: relative;
  display: grid;
  gap: var(--ui-space-2xl);
  isolation: isolate;
}

.playground-sidebar-search-leave-active {
  position: absolute;
  z-index: -1;
  inset-block-start: var(--playground-sidebar-leave-top, 0);
  inset-inline: 0;
  pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
  .playground-sidebar-search-enter-active,
  .playground-sidebar-search-leave-active {
    transition: opacity var(--ui-motion-fast) var(--ui-ease-out);
  }

  .playground-sidebar-search-enter-from,
  .playground-sidebar-search-leave-to {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .playground-sidebar-search-leave-active {
    visibility: hidden;
  }
}

.playground-sidebar-item--leaf > a {
  padding-inline-start: calc(var(--ui-control-height-small) + 2 * var(--ui-space-xs));
}

.playground-dashboard {
  --ui-dashboard-sidebar-width: clamp(15rem, 23vw, 17rem);
}

.playground-dashboard[data-docs-sidebar="narrow"] {
  --ui-dashboard-sidebar-width: clamp(12rem, 20vw, 14rem);
}

@container ui-dashboard (inline-size <= 42rem) {
  .playground-dashboard[data-variant="flush"] .playground-main {
    --ui-dashboard-panel-sticky-offset: var(--playground-sidebar-height, 3.5rem);
  }
}

.playground-sidebar-link,
.playground-sidebar-link > span {
  min-inline-size: 0;
}

.playground-sidebar-link > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.playground-sidebar-part {
  display: flex;
}

.playground-sidebar-part > span {
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.playground-sidebar-part > span + span {
  flex: 0 0 auto;
  max-inline-size: 100%;
}

.playground-sidebar-part-group > ul {
  display: grid;
  gap: var(--ui-space-2xs);
  margin: 0;
  padding: 0;
  list-style: none;
}

.playground-sidebar-part-label {
  display: block;
  padding: var(--ui-space-xs) var(--ui-control-padding-inline);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
  font-weight: 650;
  word-break: keep-all;
}

.playground-main {
  --ui-dashboard-panel-padding: var(--playground-content-padding-inline);
}

.playground-main > .ui-dashboard-panel__body {
  container: playground-document / inline-size;
}

.playground-navbar {
  --ui-dashboard-bar-padding-inline: var(--ui-space-sm);
}

.playground-main:focus {
  outline: none;
}

.playground-location {
  flex-wrap: wrap;
  gap: var(--ui-space-sm);
  margin: 0;
  color: var(--ui-color-text-muted);
  font-weight: 650;
}

.playground-location span {
  color: var(--ui-color-border-strong);
}

.playground-document {
  display: grid;
  grid-template:
    "header outline" auto
    "content outline" 1fr
    / minmax(0, 1fr) 11rem;
  align-items: start;
  gap: var(--ui-space-3xl) clamp(var(--ui-space-2xl), 4vw, 3rem);
  max-inline-size: 76rem;
  margin-inline: auto;
}

.playground-document__header {
  grid-area: header;
  padding-block-end: 1.75rem;
  border-block-end: 1px solid var(--ui-color-divider);
}

.playground-document__content {
  grid-area: content;
  min-inline-size: 0;
}

.playground-document__outline {
  --playground-outline-top: calc(var(--playground-sticky-height) + var(--ui-dashboard-panel-padding));
  --playground-outline-height: calc(100dvh - var(--playground-outline-top) - var(--ui-dashboard-panel-padding));
  position: sticky;
  grid-area: outline;
  inset-block-start: var(--playground-outline-top);
  box-sizing: border-box;
  max-block-size: var(--playground-outline-height);
  padding-block: 0.375rem;
}

.playground-document h1 {
  margin: 0;
  font-size: clamp(2rem, 5vw, 3.25rem);
  letter-spacing: -0.045em;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.playground-intro {
  max-inline-size: 52ch;
  margin: var(--ui-space-md) 0 0;
  color: var(--ui-color-text-muted);
  word-break: keep-all;
  overflow-wrap: anywhere;
}

.playground-related {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.375rem var(--ui-space-md);
  margin-block-start: var(--ui-space-lg);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  overflow-wrap: anywhere;
}

[data-playground-heading] {
  scroll-margin-block-start: 2rem;
}

/* Leave room for split previews, the outline, and their gutters. */
@container playground-document (inline-size < 65rem) {
  .playground-document {
    --playground-outline-layout: disclosure;

    grid-template:
      "header"
      "outline"
      "content"
      / minmax(0, 1fr);
    gap: var(--ui-space-xl);
  }

  .playground-document__outline {
    position: static;
    max-block-size: none;
  }
}

@media (width <= 42rem) {
  html {
    --playground-sticky-height: calc(7rem + 2 * var(--ui-space-sm));
  }
}
</style>
