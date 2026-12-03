<script setup lang="ts">
import autoImportExample from "../../../examples/installation/src/App.vue?example-source&raw";
import appButtonExample from "../../../examples/installation/custom/src/App.vue?example-source&raw";
import runViteCommand from "../../../examples/installation/run-vite.sh?example-source&raw";
import viteConfig from "../../../examples/installation/vite.config.ts?example-source&raw";
import viteAppConfig from "../../../examples/installation/custom/vite.config.ts?example-source&raw";
import viteTypeScriptConfig from "../../../examples/installation/tsconfig.app.json?example-source&raw";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="vite">
      <h2 id="vite" data-playground-heading tabindex="-1">Vite 플러그인 등록하기</h2>
      <p>Vite 7.3.x 또는 8.x에서 사용합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="vite.config.ts" :prepared="viteConfig" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/App.vue" :prepared="autoImportExample" />
      <p>플러그인이 자동 임포트와 기본 스타일을 적용합니다. <UIAnchor to="/installation#auto-imports">자동 등록 범위</UIAnchor></p>
      <p><UIAnchor to="/integrations/webview">브라우저와 WebView에서 실행하기</UIAnchor></p>
    </section>

    <section aria-labelledby="vite-typescript">
      <h2 id="vite-typescript" data-playground-heading tabindex="-1">TypeScript 선언 파일 연결하기</h2>
      <p>Vite를 한 번 실행하면 프로젝트 루트에 <code>connextable-ui.d.ts</code>가 생성됩니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" :prepared="runViteCommand" />
      <p>생성된 선언 파일을 앱의 TypeScript <code>include</code>에 추가합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="tsconfig.app.json" :prepared="viteTypeScriptConfig" />
    </section>

    <section aria-labelledby="vite-prefix">
      <h2 id="vite-prefix" data-playground-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p>Vite 플러그인의 <code>prefix</code>를 바꾸면 템플릿 이름과 생성되는 타입 선언이 함께 바뀝니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="vite.config.ts" :prepared="viteAppConfig" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/App.vue" :prepared="appButtonExample" />
      <p>컴포저블과 유틸리티는 공개 이름으로 호출합니다.</p>
    </section>
  </div>
</template>
