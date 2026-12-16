<script setup lang="ts">
import {
  DashboardNavbar as UIDashboardNavbar,
  DashboardSidebar as UIDashboardSidebar,
  koMessages,
  OverflowText,
} from '@sectile/opus'
import { Blocks, BookOpen, Braces, LayoutDashboard, MonitorPlay, Palette, PanelLeftClose, PanelLeftOpen } from '@lucide/vue'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { catalogBySlug } from '~/data/catalog'
import { relatedComponents } from '~/data/catalog-navigation'
import { docsHeaderButton, docsTheme } from '~/data/docs-appearance'
import { docsSection, docsSections, docsTopicNavigation, docsTopicPages } from '~/data/docs-navigation'
import { apiGroups } from '~/data/public-api'
import '@fontsource-variable/fira-code'
import '~/styles/docs-appearance.css'
import '~/styles/docs-guide.css'
import documentLayout from '~/styles/docs-document-layout.css?raw'
import { sitePageUrl } from '#shared/utils/site-url'
import { items as publicApiItems } from '#build/docs-public-api.js'

const route = useRoute()
const { app: { baseURL }, public: { siteUrl } } = useRuntimeConfig()
const brandMark = `${baseURL}logo.svg`
const documentContent = useTemplateRef<HTMLElement>('documentContent')
const sidebar = useTemplateRef<InstanceType<typeof UIDashboardSidebar>>('sidebar')
const navbar = useTemplateRef<InstanceType<typeof UIDashboardNavbar>>('navbar')
const sidebarToggleTarget = useTemplateRef<HTMLSpanElement>('sidebarToggleTarget')
const { sidebarCollapsed, appearance, documentTheme } = useInternalPreferences(baseURL)
const theme = computed(() => docsTheme(appearance.value))
const sidebarToggleLabel = computed(() => sidebarCollapsed.value ? '문서 탐색 펼치기' : '문서 탐색 접기')
const sidebarHeight = ref<number>()
const measuredScrollPadding = ref<number>()
const mounted = ref(false)
const selectedPart = computed(() => mounted.value ? route.hash.slice(1) : '')
const section = computed(() => docsSection(route.path))
const topicPage = computed(() => docsTopicPages.find(topic => topic.path === route.path))
const icons = { start: BookOpen, design: Palette, layouts: LayoutDashboard, showcase: MonitorPlay, components: Blocks, api: Braces }
const navigationLabels = { start: '시작하기 문서', design: '시스템 문서', layouts: '레이아웃 목록', showcase: '쇼케이스 목록', components: '컴포넌트 목록', api: 'API 목록' }
const apiItem = computed(() => route.name === 'api-name' ? publicApiItems.find(item => item.slug === route.params.name) : undefined)
const catalogPage = computed(() =>
  route.name === 'components-name' ? catalogBySlug.get(String(route.params.name)) : undefined,
)
const title = computed(() =>
  apiItem.value?.name ?? catalogPage.value?.guideTitle ?? catalogPage.value?.title ?? topicPage.value?.title ?? route.meta.title,
)
const description = computed(() =>
  catalogPage.value?.description ?? topicPage.value?.description ?? route.meta.description,
)
const guides = useInternalGuides()
const searchGuides = [...guides.entries.values()]
const groups = computed(() => {
  const { id } = section.value
  if (id === 'layouts') return guides.layouts
  if (id === 'components') return guides.components
  return docsTopicNavigation[id] ?? []
})
const category = computed(() => groups.value.find(group => group.items.some(item => item.path === route.path))?.title
  ?? apiGroups.find(group => group.id === apiItem.value?.kind)?.title)
const related = computed(() => {
  if (!route.path.startsWith('/components/')) return []
  const slug = route.path.split('/').filter(Boolean).at(-1)!
  return (relatedComponents[slug] ?? []).map(target => {
    const entry = guides.entries.get(target)
    if (!entry) throw new Error(`Missing related component ${slug} / ${target}`)
    return entry
  })
})

watch([sidebar, navbar, () => appearance.value.dashboard], ([sidebarComponent, navbarComponent], _, onCleanup) => {
  const sidebarElement = sidebarComponent?.$el
  const header = navbarComponent?.$el?.parentElement
  if (!(sidebarElement instanceof HTMLElement) || !(header instanceof HTMLElement)) return

  let frame = 0
  const measure = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(async () => {
      sidebarHeight.value = sidebarElement.getBoundingClientRect().height
      await nextTick()
      const inset = Number.parseFloat(getComputedStyle(header).insetBlockStart) || 0
      measuredScrollPadding.value = inset + header.getBoundingClientRect().height
    })
  }
  const observer = new ResizeObserver(measure)
  observer.observe(header)
  observer.observe(sidebarElement)
  measure()
  onCleanup(() => {
    observer.disconnect()
    cancelAnimationFrame(frame)
  })
}, { flush: 'post' })

