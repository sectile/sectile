<script setup lang="ts">
import autoImportExample from "../../../examples/installation/src/App.vue?example-source&raw";
import appButtonExample from "../../../examples/installation/custom/src/App.vue?example-source&raw";
import runViteCommand from "../../../examples/installation/run-vite.sh?raw";
import viteConfig from "../../../examples/installation/vite.config.ts?example-source&raw";
import viteAppConfig from "../../../examples/installation/custom/vite.config.ts?example-source&raw";
import viteTypeScriptConfig from "../../../examples/installation/tsconfig.app.json?raw";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="vite">
      <h2 id="vite" data-playground-heading tabindex="-1">플러그인 등록</h2>
      <p>Vite 7.3.x 또는 8.x를 쓰는 Vue 앱의 <code>vite.config.ts</code>에 플러그인을 추가합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="vite.config.ts" :code="viteConfig" language="typescript" />
      <p>플러그인은 <code>UIButton</code> 같은 템플릿 이름과 컴포저블을 자동 임포트하고, Vite가 처리하는 HTML에 스타일시트를 등록합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/App.vue" :code="autoImportExample" />
    </section>

    <section aria-labelledby="vite-typescript">
      <h2 id="vite-typescript" data-playground-heading tabindex="-1">TypeScript 선언 파일 연결</h2>
      <p>Vite를 한 번 실행하면 프로젝트 루트에 <code>connextable-ui.d.ts</code>가 생성됩니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" :code="runViteCommand" language="shellscript" />
      <p>앱을 검사하는 TypeScript 설정 파일의 기존 <code>include</code> 배열에 <code>connextable-ui.d.ts</code>를 추가합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="tsconfig.app.json" :code="viteTypeScriptConfig" language="json" />
    </section>

    <section aria-labelledby="vite-prefix">
      <h2 id="vite-prefix" data-playground-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p><code>vite.config.ts</code>에서 <code>prefix</code>를 지정하면 같은 접두사가 자동 임포트 이름과 생성되는 타입 선언에 적용됩니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="vite.config.ts" :code="viteAppConfig" language="typescript" />
      <p>템플릿에서는 <code>AppButton</code>을 사용합니다. 컴포저블은 <code>useScrollArea</code>처럼 기존 이름으로 호출합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/App.vue" :code="appButtonExample" />
    </section>
  </div>
</template>
