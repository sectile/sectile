<script setup lang="ts">
import {
  DashboardNavbar as UIDashboardNavbar,
  DashboardSidebar as UIDashboardSidebar,
  OverflowText,
} from "@connextable/ui";
import { Blocks, BookOpen, Braces, LayoutDashboard, MonitorPlay, Palette, PanelLeftClose, PanelLeftOpen } from "@lucide/vue";
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from "vue";
import { catalogBySlug } from "~/data/catalog";
import { relatedComponents } from "~/data/catalog-navigation";
import { defaultDocsAppearance, docsHeaderButton, docsTheme, type DocsAppearance } from "~/data/docs-appearance";
import { docsSection, docsSections, docsTopicNavigation, docsTopicPages } from "~/data/docs-navigation";
import { apiGroups } from "~/data/public-api";
import "~/styles/docs-appearance.css";
import "~/styles/docs-guide.css";
import { sitePageUrl } from "#shared/utils/site-url";
import { items as publicApiItems } from "#build/docs-public-api.js";

const route = useRoute();
const { app: { baseURL }, public: { siteUrl } } = useRuntimeConfig();
const brandMark = `${baseURL}connextable-ui-icon.svg`;
const brandWordmark = `${baseURL}connextable-ui-wordmark.png`;
const documentContent = useTemplateRef<HTMLElement>("documentContent");
const sidebar = useTemplateRef<InstanceType<typeof UIDashboardSidebar>>("sidebar");
const navbar = useTemplateRef<InstanceType<typeof UIDashboardNavbar>>("navbar");
const sidebarToggleTarget = useTemplateRef<HTMLSpanElement>("sidebarToggleTarget");
const appearance = ref<DocsAppearance>({ ...defaultDocsAppearance });
const theme = computed(() => docsTheme(appearance.value));
const { sidebarCollapsed } = useDocsPreferences(baseURL);
const sidebarToggleLabel = computed(() => sidebarCollapsed.value ? "문서 탐색 펼치기" : "문서 탐색 접기");
const sidebarHeight = ref<number>();
const measuredScrollPadding = ref<number>();
const mounted = ref(false);
const selectedPart = computed(() => mounted.value ? route.hash.slice(1) : "");
const section = computed(() => docsSection(route.path));
const topicPage = computed(() => docsTopicPages.find(topic => topic.path === route.path));
const icons = { start: BookOpen, design: Palette, layouts: LayoutDashboard, showcase: MonitorPlay, components: Blocks, api: Braces };
const navigationLabels = { start: "시작하기 문서", design: "시스템 문서", layouts: "레이아웃 목록", showcase: "쇼케이스 목록", components: "컴포넌트 목록", api: "API 목록" };
const apiItem = computed(() => route.name === "api-name" ? publicApiItems.find(item => item.slug === route.params.name) : undefined);
const catalogPage = computed(() =>
  route.name === "components-name" ? catalogBySlug.get(String(route.params.name)) : undefined,
);
const title = computed(() =>
  apiItem.value?.name ?? catalogPage.value?.guideTitle ?? catalogPage.value?.title ?? topicPage.value?.title ?? route.meta.title,
);
const description = computed(() =>
  catalogPage.value?.description ?? topicPage.value?.description ?? route.meta.description,
);
const guides = useDocsGuides();
const searchGuides = [...guides.entries.values()];
const groups = computed(() => {
  const { id } = section.value;
  if (id === "layouts") return guides.layouts;
  if (id === "components") return guides.components;
  return docsTopicNavigation[id] ?? [];
});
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
      measuredScrollPadding.value = inset + header.getBoundingClientRect().height;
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
    style: measuredScrollPadding.value !== undefined
      ? `--playground-scroll-padding: ${measuredScrollPadding.value}px;`
      : undefined,
  },
}));

onMounted(() => { mounted.value = true; });
</script>