const canonical = computed(() => title.value ? sitePageUrl(siteUrl, route.path) : undefined)
useSeoMeta({
  description: () => typeof description.value === 'string' ? description.value : undefined,
  ogSiteName: 'Sectile Opus',
  ogDescription: () => typeof description.value === 'string' ? description.value : undefined,
  ogTitle: () => title.value ? `${title.value} | Sectile Opus` : 'Sectile Opus',
  ogUrl: () => canonical.value,
})
useHead(() => ({
  title: title.value ? `${title.value} | Sectile Opus` : 'Sectile Opus',
  style: [{ id: 'docs-document-layout', textContent: documentLayout }],
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: brandMark },
    { rel: 'icon', href: `${baseURL}favicon.ico`, sizes: 'any' },
    { rel: 'icon', type: 'image/png', href: `${baseURL}favicon-32x32.png`, sizes: '32x32' },
    { rel: 'icon', type: 'image/png', href: `${baseURL}favicon-16x16.png`, sizes: '16x16' },
    { rel: 'apple-touch-icon', href: `${baseURL}apple-touch-icon.png`, sizes: '180x180' },
    ...(canonical.value ? [{ rel: 'canonical' as const, href: canonical.value }] : []),
  ],
  htmlAttrs: {
    lang: 'ko',
    'data-internal-theme': documentTheme.value,
    style: measuredScrollPadding.value !== undefined
      ? `--internal-scroll-padding: ${measuredScrollPadding.value}px;`
      : undefined,
  },
}))

onMounted(() => { mounted.value = true })
</script>

<template>
  <UIAppProvider :host="{ portalTarget: '#teleports' }" :theme="theme" class="internal-theme" locale="ko-KR-u-hc-h23" :messages="koMessages"
    :temporal="{ formatting: { timeZone: 'Asia/Seoul' } }" :toast="{ label: '문서 알림', provider: { closeLabel: '알림 닫기' } }" :confirm="{ acceptLabel: '확인', cancelLabel: '취소' }">
  <NuxtPage v-if="$route.meta.layoutPreview" />
  <template v-else>
  <a class="internal-skip" href="#internal-content">본문으로 건너뛰기</a>
  <UIDashboard v-model:sidebar-collapsed="sidebarCollapsed" collapsible-sidebar :variant="appearance.dashboard"
    class="internal-dashboard"
    :style="sidebarHeight === undefined ? undefined : { '--internal-sidebar-height': `${sidebarHeight}px` }">
    <template #sidebar>
      <UIDashboardSidebar id="internal-section-sidebar" ref="sidebar" label="문서 탐색" class="internal-section-sidebar"
        :toggle-target="sidebarToggleTarget" :toggle-button-style="docsHeaderButton">
        <template #header>
          <UIAnchor class="internal-brand" to="/">
            <img :src="brandMark" alt="" width="24" height="24" />
            <span class="internal-brand__wordmark">Sectile Opus</span>
          </UIAnchor>
        </template>
        <template #collapsed-header>
          <UIAnchor class="internal-brand internal-brand--compact" to="/">
            <img :src="brandMark" alt="Sectile Opus" width="24" height="24" />
          </UIAnchor>
        </template>
        <UIDashboardNavGroup>
          <UIDashboardNavItem v-for="item in docsSections" :key="item.id" :to="item.path" :label="item.title"
            :icon="icons[item.id]"
            :current="section.id === item.id ? (route.path === item.path ? 'page' : 'location') : undefined" />
        </UIDashboardNavGroup>
      </UIDashboardSidebar>
    </template>
    <UIDashboardPanel as="main" class="internal-main" sticky-header>
      <template #header>
        <UIDashboardNavbar ref="navbar" class="internal-navbar">
          <template #leading>
            <span ref="sidebarToggleTarget" class="internal-sidebar-toggle">
              <UIButton v-if="!sidebarToggleTarget" v-bind="docsHeaderButton" layout="neutral-icon"
                :icon="sidebarCollapsed ? PanelLeftOpen : PanelLeftClose" :label="sidebarToggleLabel" :title="sidebarToggleLabel"
                :aria-expanded="!sidebarCollapsed" aria-controls="internal-section-sidebar" />
            </span>
          </template>
          <nav aria-label="현재 위치" class="internal-location opus-control-text" data-opus-control-size="sm">
            <UIAnchor v-if="route.path !== section.path" :to="section.path">{{ section.title }}</UIAnchor>
            <span v-else>{{ section.title }}</span>
            <template v-if="category && category !== section.title">
              <span aria-hidden="true">/</span>
              {{ category }}
            </template>
          </nav>
          <template #trailing>
            <InternalSearch :guides="searchGuides" />
            <InternalAppearanceControl v-model="appearance" />
            <InternalProjectLinks />
          </template>
        </UIDashboardNavbar>
      </template>
      <template v-if="groups.length || section.id === 'api'" #sidebar>
        <UIDashboardSidebar :key="section.id" :label="navigationLabels[section.id]"
          class="internal-panel-navigation" fade>
          <UIDashboardNavGroup v-if="section.id === 'api'" label="API 분류">
            <UIDashboardNavItem v-for="group in apiGroups" :key="group.id" :label="group.title"
              :to="{ path: '/api', hash: `#${group.id}` }" :current="(apiItem?.kind ?? selectedPart) === group.id ? 'location' : undefined" />
          </UIDashboardNavGroup>
          <UIDashboardNavGroup v-for="group in groups" :key="group.title" :label="group.title">
            <UIDashboardNavItem v-for="item in group.items" :key="item.path">
              <UIAnchor class="internal-sidebar-link" :to="item.path"
                :current="route.path === item.path ? 'page' : undefined">
                <OverflowText :text="item.title" trigger="parent" />
              </UIAnchor>
            </UIDashboardNavItem>
          </UIDashboardNavGroup>
        </UIDashboardSidebar>
      </template>
      <div class="internal-document-region">
        <div id="internal-content" class="internal-document" tabindex="-1">
          <header v-if="title" class="internal-document__header">
            <h1>{{ title }}</h1>
            <p v-if="description" class="internal-intro">{{ description }}</p>
            <nav v-if="related.length" class="internal-related" aria-label="관련 컴포넌트">
              <span>관련 컴포넌트</span>
              <UIAnchor v-for="entry in related" :key="entry.path" :to="entry.path">{{ entry.title }}</UIAnchor>
            </nav>
          </header>
          <InternalOutline :content="documentContent" class="internal-document__outline" />
          <article ref="documentContent" class="internal-document__content">
            <NuxtPage v-slot="{ Component, route: pageRoute }">
              <InternalComponentExamples :key="pageRoute.path">
                <component :is="Component" />
              </InternalComponentExamples>
            </NuxtPage>
          </article>
        </div>
      </div>
    </UIDashboardPanel>
  </UIDashboard>
  </template>
  </UIAppProvider>
