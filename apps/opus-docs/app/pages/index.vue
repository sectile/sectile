<script setup lang="ts">
import installCommand from "../../examples/installation/install.sh?raw";
import vueSetup from "../../examples/installation/src/main.ts?example-source&raw";
import autoImportExample from "../../examples/installation/src/App.vue?example-source&raw";
import vueAppSetup from "../../examples/installation/custom/src/main.ts?example-source&raw";
import appButtonExample from "../../examples/installation/custom/src/App.vue?example-source&raw";
import directImportExample from "../../examples/installation/direct/src/App.vue?example-source&raw";
import runViteCommand from "../../examples/installation/run-vite.sh?raw";
import viteConfig from "../../examples/installation/vite.config.ts?example-source&raw";
import viteAppConfig from "../../examples/installation/custom/vite.config.ts?example-source&raw";
import viteTypeScriptConfig from "../../examples/installation/tsconfig.app.json?raw";
import nuxtConfig from "../../examples/installation/nuxt.config.ts?example-source&raw";
import nuxtAppConfig from "../../examples/installation/custom/nuxt.config.ts?example-source&raw";

definePageMeta({
  title: "설치와 사용",
  description: "Connextable UI를 설치하고 Vue와 Nuxt에서 첫 컴포넌트를 사용합니다.",
});
</script>