<template>
  <UIAppProvider :host="{ portalTarget: '#teleports' }" :theme="theme" class="playground-theme"
    :toast="{ label: '문서 알림', provider: { closeLabel: '알림 닫기' } }" :confirm="{ acceptLabel: '확인', cancelLabel: '취소' }">
  <NuxtPage v-if="$route.meta.layoutPreview" />
  <template v-else>
  <a class="playground-skip" href="#playground-content">본문으로 건너뛰기</a>
  <UIDashboard v-model:sidebar-collapsed="sidebarCollapsed" collapsible-sidebar :variant="appearance.dashboard"
    class="playground-dashboard" :data-docs-sidebar="appearance.sidebar"
    :style="sidebarHeight === undefined ? undefined : { '--playground-sidebar-height': `${sidebarHeight}px` }">
    <template #sidebar>
      <UIDashboardSidebar id="docs-section-sidebar" ref="sidebar" label="문서 탐색" class="docs-section-sidebar"
        :toggle-target="sidebarToggleTarget" :toggle-button-style="docsHeaderButton">
        <template #header>
          <UIAnchor class="playground-brand" to="/">
            <img class="playground-brand__wordmark" :src="brandWordmark" alt="Connextable UI" width="960" height="102" />
          </UIAnchor>
        </template>
        <template #collapsed-header>
          <UIAnchor class="playground-brand playground-brand--compact" to="/">
            <img :src="brandMark" alt="Connextable UI" width="24" height="24" />
          </UIAnchor>
        </template>
        <UIDashboardNavGroup>
          <UIDashboardNavItem v-for="item in docsSections" :key="item.id" :to="item.path" :label="item.title"
            :icon="icons[item.id]"
            :current="section.id === item.id ? (route.path === item.path ? 'page' : 'location') : undefined" />
        </UIDashboardNavGroup>
      </UIDashboardSidebar>
    </template>
    <UIDashboardPanel as="main" class="playground-main" sticky-header>
      <template #header>
        <UIDashboardNavbar ref="navbar" class="playground-navbar">
          <template #leading>
            <span ref="sidebarToggleTarget" class="playground-sidebar-toggle">
              <UIButton v-if="!sidebarToggleTarget" v-bind="docsHeaderButton" layout="neutral-icon"
                :icon="sidebarCollapsed ? PanelLeftOpen : PanelLeftClose" :label="sidebarToggleLabel" :title="sidebarToggleLabel"
                :aria-expanded="!sidebarCollapsed" aria-controls="docs-section-sidebar" />
            </span>
          </template>
          <nav aria-label="현재 위치" class="playground-location ui-control-text" data-ui-control-size="sm">
            <UIAnchor v-if="route.path !== section.path" :to="section.path">{{ section.title }}</UIAnchor>
            <span v-else>{{ section.title }}</span>
            <template v-if="category && category !== section.title">
              <span aria-hidden="true">/</span>
              {{ category }}
            </template>
          </nav>
          <template #trailing>
            <DocsSearch :guides="searchGuides" />
            <DocsAppearanceControl v-model="appearance" />
            <DocsProjectLinks />
          </template>
        </UIDashboardNavbar>
      </template>
      <template v-if="groups.length || section.id === 'api'" #sidebar>
        <UIDashboardSidebar :key="section.id" :label="navigationLabels[section.id]"
          class="docs-panel-navigation" fade>
          <UIDashboardNavGroup v-if="section.id === 'api'" label="API 분류">
            <UIDashboardNavItem v-for="group in apiGroups" :key="group.id" :label="group.title"
              :to="{ path: '/api', hash: `#${group.id}` }" :current="(apiItem?.kind ?? selectedPart) === group.id ? 'location' : undefined" />
          </UIDashboardNavGroup>
          <UIDashboardNavGroup v-for="group in groups" :key="group.title" :label="group.title">
            <UIDashboardNavItem v-for="item in group.items" :key="item.path">
              <UIAnchor class="playground-sidebar-link" :to="item.path"
                :current="route.path === item.path ? 'page' : undefined">
                <OverflowText :text="item.title" trigger="parent" />
              </UIAnchor>
            </UIDashboardNavItem>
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
          <NuxtPage v-slot="{ Component, route: pageRoute }">
            <PlaygroundComponentExamples :key="pageRoute.path">
              <component :is="Component" />
            </PlaygroundComponentExamples>
          </NuxtPage>
        </article>
      </div>
    </UIDashboardPanel>
  </UIDashboard>
  </template>
  </UIAppProvider>
</template>

<style>
html,
.playground-dashboard {
  --playground-navbar-size: max(3.5rem, calc(var(--ui-control-height-small) + 2 * var(--ui-space-sm)));
  --playground-header-size: calc(var(--playground-navbar-size) + var(--ui-frame-border-width));
  --playground-section-bar-size: calc(var(--ui-control-height) + 2 * var(--ui-space-md) + var(--ui-frame-border-width));
}

html {
  --playground-section-title-size: clamp(1.375rem, 1.15rem + 0.8vw, 1.625rem);
  --playground-section-title-weight: 750;
  --playground-section-title-tracking: -0.025em;
  --playground-example-title-size: var(--ui-font-size-lg);
  --playground-content-padding-inline: clamp(var(--ui-space-xl), 4vw, 3rem);
  --playground-scroll-padding: var(--playground-header-size);
  scroll-padding-block-start: var(--playground-scroll-padding);
  scroll-padding-block-end: var(--ui-space-sm);
}

body {
  margin: 0;
}

.playground-theme {
  min-block-size: 100dvh;
  background: var(--playground-shell-surface);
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
  min-block-size: var(--ui-control-height);
}

.playground-brand__wordmark {
  display: block;
  inline-size: 11rem;
  max-inline-size: 100%;
  block-size: auto;
}

.playground-brand--compact {
  justify-content: center;
  inline-size: var(--ui-control-height);
}

.playground-brand:focus-visible,
.playground-skip:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-focus-ring-offset);
}

.playground-dashboard {
  --ui-dashboard-background: var(--playground-shell-surface);
  --ui-dashboard-sidebar-width: 14rem;
  --ui-dashboard-panel-sidebar-width: clamp(14rem, 19vw, 16rem);
}

