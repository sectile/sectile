<script setup lang="ts">
import { Blocks, Download, Layers, LayoutDashboard, MonitorPlay, Palette, SlidersHorizontal, Workflow } from "@lucide/vue";
import { docsTopics } from "~/data/docs-navigation";
import { integrationGuides } from "~/data/integration-guides";

const OverviewArtwork = defineLazyHydrationComponent("never", () => import("~/components/guide-index/DocsOverviewArtwork.vue"));

const layers = [
  {
    title: "공통 기반",
    scene: "foundation",
    items: [
      { title: "디자인 토큰 살펴보기", path: docsTopics.design.path, icon: Palette, description: "색상, 여백, 글꼴 같은 공통 스타일을 정합니다." },
      { title: "앱 Provider 연결하기", path: "/components/app-provider", icon: Layers, description: "테마, 포털, 알림과 확인창을 앱에 연결합니다." },
      { title: "화면 환경설정 저장하기", path: docsTopics.preferences.path, icon: SlidersHorizontal, description: "패널 열림 같은 선택을 화면별로 저장합니다.", anchors: ["preferences", "preference-scopes"] },
    ],
  },
  {
    title: "화면 구성",
    scene: "components",
    items: [
      { title: "컴포넌트 골라 쓰기", path: "/components", icon: Blocks, description: "입력, 탐색, 대화상자처럼 화면을 이루는 동작을 조합합니다." },
      { ...docsTopics.componentEvents, icon: Workflow, anchors: ["built-in-events", "local-events"] },
      { title: "레이아웃 구성하기", path: "/layouts", icon: LayoutDashboard, description: "Dashboard와 Workspace에 탐색, 작업 영역, 속성 패널을 배치합니다." },
    ],
  },
  {
    title: "앱 예제",
    scene: "showcase",
    items: [
      { title: "쇼케이스에서 앱 열어보기", path: "/showcase", icon: MonitorPlay, description: "주문 운영, 편집, 예약 같은 업무 흐름에서 조합 결과를 확인합니다." },
    ],
  },
] as const;

const integrationAnchors: Partial<Record<(typeof integrationGuides)[number]["path"], readonly string[]>> = {
  [docsTopics.nuxt.path]: ["nuxt", "nuxt-prefix"],
  [docsTopics.vite.path]: ["vite", "vite-typescript", "vite-prefix"],
  [docsTopics.vue.path]: ["vue", "vue-prefix", "vue-direct-import"],
};

const setupGuides = [
  { ...docsTopics.installation, icon: Download, anchors: ["install", "typescript"] },
  ...integrationGuides.map(guide => ({ ...guide, anchors: integrationAnchors[guide.path] })),
];
</script>

<template>
  <div class="docs-guide docs-overview">
    <section aria-labelledby="library-structure">
      <h2 id="library-structure" data-playground-heading tabindex="-1">라이브러리 구조 살펴보기</h2>
      <ol class="docs-architecture" role="list">
        <li v-for="layer in layers" :key="layer.scene" class="docs-architecture__layer">
          <strong class="docs-architecture__label">{{ layer.title }}</strong>
          <DocsGuideLinks class="docs-overview__links docs-overview__links--featured" :data-scene="layer.scene" :items="layer.items">
            <template #thumbnail="{ index }">
              <OverviewArtwork v-if="index === 0" :scene="layer.scene" />
            </template>
          </DocsGuideLinks>
        </li>
      </ol>
    </section>

    <section aria-labelledby="setup">
      <h2 id="setup" data-playground-heading tabindex="-1">설치하고 연결하기</h2>
      <DocsGuideLinks class="docs-overview__links" :items="setupGuides" />
      <p id="base-styles" class="docs-overview__anchor">
        <UIAnchor :to="docsTopics.baseStyles.path">브라우저 기본 스타일</UIAnchor>
      </p>
    </section>

    <section aria-labelledby="reference">
      <h2 id="reference" data-playground-heading tabindex="-1">공개 API</h2>
      <p><UIAnchor to="/api">컴포넌트, 함수와 타입 찾아보기</UIAnchor></p>
    </section>
  </div>
</template>

<style scoped>
.docs-overview { container: docs-overview / inline-size; }

.docs-architecture {
  display: grid;
  gap: clamp(2rem, 4cqi, 3rem);
  margin: var(--ui-space-xl) 0 0;
  padding: 0;
  list-style: none;
}

.docs-architecture__layer {
  display: grid;
  gap: var(--ui-space-md);
  min-inline-size: 0;
}

.docs-architecture__label {
  font-size: var(--ui-font-size-lg);
}

.docs-overview .docs-overview__links {
  --overview-card-padding: clamp(1.25rem, 2.7cqi, 2rem);

  grid-template-columns: minmax(0, 1fr);
  gap: clamp(1rem, 2.7cqi, 1.75rem);
  margin-block-start: var(--ui-space-xl);
}

.docs-architecture__layer > .docs-overview__links { margin-block-start: 0; }

.docs-overview__links :deep(.docs-guide-card) { isolation: isolate; }

.docs-overview__links :deep(.docs-guide-card__copy) {
  display: grid;
  align-content: start;
  gap: var(--ui-space-xs);
  min-block-size: 8.5rem;
  padding: var(--overview-card-padding);
}

.docs-overview__links :deep(.docs-guide-card__copy p) {
  margin: 0;
  font-size: var(--ui-font-size-body);
}

.docs-overview__links :deep(.docs-guide-card__title) {
  font-size: clamp(var(--ui-font-size-body), 2.4cqi, var(--ui-font-size-lg));
}

.docs-overview__links :deep(.docs-guide-card__icon) {
  inline-size: 1.25rem;
  block-size: 1.25rem;
}

.docs-overview__links :deep(.docs-guide-card__link:focus-visible::after) {
  outline-offset: calc(-1 * var(--ui-focus-ring-width));
}

.docs-overview__links--featured > :deep(li:first-child) { grid-column: 1 / -1; }

.docs-overview__links--featured {
  --overview-feature-padding: clamp(1.125rem, 2.2cqi, 1.625rem);
  --overview-artwork-height: 7rem;
}

.docs-overview__links--featured[data-scene="showcase"] { --overview-artwork-height: 9rem; }

.docs-overview__links--featured > :deep(li:first-child .docs-guide-card) {
  background: linear-gradient(155deg, var(--ui-color-surface) 40%,
    color-mix(in srgb, var(--ui-color-surface) 93%, var(--ui-color-accent)));
}

.docs-overview__links--featured > :deep(li:first-child .docs-guide-card__copy) {
  min-block-size: 0;
  padding: var(--overview-feature-padding);
  padding-block-end: calc(var(--overview-artwork-height) + var(--ui-space-xs));
}

.docs-overview__links--featured > :deep(li:first-child .docs-guide-card__title) {
  padding-inline-end: calc(1rem + var(--ui-space-md));
  font-size: clamp(1.35rem, 3cqi, 1.875rem);
}

.docs-overview__links--featured > :deep(li:first-child .docs-guide-card__arrow) {
  position: absolute;
  inset-block-start: calc(var(--overview-feature-padding) + 0.4em);
  inset-inline-end: var(--overview-feature-padding);
}

@container docs-overview (inline-size >= 40rem) {
  .docs-overview .docs-overview__links { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

.docs-overview__anchor {
  display: block;
  scroll-margin-block-start: calc(var(--playground-sticky-height) + var(--ui-space-lg));
}
</style>
