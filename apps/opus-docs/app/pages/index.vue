<script setup lang="ts">
import { ArrowDown, ArrowRight, Blocks, Layers, LayoutDashboard, MonitorPlay, Palette, SlidersHorizontal } from "@lucide/vue";
import { docsTopics } from "~/data/docs-navigation";
import { nuxtLogo, viteLogo, vueLogo } from "~/data/technology-logos";

const layers = [
  {
    title: "공통 기반",
    items: [
      { title: docsTopics.design.title, path: docsTopics.design.path, icon: Palette, detail: "색상, 여백, 글꼴 같은 공통 스타일을 정합니다.", anchors: [] },
      { title: "앱 Provider", path: "/components/app-provider", icon: Layers, detail: "테마, 포털, 알림과 확인창을 앱에 연결합니다.", anchors: [] },
      { title: "UI 상태와 환경설정", path: docsTopics.preferences.path, icon: SlidersHorizontal, detail: "패널 열림 같은 선택을 화면별로 저장합니다.", anchors: ["preferences", "preference-scopes"] },
    ],
  },
  {
    title: "화면 구성",
    items: [
      { title: "컴포넌트", path: "/components", icon: Blocks, detail: "입력, 탐색, 대화상자처럼 화면을 이루는 동작을 조합합니다.", anchors: [] },
      { title: "레이아웃", path: "/layouts", icon: LayoutDashboard, detail: "Dashboard와 Workspace에 탐색, 작업 영역, 속성 패널을 배치합니다.", anchors: [] },
    ],
  },
  {
    title: "앱 예제",
    items: [
      { title: "쇼케이스", path: "/showcase", icon: MonitorPlay, detail: "주문 운영, 편집, 예약 같은 업무 흐름에서 조합 결과를 확인합니다.", anchors: [] },
    ],
  },
];

const setupGuides = [
  { ...docsTopics.installation, logo: undefined, anchors: ["install", "typescript"] },
  { ...docsTopics.nuxt, logo: nuxtLogo, anchors: ["nuxt", "nuxt-prefix"] },
  { ...docsTopics.vite, logo: viteLogo, anchors: ["vite", "vite-typescript", "vite-prefix"] },
  { ...docsTopics.vue, logo: vueLogo, anchors: ["vue", "vue-prefix", "vue-direct-import"] },
];
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="library-structure">
      <h2 id="library-structure" data-playground-heading tabindex="-1">라이브러리 구조</h2>
      <ol class="docs-architecture" role="list">
        <li v-for="(layer, index) in layers" :key="layer.title">
          <ArrowDown v-if="index" class="docs-architecture__arrow" aria-hidden="true" />
          <div class="docs-architecture__layer">
            <strong class="docs-architecture__label">{{ layer.title }}</strong>
            <ul class="docs-architecture__items" role="list">
              <li v-for="item in layer.items" :key="item.path">
                <span v-for="anchor in item.anchors" :id="anchor" :key="anchor" class="docs-overview__anchor" aria-hidden="true" />
                <UIAnchor :to="item.path" class="docs-architecture__link">
                  <component :is="item.icon" class="docs-architecture__icon" aria-hidden="true" />
                  <strong>{{ item.title }}</strong>
                  <ArrowRight class="docs-architecture__link-arrow" aria-hidden="true" />
                  <span>{{ item.detail }}</span>
                </UIAnchor>
              </li>
            </ul>
          </div>
        </li>
      </ol>
    </section>

    <section aria-labelledby="setup">
      <h2 id="setup" data-playground-heading tabindex="-1">설치와 연동</h2>
      <ul class="docs-guide-links" role="list">
        <li v-for="topic in setupGuides" :key="topic.path">
          <span v-for="anchor in topic.anchors" :id="anchor" :key="anchor" class="docs-overview__anchor" aria-hidden="true" />
          <UIAnchor :to="topic.path" class="docs-guide-links__link">
            <img v-if="topic.logo" :src="topic.logo" alt="" width="16" height="16" />
            {{ topic.title }}
          </UIAnchor>
          <p>{{ topic.description }}</p>
        </li>
      </ul>
      <p id="base-styles" class="docs-overview__anchor">
        브라우저 전역 스타일을 맞추려면 <UIAnchor :to="docsTopics.baseStyles.path">브라우저 기본 스타일</UIAnchor>을 적용합니다.
      </p>
    </section>

    <section aria-labelledby="reference">
      <h2 id="reference" data-playground-heading tabindex="-1">API 레퍼런스</h2>
      <p><UIAnchor to="/api">API 레퍼런스</UIAnchor>에서 공개 컴포넌트, 함수와 타입의 정확한 계약을 찾을 수 있습니다.</p>
    </section>
  </div>
</template>

<style scoped>
.docs-architecture,
.docs-architecture__items {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.docs-architecture { margin-block-start: var(--ui-space-md); }

.docs-architecture__layer {
  display: grid;
  gap: var(--ui-space-sm);
  padding: var(--ui-space-md);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface-muted);
}

.docs-architecture__label {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.docs-architecture__items {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
  gap: var(--ui-space-sm);
}

.docs-architecture__items > li { min-inline-size: 0; }

.docs-architecture__link {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-content: start;
  align-items: center;
  gap: var(--ui-space-xs) var(--ui-space-sm);
  box-sizing: border-box;
  min-block-size: 100%;
  padding: var(--ui-space-md);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-sm);
  background: var(--playground-document-surface);
  color: var(--ui-color-text);
  text-decoration: none;
}

.docs-architecture__link > span {
  grid-column: 1 / -1;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  word-break: keep-all;
  overflow-wrap: anywhere;
}

.docs-architecture__icon,
.docs-architecture__link-arrow,
.docs-architecture__arrow {
  inline-size: 1rem;
  block-size: 1rem;
  color: var(--ui-color-accent);
}

.docs-architecture__arrow {
  display: block;
  margin: var(--ui-space-2xs) auto;
  color: var(--ui-color-text-muted);
}

@media (hover: hover) {
  .docs-architecture__link:hover { border-color: var(--ui-color-accent); }
}

.docs-overview__anchor {
  display: block;
  scroll-margin-block-start: calc(var(--playground-sticky-height) + var(--ui-space-lg));
}
</style>