</template>

<style>
html,
.internal-dashboard {
  --internal-navbar-size: max(3.5rem, calc(var(--opus-control-height-sm) + 2 * var(--opus-space-sm)));
  --internal-header-size: calc(var(--internal-navbar-size) + var(--opus-frame-border-width));
  --internal-section-bar-size: calc(var(--opus-control-height-md) + 2 * var(--opus-space-md) + var(--opus-frame-border-width));
}

/* The bar's side padding equals the space above and below its buttons, so all four sides match. */
.internal-navbar {
  --opus-dashboard-bar-padding-inline: calc((var(--internal-navbar-size) - var(--opus-control-height-sm)) / 2);
}

html {
  --internal-section-title-size: clamp(1.375rem, 1.15rem + 0.8vw, 1.625rem);
  --internal-section-title-weight: 750;
  --internal-section-title-tracking: -0.025em;
  --internal-example-title-size: var(--opus-font-size-lg);
  --internal-scroll-padding: var(--internal-header-size);
  scroll-padding-block-start: var(--internal-scroll-padding);
  scroll-padding-block-end: var(--opus-space-sm);
}

body {
  margin: 0;
}

.internal-theme {
  min-block-size: 100dvh;
  background: var(--internal-shell-surface);
  color: var(--opus-color-text);
  font-family: var(--opus-font-sans);
  line-height: var(--opus-line-height-body);
  /* Korean breaks between words, not inside them; a word too long for its box still wraps. */
  word-break: keep-all;
  overflow-wrap: break-word;
}

.internal-skip {
  position: fixed;
  z-index: 4;
  inset-block-start: var(--opus-space-sm);
  inset-inline-start: var(--opus-space-sm);
  padding: 0.625rem var(--opus-space-md);
  background: var(--opus-color-surface);
  color: var(--opus-color-text);
}

.internal-skip:not(:focus) {
  clip-path: inset(50%);
  overflow: hidden;
  white-space: nowrap;
}

.internal-brand {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-sm);
  max-inline-size: 100%;
  min-block-size: var(--opus-control-height-md);
  color: var(--opus-color-text);
  text-decoration: none;
}

