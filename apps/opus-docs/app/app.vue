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
  UITemporalProvider,
} from "@connextable/ui";
import { Blocks, BookOpen, Braces, LayoutDashboard, Palette } from "@lucide/vue";
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from "vue";
import { catalogBySlug } from "~/data/catalog";
import { relatedComponents } from "~/data/catalog-navigation";
import { defaultDocsAppearance, type DocsAppearance } from "~/data/docs-appearance";
import { docsSection, docsSections } from "~/data/docs-navigation";
import { apiGroups } from "~/data/public-api";
import { standaloneReference } from "~/data/standalone-references";
import "~/styles/docs-appearance.css";
import { sitePageUrl } from "#shared/utils/site-url";
import { items as publicApiItems } from "virtual:public-api";

const route = useRoute();
const { app: { baseURL }, public: { siteUrl } } = useRuntimeConfig();
const brandMark = `${baseURL}connextable-ui-icon.svg`;
const brandWordmark = `${baseURL}connextable-ui-wordmark.png`;
const documentContent = useTemplateRef<HTMLElement>("documentContent");
const sidebar = useTemplateRef<InstanceType<typeof UIDashboardSidebar>>("sidebar");
const navbar = useTemplateRef<InstanceType<typeof UIDashboardNavbar>>("navbar");
const appearance = ref<DocsAppearance>({ ...defaultDocsAppearance });
const sidebarCollapsed = ref(true);
const sidebarHeight = ref<number>();
const measuredStickyHeight = ref<number>();
const expandedItems = ref<Record<string, boolean>>({});
const mounted = ref(false);
const selectedPart = computed(() => mounted.value ? route.hash.slice(1) : "");
const section = computed(() => docsSection(route.path));
const icons = { start: BookOpen, design: Palette, layouts: LayoutDashboard, components: Blocks, api: Braces };
const apiItem = computed(() => route.name === "api-name" ? publicApiItems.find(item => item.slug === route.params.name) : undefined);
const catalogPage = computed(() =>
  route.name === "components-name" ? catalogBySlug.get(String(route.params.name)) : undefined,
);
const title = computed(() =>
  apiItem.value?.name ?? catalogPage.value?.title ?? route.meta.title,
);
const description = computed(() =>
  catalogPage.value?.description ?? route.meta.description,
);
const standalone = computed(() => route.path.startsWith("/components/") && !catalogPage.value
  ? standaloneReference(route.path.split("/").filter(Boolean).at(-1) ?? "", route.meta.componentParts ?? [])
  : undefined);
const guides = useDocsGuides();
const searchGuides = [...guides.entries.values(), ...docsSections.filter(({ id }) => id === "layouts" || id === "components" || id === "api")];
const groups = computed(() => section.value.id === "layouts" ? guides.layouts : section.value.id === "components" ? guides.components : []);
const category = computed(() => groups.value.find(group => group.items.some(item => item.path === route.path))?.title
  ?? apiGroups.find(group => group.id === apiItem.value?.kind)?.title);