.playground-dashboard[data-variant="flush"] {
  --ui-dashboard-background: var(--playground-navigation-surface);
}

.playground-dashboard[data-docs-sidebar="narrow"] {
  --ui-dashboard-sidebar-width: 12rem;
  --ui-dashboard-panel-sidebar-width: 12rem;
}

@container ui-dashboard (inline-size <= 42rem) {
  .playground-dashboard[data-variant="flush"] .playground-main {
    --ui-dashboard-panel-sticky-offset: var(--playground-sidebar-height, var(--playground-section-bar-size));
  }
}

.playground-sidebar-link {
  min-inline-size: 0;
}

.playground-main {
  --playground-sticky-height: calc(var(--ui-dashboard-panel-sticky-offset, var(--ui-dashboard-frame-offset, 0px)) + var(--playground-header-size));
  --ui-dashboard-panel-background: var(--playground-document-surface);
  --ui-dashboard-panel-padding: var(--playground-content-padding-inline);

  min-block-size: 100%;
}

.playground-main > .ui-dashboard-panel__header[data-sticky] {
  border-block-end-width: var(--ui-frame-border-width);
  border-block-end-color: color-mix(in srgb, var(--ui-color-divider) 65%, transparent);
}

.playground-main > .ui-dashboard-panel__body {
  --ui-dashboard-background: initial;
  --ui-dashboard-panel-background: initial;

  container: playground-document / inline-size;
}

.docs-section-sidebar,
.docs-panel-navigation {
  --ui-dashboard-sidebar-divider: transparent;
}

.ui-dashboard__sidebar > .docs-section-sidebar .ui-dashboard-sidebar__collapse {
  display: none;
}

.playground-sidebar-toggle {
  display: inline-grid;
  place-items: center;
  min-inline-size: var(--ui-control-height-small);
}

.docs-section-sidebar {
  --ui-dashboard-sidebar-background: var(--playground-shell-surface);
}

.playground-dashboard[data-variant="flush"] .docs-section-sidebar {
  --ui-dashboard-sidebar-divider: color-mix(in srgb, var(--ui-color-divider) 72%, transparent);
}

.docs-section-sidebar .ui-dashboard-nav-item__action {
  .ui-dashboard-nav-item__media {
    color: var(--ui-color-text-muted);
    transition: color var(--ui-motion-fast) var(--ui-ease-out);
  }

  &:is([data-ui-button-active], :focus-visible, :active) .ui-dashboard-nav-item__media {
    color: inherit;
  }

  @media (hover: hover) {
    &:hover .ui-dashboard-nav-item__media { color: inherit; }
  }
}

.playground-main > .ui-dashboard-panel__sidebar {
  background: var(--playground-navigation-surface);
}

.docs-panel-navigation {
  --ui-dashboard-sidebar-background: var(--playground-navigation-surface);
}

.playground-main .docs-panel-navigation .ui-dashboard-nav-group__label {
  padding-inline: var(--ui-space-xs);
  color: var(--ui-color-accent);
  font-size: var(--ui-font-size-body-sm);
  font-weight: 750;
  white-space: normal;
}

@container ui-dashboard-panel (inline-size > 42rem) {
  .playground-main.ui-dashboard-panel:has(> .ui-dashboard-panel__sidebar) {
    > .ui-dashboard-panel__header[data-sticky] { grid-column: 2; }

    > .ui-dashboard-panel__sidebar { grid-row: 1 / 4; }
  }

  .playground-main > .ui-dashboard-panel__sidebar > .docs-panel-navigation {
    position: sticky;
    inset-block-start: var(--ui-dashboard-frame-offset, 0px);
    block-size: var(--ui-dashboard-available-height);
  }
}

.playground-navbar {
  --ui-dashboard-navbar-height: var(--playground-navbar-size);
  --ui-dashboard-bar-padding-inline: var(--ui-space-sm);
}

.playground-navbar > .ui-dashboard-navbar__content {
  flex-basis: 0;
}

.playground-navbar > .ui-dashboard-navbar__trailing {
  justify-content: flex-end;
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

.playground-document__content :where(p > code, p > a > code, li > code) {
  padding: 0.08em 0.3em;
  border-radius: var(--ui-radius-xs);
  background: var(--ui-color-surface-muted);
  font-family: var(--ui-font-mono);
  font-size: 0.875em;
  overflow-wrap: anywhere;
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

.playground-document [data-playground-heading]:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-space-2xs);
}

/* Leave room for split previews, the outline, and their gutters. */
@container playground-document (inline-size < 65rem) {
  .playground-document {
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

@container ui-dashboard (inline-size <= 42rem) {
  .playground-navbar > .ui-dashboard-navbar__leading {
    display: none;
  }
}

@media (width <= 42rem) {
  html {
    --playground-scroll-padding: calc(var(--playground-section-bar-size) + var(--playground-header-size));
  }
}
</style>