.internal-brand__wordmark {
  overflow: hidden;
  font-size: 1.125rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Both logos sit at the rail's icon column, so the mark stays put while the sidebar folds. */
.internal-brand:not(.internal-brand--compact) {
  padding-inline-start: var(--opus-space-md);
}

.internal-brand--compact {
  justify-content: center;
  justify-self: start;
  inline-size: var(--opus-control-height-md);
}

.internal-skip:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}

@container opus-dashboard (inline-size <= 42rem) {
  .internal-dashboard[data-variant="flush"] .internal-main {
    --opus-dashboard-panel-sticky-offset: var(--internal-sidebar-height, var(--internal-section-bar-size));
  }
}

.internal-sidebar-link {
  min-inline-size: 0;
}

/* A visitor who saved a collapsed sidebar receives expanded markup; until the saved state is applied, keep the
   collapsed column width and hide the sidebar body so the page does not jump when it hydrates. */
@container opus-dashboard (inline-size > 42rem) {
  html[data-docs-sidebar-pending] .internal-dashboard .opus-dashboard__layout--with-sidebar {
    grid-template-columns: var(--opus-dashboard-sidebar-rail-width) minmax(0, 1fr);
  }
}

html[data-docs-sidebar-pending] .internal-section-sidebar > * {
  visibility: hidden;
}

/* A visitor who saved another appearance sees nothing until it is applied, instead of the default one for a moment. */
html[data-docs-appearance-pending] body {
  visibility: hidden;
}

.internal-main {
  --internal-sticky-height: calc(var(--opus-dashboard-panel-sticky-offset, var(--opus-dashboard-frame-offset, 0px)) + var(--internal-header-size));

  min-block-size: 100%;
}

.opus-dashboard__sidebar > .internal-section-sidebar .opus-dashboard-sidebar__collapse {
  display: none;
}

.internal-sidebar-toggle {
  display: inline-grid;
  place-items: center;
  min-inline-size: var(--opus-control-height-sm);
}

@container opus-dashboard-panel (inline-size > 42rem) {
  .internal-main.opus-dashboard-panel[data-sidebar] {
    > .opus-dashboard-panel__header[data-sticky] { grid-column: 2; }

    > .opus-dashboard-panel__sidebar { grid-row: 1 / 4; }
  }

  .internal-main > .opus-dashboard-panel__sidebar > .internal-panel-navigation {
    position: sticky;
    inset-block-start: var(--opus-dashboard-frame-offset, 0px);
    block-size: var(--opus-dashboard-available-height);
  }
}

.internal-document:focus {
  outline: none;
}

.internal-location {
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
  margin: 0;
  color: var(--opus-color-text-muted);
  font-weight: 650;
}

.internal-location span[aria-hidden] {
  color: var(--opus-color-border-strong);
}

.internal-document__header {
  padding-block-end: 1.75rem;
  border-block-end: 1px solid var(--opus-color-divider);
}

.internal-document__content :where(p > code, p > a > code, li > code) {
  padding: 0.08em 0.3em;
  border-radius: var(--opus-radius-xs);
  background: var(--opus-color-surface-muted);
  font-family: var(--opus-font-mono);
  font-size: 0.875em;
  overflow-wrap: anywhere;
}

.internal-index__items {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: var(--opus-space-xs) var(--opus-space-lg);
  margin: 0;
  padding: 0;
  list-style: none;
}

.internal-index__items li {
  min-inline-size: 0;
  padding-block: var(--opus-space-xs);
  border-block-start: 1px solid var(--opus-color-divider);
  overflow-wrap: anywhere;
}

.internal-index__items code { font-size: var(--opus-font-size-metadata); }

.internal-index__items p {
  margin: var(--opus-space-2xs) 0 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

.internal-document h1 {
  margin: 0;
  font-size: clamp(2rem, 5vw, 3.25rem);
  letter-spacing: -0.045em;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.internal-intro {
  max-inline-size: 52ch;
  margin: var(--opus-space-md) 0 0;
  color: var(--opus-color-text-muted);
  word-break: keep-all;
  overflow-wrap: anywhere;
}

.internal-related {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.375rem var(--opus-space-md);
  margin-block-start: var(--opus-space-lg);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
  overflow-wrap: anywhere;
}

[data-internal-heading] {
  scroll-margin-block-start: 2rem;
}

.internal-document [data-internal-heading]:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-space-2xs);
}

@container opus-dashboard (inline-size <= 42rem) {
  .internal-navbar > .opus-dashboard-navbar__leading {
    display: none;
  }
}

@media (width <= 42rem) {
  html {
    --internal-scroll-padding: calc(var(--internal-section-bar-size) + var(--internal-header-size));
  }
}
</style>