<template>
  <div class="docs-installation">
    <section aria-labelledby="install">
      <h2 id="install" data-playground-heading tabindex="-1">설치</h2>
      <p>Vue 3.5.42 이상에서 사용할 수 있습니다. 프로젝트에서 패키지를 설치합니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" :code="installCommand" language="shellscript" />
    </section>

    <section aria-labelledby="base-styles">
      <h2 id="base-styles" data-playground-heading tabindex="-1">브라우저 기본 스타일</h2>
      <p>앱 전체에 일관된 박스 모델과 폼 글꼴 상속을 적용하려면 앱 진입점에서 <code>import "@connextable/ui/base.css"</code>를 추가합니다. Nuxt에서는 <code>nuxt.config.ts</code>의 <code>css</code> 배열에 경로를 추가합니다. 기본 스타일은 낮은 우선순위의 CSS 레이어에 있으므로 앱에서 덮어쓸 수 있습니다. 컴포넌트 자체의 스타일은 기존 <code>@connextable/ui/styles.css</code>에 포함됩니다.</p>
    </section>

    <section aria-labelledby="typescript">
      <h2 id="typescript" data-playground-heading tabindex="-1">TypeScript</h2>
      <p>공개 타입 선언은 TypeScript 5.9.3, 6, 7을 지원합니다.</p>
      <p><code>vue-tsc</code>로 Vue 템플릿을 검사할 때는 TypeScript 5.9 또는 6을 사용할 수 있습니다.</p>
    </section>

    <section aria-labelledby="vite">
      <h2 id="vite" data-playground-heading tabindex="-1">Vue + Vite</h2>
      <p>Vite 7.3.x 또는 8.x를 쓰는 Vue 앱의 <code>vite.config.ts</code>에 플러그인을 추가합니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" filename="vite.config.ts" :code="viteConfig" language="typescript" />
      <p>플러그인은 <code>UIButton</code> 같은 템플릿 이름과 컴포저블을 자동 임포트하고, Vite가 처리하는 HTML에 스타일시트를 등록합니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" filename="src/App.vue" :code="autoImportExample" />

      <h3 id="vite-typescript" data-playground-heading tabindex="-1">TypeScript 선언 파일 연결</h3>
      <p>Vite를 한 번 실행하면 프로젝트 루트에 <code>connextable-ui.d.ts</code>가 생성됩니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" :code="runViteCommand" language="shellscript" />
      <p>앱을 검사하는 TypeScript 설정 파일의 기존 <code>include</code> 배열에 <code>connextable-ui.d.ts</code>를 추가합니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" filename="tsconfig.app.json" :code="viteTypeScriptConfig" language="json" />

      <h3 id="vite-prefix" data-playground-heading tabindex="-1">컴포넌트 접두사 바꾸기</h3>
      <p><code>vite.config.ts</code>에서 <code>prefix</code>를 지정하면 같은 접두사가 자동 임포트 이름과 생성되는 타입 선언에 적용됩니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" filename="vite.config.ts" :code="viteAppConfig" language="typescript" />
      <p>템플릿에서는 <code>AppButton</code>을 사용합니다. 컴포저블은 <code>useScrollArea</code>처럼 기존 이름으로 호출합니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" filename="src/App.vue" :code="appButtonExample" />
    </section>

    <section aria-labelledby="nuxt">
      <h2 id="nuxt" data-playground-heading tabindex="-1">Nuxt</h2>
      <p>Nuxt 4.5 이상에서는 기존 <code>modules</code> 배열에 <code>@connextable/ui/nuxt</code>를 추가합니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" filename="nuxt.config.ts" :code="nuxtConfig" language="typescript" />
      <p>모듈이 컴포넌트와 컴포저블, 스타일시트를 등록합니다. 템플릿에서 <code>UIButton</code>을 바로 사용합니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" filename="app/app.vue" :code="autoImportExample" />

      <h3 id="nuxt-prefix" data-playground-heading tabindex="-1">컴포넌트 접두사 바꾸기</h3>
      <p><code>nuxt.config.ts</code>에서 <code>connextableUI.prefix</code>를 지정하면 Nuxt가 같은 이름으로 자동 임포트와 템플릿 타입을 연결합니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" filename="nuxt.config.ts" :code="nuxtAppConfig" language="typescript" />
      <PlaygroundCodeBlock class="docs-installation__code" filename="app/app.vue" :code="appButtonExample" />
    </section>

    <section aria-labelledby="vue">
      <h2 id="vue" data-playground-heading tabindex="-1">Vue에서 직접 등록</h2>
      <p>앱 진입점에서 Vue 플러그인과 스타일시트를 연결하면 <code>UIButton</code> 같은 이름으로 전역 등록됩니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" filename="src/main.ts" :code="vueSetup" language="typescript" />
      <PlaygroundCodeBlock class="docs-installation__code" filename="src/App.vue" :code="autoImportExample" />

      <h3 id="vue-prefix" data-playground-heading tabindex="-1">직접 등록할 때 접두사 바꾸기</h3>
      <p><code>app.use()</code>에 <code>prefix</code>를 전달합니다. TypeScript에서는 같은 설정을 <code>VueComponentRegistration</code>에 연결해 템플릿 이름을 알립니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" filename="src/main.ts" :code="vueAppSetup" language="typescript" />
      <PlaygroundCodeBlock class="docs-installation__code" filename="src/App.vue" :code="appButtonExample" />

      <h3 id="vue-direct-import" data-playground-heading tabindex="-1">컴포넌트와 타입 직접 가져오기</h3>
      <p>패키지에서 직접 가져올 때는 <code>Button</code>, <code>CheckboxValue</code> 같은 공개 이름을 사용합니다.</p>
      <PlaygroundCodeBlock class="docs-installation__code" filename="src/App.vue" :code="directImportExample" />
    </section>

    <section aria-labelledby="reference">
      <h2 id="reference" data-playground-heading tabindex="-1">예제와 레퍼런스</h2>
      <p><UIAnchor to="/components/app-provider">AppProvider</UIAnchor>를 앱 루트에 두면 포털, 테마, 날짜 설정과 함께 기본 알림과 확인창을 사용할 수 있습니다.</p>
      <p><UIAnchor to="/design-system">디자인 시스템</UIAnchor>에서 색상, 타이포그래피와 공통 스타일 토큰을 확인할 수 있습니다.</p>
      <p><UIAnchor to="/components">컴포넌트</UIAnchor>에서 기본 사용법과 조합 예제를 실행할 수 있습니다.</p>
      <p><UIAnchor to="/layouts">레이아웃</UIAnchor>에서 서비스 화면과 편집 화면의 구조를 살펴봅니다.</p>
      <p><UIAnchor to="/showcase">쇼케이스</UIAnchor>에서 컴포넌트와 레이아웃을 조합한 샘플 앱을 사용해 봅니다.</p>
      <p><UIAnchor to="/api">API 레퍼런스</UIAnchor>에서 공개 컴포넌트, 함수와 타입을 이름으로 찾을 수 있습니다.</p>
    </section>
  </div>
</template>

<style scoped>
.docs-installation {
  display: grid;
  gap: 2.5rem;
  padding-block-end: var(--ui-space-3xl);
}

.docs-installation h2 {
  margin: 0;
  font-size: 1.375rem;
  letter-spacing: -0.025em;
}

.docs-installation h3 {
  margin: 1.625rem 0 0;
  font-size: 1.0625rem;
}

.docs-installation p {
  margin: var(--ui-space-sm) 0;
}

.docs-installation__code {
  min-inline-size: 0;
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-md);
}

.docs-installation__code + .docs-installation__code {
  margin-block-start: var(--ui-space-sm);
}
</style>