const related = computed(() => {
  if (!route.path.startsWith("/components/")) return [];
  const slug = route.path.split("/").filter(Boolean).at(-1)!;
  return (relatedComponents[slug] ?? []).map(target => {
    const entry = guides.entries.get(target);
    if (!entry) throw new Error(`Missing related component ${slug} / ${target}`);
    return entry;
  });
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
  <a class="playground-skip" href="#playground-content">본문으로 건너뛰기</a>
  <UIDashboard v-model:sidebar-collapsed="sidebarCollapsed" collapsible-sidebar :variant="appearance.dashboard"
    class="playground-dashboard" :data-docs-sidebar="appearance.sidebar"
    :style="sidebarHeight === undefined ? undefined : { '--playground-sidebar-height': `${sidebarHeight}px` }">
    <template #sidebar>
      <UIDashboardSidebar ref="sidebar" label="문서 탐색">
        <template #header>
          <UIAnchor class="playground-brand" to="/">
            <img class="playground-brand__wordmark" :src="brandWordmark" alt="Connextable UI" width="960" height="102" />
          </UIAnchor>
        </template>
        <UIDashboardNavGroup label="문서 영역" class="docs-section-navigation">
          <UIDashboardNavItem v-for="item in docsSections" :key="item.id" :to="item.path" :label="item.title"
            :icon="icons[item.id]" :description="item.description"
            :current="section.id === item.id ? (route.path === item.path ? 'page' : 'location') : undefined" />
        </UIDashboardNavGroup>
      </UIDashboardSidebar>
    </template>
    <UIDashboardPanel as="main" class="playground-main" sticky-header>
      <template #header>
        <UIDashboardNavbar ref="navbar" class="playground-navbar">
          <nav aria-label="현재 위치" class="playground-location ui-control-text" data-ui-control-size="sm">
            <UIAnchor v-if="route.path !== section.path" :to="section.path">{{ section.title }}</UIAnchor>
            <span v-else>{{ section.title }}</span>
            <template v-if="category && category !== section.title">
              <span aria-hidden="true">/</span>
              {{ category }}
            </template>
          </nav>
          <template #trailing>
            <UIHostProvider portal-target="#teleports">
              <DocsSearch :guides="searchGuides" />
              <DocsAppearanceControl v-model="appearance" />
            </UIHostProvider>
          </template>
        </UIDashboardNavbar>
      </template>
      <template v-if="groups.length || section.id === 'api'" #sidebar>
        <UIDashboardSidebar :key="section.id" :label="section.id === 'api' ? 'API 목록' : section.id === 'layouts' ? '레이아웃 목록' : '컴포넌트 목록'"
          class="docs-panel-navigation">
          <UIDashboardNavGroup v-if="section.id === 'api'" label="API 분류">
            <UIDashboardNavItem v-for="group in apiGroups" :key="group.id" :label="group.title"
              :to="{ path: '/api', hash: `#${group.id}` }" :current="(apiItem?.kind ?? selectedPart) === group.id ? 'location' : undefined" />
          </UIDashboardNavGroup>
          <UIDashboardNavGroup v-for="group in groups" :key="group.title" :label="group.title">
            <DocsCatalogNavItem
              v-for="item in group.items"
              :key="item.path"
              :path="item.path"
              :title="item.title"
              :part-groups="item.partGroups"
              :active-part="route.path === item.path ? selectedPart : undefined"
              :expanded="expandedItems[item.path] ?? (route.path === item.path && item.parts.includes(selectedPart))"
              @update:expanded="expandedItems[item.path] = $event"
            />
          </UIDashboardNavGroup>
        </UIDashboardSidebar>
      </template>
      <div id="playground-content" class="playground-document" tabindex="-1">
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
  position: fixed;
  z-index: 4;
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

.playground-sidebar-item--leaf > a {
  padding-inline-start: calc(var(--ui-control-height-small) + 2 * var(--ui-space-xs));
}

.playground-sidebar-item .ui-expandable-content {
  --ui-motion-standard: 0ms;
}

.playground-sidebar-item .ui-dashboard-nav-item__toggle {
  --ui-motion-fast: 0ms;
}

.playground-dashboard {
  --ui-dashboard-sidebar-width: 14rem;
  --ui-dashboard-panel-sidebar-width: clamp(14rem, 19vw, 16rem);
}

.playground-dashboard[data-docs-sidebar="narrow"] {
  --ui-dashboard-sidebar-width: 12rem;
  --ui-dashboard-panel-sidebar-width: 12rem;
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

@container ui-dashboard-panel (inline-size > 42rem) {
  .playground-main > .ui-dashboard-panel__sidebar > .docs-panel-navigation {
    position: sticky;
    inset-block-start: var(--playground-sticky-height);
    block-size: calc(100dvh - var(--playground-sticky-height) - var(--ui-space-sm));
  }
}

.playground-navbar {
  --ui-dashboard-bar-padding-inline: var(--ui-space-sm);
}

.playground-document:focus {
  outline: none;
}

.playground-location {
  flex-wrap: wrap;
  gap: var(--ui-space-sm);
  margin: 0;
  color: var(--ui-color-text-muted);
  font-weight: 650;
}

.playground-location a {
  color: inherit;
}

.playground-location span[aria-hidden] {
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

.docs-index__items {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: var(--ui-space-xs) var(--ui-space-lg);
  margin: 0;
  padding: 0;
  list-style: none;
}

.docs-index__items li {
  min-inline-size: 0;
  padding-block: var(--ui-space-xs);
  border-block-start: 1px solid var(--ui-color-divider);
  overflow-wrap: anywhere;
}

.docs-index__items p {
  margin: var(--ui-space-2xs) 0 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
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
