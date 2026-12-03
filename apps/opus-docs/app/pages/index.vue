<script setup lang="ts">
import { ArrowDown, Blocks, Download, Layers, LayoutDashboard, MonitorPlay, Palette, SlidersHorizontal, Workflow } from "@lucide/vue";
import { docsTopics } from "~/data/docs-navigation";
import { integrationGuides } from "~/data/integration-guides";

const layers = [
  {
    title: "공통 기반",
    items: [
      { title: "디자인 토큰 살펴보기", path: docsTopics.design.path, icon: Palette, description: "색상, 여백, 글꼴 같은 공통 스타일을 정합니다." },
      { title: "앱 Provider 연결하기", path: "/components/app-provider", icon: Layers, description: "테마, 포털, 알림과 확인창을 앱에 연결합니다." },
      { title: "화면 환경설정 저장하기", path: docsTopics.preferences.path, icon: SlidersHorizontal, description: "패널 열림 같은 선택을 화면별로 저장합니다.", anchors: ["preferences", "preference-scopes"] },
    ],
  },
  {
    title: "화면 구성",
    items: [
      { title: "컴포넌트 골라 쓰기", path: "/components", icon: Blocks, description: "입력, 탐색, 대화상자처럼 화면을 이루는 동작을 조합합니다." },
      { ...docsTopics.componentEvents, icon: Workflow, anchors: ["built-in-events", "local-events"] },
      { title: "레이아웃 구성하기", path: "/layouts", icon: LayoutDashboard, description: "Dashboard와 Workspace에 탐색, 작업 영역, 속성 패널을 배치합니다." },
    ],
  },
  {
    title: "앱 예제",
    items: [
      { title: "쇼케이스에서 앱 열어보기", path: "/showcase", icon: MonitorPlay, description: "주문 운영, 편집, 예약 같은 업무 흐름에서 조합 결과를 확인합니다." },
    ],
  },
];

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
  <div class="docs-guide">
    <section aria-labelledby="library-structure">
      <h2 id="library-structure" data-playground-heading tabindex="-1">라이브러리 구조 살펴보기</h2>
      <ol class="docs-architecture" role="list">
        <li v-for="(layer, index) in layers" :key="layer.title">
          <ArrowDown v-if="index" class="docs-architecture__arrow" aria-hidden="true" />
          <div class="docs-architecture__layer">
            <strong class="docs-architecture__label">{{ layer.title }}</strong>
            <DocsGuideLinks class="docs-architecture__items" :items="layer.items" />
          </div>
        </li>
      </ol>
    </section>

    <section class="docs-setup" aria-labelledby="setup">
      <h2 id="setup" data-playground-heading tabindex="-1">설치하고 연결하기</h2>
      <DocsGuideLinks class="docs-setup__links" :items="setupGuides" />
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
.docs-architecture {
  display: grid;
  margin: var(--ui-space-md) 0 0;
  padding: 0;
  list-style: none;
}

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

.docs-architecture__layer > .docs-architecture__items { margin-block-start: 0; }

.docs-architecture__arrow {
  display: block;
  inline-size: 1rem;
  block-size: 1rem;
  margin: var(--ui-space-2xs) auto;
  color: var(--ui-color-text-muted);
}

.docs-setup { container: docs-setup / inline-size; }

.docs-setup > .docs-setup__links { grid-template-columns: minmax(0, 1fr); }

@container docs-setup (inline-size >= 36rem) {
  .docs-setup > .docs-setup__links { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@container docs-setup (inline-size >= 54rem) {
  .docs-setup > .docs-setup__links { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

.docs-overview__anchor {
  display: block;
  scroll-margin-block-start: calc(var(--playground-sticky-height) + var(--ui-space-lg));
}
</style>
