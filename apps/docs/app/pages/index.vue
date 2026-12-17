<script setup lang="ts">
import { Blocks, Download, Layers, LayoutDashboard, MonitorPlay, Palette, Workflow } from '@lucide/vue'
import { docsTopics } from '~/data/docs-navigation'
import { integrationGuides } from '~/data/integration-guides'

const OverviewArtwork = defineLazyHydrationComponent('never', () => import('~/components/guide-index/InternalOverviewArtwork.vue'))

const layers = [
  {
    title: '공통 기반',
    scene: 'foundation',
    items: [
      { title: '디자인 토큰 살펴보기', path: docsTopics.design.path, icon: Palette, description: '색상, 여백, 글꼴 같은 공통 스타일을 정합니다.' },
      { title: '앱 Provider 연결하기', path: '/components/app-provider', icon: Layers, description: '테마, 포털, 알림과 확인창을 앱에 연결합니다.' },
    ],
  },
  {
    title: '화면 구성',
    scene: 'components',
    items: [
      { title: '컴포넌트 골라 쓰기', path: '/components', icon: Blocks, description: '입력, 탐색, 대화상자처럼 화면을 이루는 동작을 조합합니다.' },
      { ...docsTopics.componentEvents, icon: Workflow, anchors: ['built-in-events', 'local-events'] },
      { title: '레이아웃 구성하기', path: '/layouts', icon: LayoutDashboard, description: 'Dashboard와 Workspace에 탐색, 작업 영역, 속성 패널을 배치합니다.' },
    ],
  },
  {
    title: '앱 예제',
    scene: 'showcase',
    items: [
      { title: '쇼케이스에서 앱 열어보기', path: '/showcase', icon: MonitorPlay, description: '주문 운영, 편집, 예약 같은 업무 흐름에서 조합 결과를 확인합니다.' },
    ],
  },
] as const

const integrationAnchors: Partial<Record<(typeof integrationGuides)[number]['path'], readonly string[]>> = {
  [docsTopics.nuxt.path]: ['nuxt', 'nuxt-prefix'],
  [docsTopics.vite.path]: ['vite', 'vite-typescript', 'vite-prefix'],
  [docsTopics.vue.path]: ['vue', 'vue-prefix', 'vue-direct-import'],
}

const setupGuides = [
  { ...docsTopics.installation, icon: Download, anchors: ['install', 'typescript'] },
  ...integrationGuides.map(guide => ({ ...guide, anchors: integrationAnchors[guide.path] })),
]
</script>

<template>
  <div class="internal-guide internal-overview">
    <section aria-labelledby="library-structure">
      <h2 id="library-structure" data-internal-heading tabindex="-1">라이브러리 구조 살펴보기</h2>
      <ol class="internal-architecture" role="list">
        <li v-for="layer in layers" :key="layer.scene" class="internal-architecture__layer">
          <strong class="internal-architecture__label">{{ layer.title }}</strong>
          <InternalGuideLinks class="internal-overview__links internal-overview__links--featured" :data-scene="layer.scene" :items="layer.items">
            <template #thumbnail="{ index }">
              <OverviewArtwork v-if="index === 0" :scene="layer.scene" />
            </template>
          </InternalGuideLinks>
        </li>
      </ol>
    </section>

    <section aria-labelledby="setup">
      <h2 id="setup" data-internal-heading tabindex="-1">설치하고 연결하기</h2>
      <InternalGuideLinks class="internal-overview__links" :items="setupGuides" />
      <p id="base-styles" class="internal-overview__anchor">
        <UIAnchor :to="docsTopics.baseStyles.path" underline="hover">브라우저 기본 스타일</UIAnchor>
      </p>
    </section>

    <section aria-labelledby="reference">
      <h2 id="reference" data-internal-heading tabindex="-1">공개 API</h2>
      <p><UIAnchor to="/api" underline="hover">컴포넌트, 함수와 타입 찾아보기</UIAnchor></p>
    </section>
  </div>
</template>

<style scoped>
.internal-overview { container: internal-overview / inline-size; }

.internal-architecture {
  display: grid;
  gap: clamp(2rem, 4cqi, 3rem);
  margin: var(--opus-space-xl) 0 0;
  padding: 0;
  list-style: none;
}

.internal-architecture__layer {
  display: grid;
  gap: var(--opus-space-md);
  min-inline-size: 0;
}

.internal-architecture__label {
  font-size: var(--opus-font-size-lg);
}

.internal-overview .internal-overview__links {
  --overview-card-padding: clamp(1.25rem, 2.7cqi, 2rem);

  grid-template-columns: minmax(0, 1fr);
  gap: clamp(1rem, 2.7cqi, 1.75rem);
  margin-block-start: var(--opus-space-xl);
}

.internal-architecture__layer > .internal-overview__links { margin-block-start: 0; }

.internal-overview__links :deep(.internal-guide-card) { isolation: isolate; }

.internal-overview__links :deep(.internal-guide-card__copy) {
  display: grid;
  align-content: start;
  gap: var(--opus-space-xs);
  min-block-size: 8.5rem;
  padding: var(--overview-card-padding);
}

.internal-overview__links :deep(.internal-guide-card__copy p) {
  margin: 0;
  font-size: var(--opus-font-size-body);
}

.internal-overview__links :deep(.internal-guide-card__title) {
  font-size: clamp(var(--opus-font-size-body), 2.4cqi, var(--opus-font-size-lg));
}

.internal-overview__links :deep(.internal-guide-card__icon) {
  inline-size: 1.25rem;
  block-size: 1.25rem;
}

.internal-overview__links :deep(.internal-guide-card__link:focus-visible::after) {
  outline-offset: calc(-1 * var(--opus-focus-ring-width));
}

.internal-overview__links--featured > :deep(li:first-child) { grid-column: 1 / -1; }

.internal-overview__links--featured {
  --overview-feature-padding: clamp(1.125rem, 2.2cqi, 1.625rem);
  --overview-artwork-height: 7rem;
}

.internal-overview__links--featured[data-scene="showcase"] { --overview-artwork-height: 9rem; }

.internal-overview__links--featured > :deep(li:first-child .internal-guide-card) {
  background: linear-gradient(155deg, var(--opus-color-surface) 40%,
    color-mix(in srgb, var(--opus-color-surface) 93%, var(--opus-color-accent)));
}

.internal-overview__links--featured > :deep(li:first-child .internal-guide-card__copy) {
  min-block-size: 0;
  padding: var(--overview-feature-padding);
  padding-block-end: calc(var(--overview-artwork-height) + var(--opus-space-xs));
}

.internal-overview__links--featured > :deep(li:first-child .internal-guide-card__title) {
  padding-inline-end: calc(1rem + var(--opus-space-md));
  font-size: clamp(1.35rem, 3cqi, 1.875rem);
}

.internal-overview__links--featured > :deep(li:first-child .internal-guide-card__arrow) {
  position: absolute;
  inset-block-start: calc(var(--overview-feature-padding) + 0.4em);
  inset-inline-end: var(--overview-feature-padding);
}

@container internal-overview (inline-size >= 40rem) {
  .internal-overview .internal-overview__links { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

.internal-overview__anchor {
  display: block;
  scroll-margin-block-start: calc(var(--internal-sticky-height) + var(--opus-space-lg));
}
</style>
